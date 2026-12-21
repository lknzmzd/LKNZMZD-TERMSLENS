import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Plug,
  PlugZap,
  Unplug,
  Download,
  FileText,
  CalendarClock,
  BookOpen,
} from 'lucide-react'
import { ORIGIN, UUID } from './config.ts'
import { Dialog } from './dialogs.tsx'

const key = 'termslens.web.v1'
type Link = { id: string; token: string }
function parse(value: string): Link | undefined {
  const parts = value.split('.')
  if (parts.length === 2 && /^[a-p]{32}$/.test(parts[0]) && UUID.test(parts[1]))
    return { id: parts[0], token: parts[1] }
}
const production =
  location.origin === ORIGIN && location.pathname === '/' && !location.search && window.top === window
function incoming() {
  if (!location.hash.startsWith('#connect=')) return
  const request = parse(location.hash.slice(9))
  history.replaceState(null, '', location.pathname)
  return production ? request : undefined
}
let first = incoming()
function read() {
  if (!production) return
  try {
    return parse(sessionStorage.getItem(key) || '')
  } catch {
    return
  }
}
function remember(item?: Link) {
  try {
    if (item) sessionStorage.setItem(key, item.id + '.' + item.token)
    else sessionStorage.removeItem(key)
  } catch {
    /* Memory only when browser storage is disabled. */
  }
}
async function send(link: Link, action: string) {
  if (!production || !window.chrome?.runtime?.sendMessage) return { ok: false }
  try {
    return await new Promise<{ ok: boolean; busy?: boolean; token?: string }>((resolve) => {
      const timeout = setTimeout(() => resolve({ ok: false }), 4000)
      chrome.runtime.sendMessage(link.id, { action, token: link.token }, (reply) => {
        clearTimeout(timeout)
        resolve(chrome.runtime.lastError || !reply ? { ok: false } : reply)
      })
    })
  } catch {
    return { ok: false }
  }
}
export function ChromeTools({ install }: { install: () => void }) {
  const [pending, setPending] = useState<Link | undefined>(first)
  const [link, setLink] = useState<Link | undefined>(read)
  const [open, setOpen] = useState(!!first)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  function close() {
    setPending(undefined)
    setOpen(false)
    setStatus('')
  }
  useEffect(() => {
    first = undefined
    let active = true
    const verify = () => {
      if (link && !pending)
        send(link, 'status').then((r) => {
          if (active && !r.ok) {
            setLink(undefined)
            remember()
          }
        })
    }
    verify()
    window.addEventListener('focus', verify)
    return () => {
      active = false
      window.removeEventListener('focus', verify)
    }
  }, [link, pending])
  useEffect(() => {
    function receive() {
      if (!location.hash.startsWith('#connect=')) return
      const next = incoming()
      if (next) {
        setPending(next)
        setStatus('')
        setOpen(true)
      }
    }
    window.addEventListener('hashchange', receive)
    return () => window.removeEventListener('hashchange', receive)
  }, [])
  async function action(name: string) {
    const current = name === 'approve' ? pending : link
    if (!current || busy) return
    setBusy(true)
    const result = await send(current, name)
    setBusy(false)
    if (result.busy) {
      setStatus('Wait a moment before opening another tab.')
      return
    }
    if (!result.ok || name === 'forget') {
      setPending(undefined)
      setLink(undefined)
      remember()
      setStatus(
        result.ok
          ? 'Disconnected.'
          : 'Connection unavailable or expired. Use Website in the extension to reconnect.',
      )
    } else if (name === 'approve') {
      if (typeof result.token !== 'string' || !UUID.test(result.token)) {
        setStatus('Invalid response. Start a new connection.')
        return
      }
      const connected = { id: current.id, token: result.token }
      remember(connected)
      setPending(undefined)
      setLink(connected)
      setStatus('Connected in this tab.')
    } else setStatus('Opened in a new Chrome tab.')
  }
  return (
    <>
      <button className="connectBtn" onClick={() => setOpen(true)}>
        {link ? <PlugZap /> : <Plug />}
        <span>{link ? 'Connected' : 'Connect Chrome'}</span>
      </button>
      {open && (
        <Dialog
          close={close}
          title={pending ? 'Connect TermsLens?' : link ? 'Chrome shortcuts' : 'Connect Chrome'}
        >
          <div className="export webConnect">
            {pending ? (
              <>
                <p>
                  Allow this tab to open a blank review or examples in your extension for up to eight
                  hours. No website scan, document access or report sharing is granted.
                </p>
                <p>Continue only if you just chose Connect shortcuts inside TermsLens.</p>
                <button className="primary" disabled={busy} onClick={() => action('approve')}>
                  <Plug />
                  Connect TermsLens
                </button>
              </>
            ) : link ? (
              <>
                <p>
                  These buttons launch the installed extension. To review a different website, click the
                  toolbar icon on that page.
                </p>
                <button className="option" disabled={busy} onClick={() => action('empty')}>
                  <FileText />
                  New extension review
                  <ArrowUpRight />
                </button>
                <button className="option" disabled={busy} onClick={() => action('sample')}>
                  <BookOpen />
                  Sample terms
                  <ArrowUpRight />
                </button>
                <button className="option" disabled={busy} onClick={() => action('dates')}>
                  <CalendarClock />
                  DocuMind example
                  <ArrowUpRight />
                </button>
                <button className="link" disabled={busy} onClick={() => action('forget')}>
                  <Unplug />
                  Disconnect
                </button>
              </>
            ) : (
              <>
                {!production && (
                  <p className="warning">
                    Shortcuts are available only on {new URL(ORIGIN).hostname}. You can still review
                    text and download the extension here.
                  </p>
                )}
                <ol>
                  <li>Install TermsLens in desktop Chrome.</li>
                  <li>
                    In the extension, choose <b>Website</b> and then <b>Connect shortcuts</b>.
                  </li>
                  <li>Confirm on the website tab that opens within five minutes.</li>
                </ol>
                <button
                  className="primary"
                  onClick={() => {
                    close()
                    install()
                  }}
                >
                  <Download />
                  Get the extension
                </button>
              </>
            )}
            <p role="status">{status}</p>
          </div>
        </Dialog>
      )}
    </>
  )
}
