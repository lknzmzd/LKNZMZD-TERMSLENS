import { useState } from 'react'
import { Globe2, ExternalLink, Plug, Unplug } from 'lucide-react'
import { ORIGIN } from './config.ts'
import { Dialog } from './dialogs.tsx'
export function WebsiteButton({ initial = false }: { initial?: boolean }) {
  const [open, setOpen] = useState(initial)
  const [status, setStatus] = useState(''),
    [busy, setBusy] = useState(false)
  async function run(type: 'website-invite' | 'website-forget') {
    setBusy(true)
    try {
      const r = await chrome.runtime.sendMessage({ type })
      if (!r?.ok) throw Error()
      setStatus(
        type === 'website-invite'
          ? 'Confirm the connection in the new website tab within five minutes.'
          : 'Website shortcuts and pending invitations were revoked.',
      )
    } catch {
      setStatus('Chrome could not complete this action. Reload the extension and try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button
        className="secondary websitebtn"
        title="Website"
        aria-label="Website"
        onClick={() => {
          setStatus('')
          setOpen(true)
        }}
      >
        <Globe2 />
        <span>Website</span>
      </button>
      {open && (
        <Dialog title="TermsLens website" close={() => setOpen(false)}>
          <div className="export">
            <p>
              Visit <strong>{new URL(ORIGIN).hostname}</strong> for web tools, downloads and help. Your
              current review stays in this tab.
            </p>
            <button className="option" onClick={() => chrome.tabs.create({ url: ORIGIN + '/' })}>
              <ExternalLink />
              Open website
            </button>
            <button disabled={busy} className="option" onClick={() => run('website-invite')}>
              <Plug />
              Connect shortcuts
            </button>
            <button disabled={busy} className="option" onClick={() => run('website-forget')}>
              <Unplug />
              Disconnect website
            </button>
            <p role="status">
              {status ||
                'Connecting replaces the previous connection. Only the invited tab can launch a blank review or built-in examples for up to eight hours. No policy text, page address or report is shared.'}
            </p>
          </div>
        </Dialog>
      )}
    </>
  )
}
