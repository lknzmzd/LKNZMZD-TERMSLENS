import { pageText } from './capture.ts'
import type { Capture } from './model.ts'
import { ORIGIN } from './config.ts'
import { registerBridge } from './bridge.ts'
registerBridge()
const waiting = new Map<string, Capture>()
const fail =
  'This page could not be read. Chrome restricts internal pages, the Web Store and some document viewers. Paste the policy text instead.'
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.url?.startsWith(ORIGIN + '/')) {
    await chrome.tabs.create({ url: chrome.runtime.getURL('review.html#website') })
    return
  }
  let capture: Capture = { error: fail }
  try {
    if (tab.id !== undefined && /^https?:\/\//.test(tab.url || '')) {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: pageText,
      })
      const result = frame.result
      if (result?.source)
        capture = { source: { ...result.source, tabId: tab.id, documentId: frame.documentId } }
      else if (result?.error) capture = { error: result.error }
    }
  } catch {
    /* No access to this document. Keep the paste path available. */
  }
  const token = crypto.randomUUID()
  waiting.set(token, capture)
  setTimeout(() => waiting.delete(token), 25000)
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL('review.html#' + token) })
  } catch {
    waiting.delete(token)
  }
})
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (
    message?.type !== 'claim' ||
    typeof message.token !== 'string' ||
    sender.id !== chrome.runtime.id ||
    (sender.url !== chrome.runtime.getURL('review.html#' + message.token) &&
      sender.url !== chrome.runtime.getURL('review.html'))
  )
    return
  const item = waiting.get(message.token)
  waiting.delete(message.token)
  respond(item || { error: 'This temporary review expired. Click TermsLens on the policy page again.' })
})
