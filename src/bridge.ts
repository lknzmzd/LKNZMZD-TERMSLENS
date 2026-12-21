import { ORIGIN, UUID } from './config.ts'
type Shortcut = 'empty' | 'sample' | 'dates'
type Grant = { tab: number; token: string; expires: number; connected: boolean; last: number }
type Reply = { ok: boolean; token?: string; busy?: boolean }
type Sender = chrome.runtime.MessageSender
const launches: Record<Shortcut, string> = {
  empty: 'review.html',
  sample: 'review.html#sample',
  dates: 'review.html#dates',
}
const denied = { ok: false }

// Serialize the read/modify/write sequence to prevent two simultaneous approvals or replays.
let queue = Promise.resolve()
function run(operation: () => Promise<Reply>, respond: (answer: Reply) => void) {
  queue = queue
    .then(operation)
    .then(respond, () => respond(denied))
    .catch(() => {})
}
async function state(): Promise<Grant | undefined> {
  return (await chrome.storage.session.get('shortcut')).shortcut as Grant | undefined
}
function drop() {
  return chrome.storage.session.remove('shortcut')
}
function save(shortcut: Grant) {
  return chrome.storage.session.set({ shortcut })
}
async function invite(): Promise<Reply> {
  const tab = await chrome.tabs.create({ url: 'about:blank' })
  if (!tab.id) return denied
  const token = crypto.randomUUID()
  await save({ tab: tab.id, token, expires: Date.now() + 5 * 60000, connected: false, last: 0 })
  try {
    await chrome.tabs.update(tab.id, { url: ORIGIN + '/#connect=' + chrome.runtime.id + '.' + token })
    return { ok: true }
  } catch {
    await drop()
    return denied
  }
}
async function external(msg: unknown, sender: Sender): Promise<Reply> {
  if (sender.id || sender.frameId !== 0 || sender.origin !== ORIGIN || !sender.tab?.id || !sender.url)
    return denied
  const url = new URL(sender.url)
  if (url.origin !== ORIGIN || url.pathname !== '/' || url.search) return denied
  if (
    !msg ||
    typeof msg !== 'object' ||
    Array.isArray(msg) ||
    Object.keys(msg).sort().join(',') !== 'action,token'
  )
    return denied
  const { action, token } = msg as { action: unknown; token: unknown }
  if (typeof token !== 'string' || !UUID.test(token) || typeof action !== 'string') return denied
  const grant = await state()
  if (!grant || grant.tab !== sender.tab.id || grant.token !== token) return denied
  if (Date.now() >= grant.expires) {
    await drop()
    return denied
  }
  if (action === 'approve' && !grant.connected) {
    const fresh = crypto.randomUUID()
    await save({ ...grant, token: fresh, connected: true, expires: Date.now() + 8 * 3600000 })
    return { ok: true, token: fresh }
  }
  if (!grant.connected) return denied
  if (action === 'forget') {
    await drop()
    return { ok: true }
  }
  if (action === 'status') return { ok: true }
  if (!Object.hasOwn(launches, action)) return denied
  if (Date.now() - grant.last < 1200) return { ok: false, busy: true }
  await save({ ...grant, last: Date.now() })
  await chrome.tabs.create({ url: chrome.runtime.getURL(launches[action as Shortcut]) })
  return { ok: true }
}

export function registerBridge() {
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (
      sender.id !== chrome.runtime.id ||
      sender.url?.split('#')[0] !== chrome.runtime.getURL('review.html')
    )
      return
    if (message?.type === 'website-invite') {
      run(invite, respond)
      return true
    }
    if (message?.type === 'website-forget') {
      run(async () => {
        await drop()
        return { ok: true }
      }, respond)
      return true
    }
  })
  chrome.runtime.onMessageExternal.addListener((message, sender, respond) => {
    run(() => external(message, sender), respond)
    return true
  })
  chrome.tabs.onRemoved.addListener((id) => {
    run(
      async () => {
        if ((await state())?.tab === id) await drop()
        return { ok: true }
      },
      () => {},
    )
  })
}
