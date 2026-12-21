import { createRoot } from 'react-dom/client'
import { Review } from './reader.tsx'
import { sample, validate, type Capture } from './model.ts'
const mode = location.hash
async function start(): Promise<Capture> {
  if (location.protocol !== 'chrome-extension:') return { source: sample }
  const token = location.hash.slice(1)
  if (!token) return {}
  if (['sample', 'dates', 'website'].includes(token)) {
    history.replaceState(null, '', location.pathname)
    return token === 'website' ? {} : { source: sample }
  }
  try {
    const result = await chrome.runtime.sendMessage({ type: 'claim', token })
    if (result?.source) validate(result.source.text)
    return result || { error: 'This scan is no longer available. Review the policy page again.' }
  } catch {
    return { error: 'Could not open this scan. Try selecting a shorter passage or paste the text.' }
  } finally {
    history.replaceState(null, '', location.pathname)
  }
}

start().then((initial) =>
  createRoot(document.getElementById('root')!).render(
    <Review initial={initial} dates={mode === '#dates'} connect={mode === '#website'} />,
  ),
)
