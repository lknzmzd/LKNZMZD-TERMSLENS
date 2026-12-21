import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  X,
  ArrowRight,
  TextSelect,
  FileUp,
  Download,
  Copy,
  FileText,
  LockKeyhole,
  ShieldCheck,
  ScanText,
  BookOpen,
  Trash2,
  Check,
  FileSearch,
} from 'lucide-react'
import { sample, validate, type Source } from './model.ts'
import { save } from './report.ts'

export function Dialog({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogbody">
        <div className="dialogbar">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function NewReview({
  load,
  current,
  clear,
  initial,
}: {
  load: (s: Source) => void
  current?: Source
  clear?: () => void
  initial?: string
}) {
  const [value, setValue] = useState(''),
    [name, setName] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(initial || '')
  const file = useRef<HTMLInputElement>(null)
  async function read(f?: File) {
    if (!f) return
    setBusy(true)
    setError('')
    try {
      if (!/\.txt$/i.test(f.name) || f.size > 400000)
        throw Error('Choose a UTF-8 .txt file of 400 KB or less.')
      const v = validate(new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()))
      setValue(v)
      setName(f.name)
    } catch (e) {
      setError(e instanceof TypeError ? 'Choose a file saved as UTF-8.' : (e as Error).message)
    } finally {
      setBusy(false)
      if (file.current) file.current.value = ''
    }
  }
  function submit() {
    try {
      load({
        kind: name ? 'Text file' : 'Pasted text',
        title: name || 'Pasted terms',
        text: validate(value),
      })
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <div className="new">
      <p>
        {location.protocol === 'chrome-extension:'
          ? 'Click the TermsLens icon on a policy page to review it, or select a specific passage first. '
          : 'Your browser checks text locally. '}
        Paste terms below or open a text file.
      </p>
      <div className="inputhead">
        <label htmlFor="policy">{name || 'Policy text'}</label>
        <button className="link" disabled={busy} onClick={() => file.current?.click()}>
          <FileUp />
          Open TXT
        </button>
      </div>
      <input
        type="file"
        ref={file}
        hidden
        accept=".txt,text/plain"
        onChange={(e) => read(e.target.files?.[0])}
      />
      <textarea
        id="policy"
        placeholder="Paste your terms and conditions here…"
        value={value}
        autoComplete="off"
        spellCheck={false}
        disabled={busy}
        onChange={(e) => {
          setName('')
          setValue(e.target.value)
          setError('')
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
        }}
      />
      <div className="inputfoot">
        <span>English and limited German rules</span>
        <span>{value.length.toLocaleString('en-US')} / 100,000</span>
      </div>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="link" onClick={() => load(sample)}>
          <BookOpen />
          Try sample
        </button>
        <button className="primary" disabled={busy} onClick={submit}>
          Review terms <ArrowRight />
        </button>
      </div>
      {current && (
        <div className="replace">
          <span>A new review replaces this one.</span>
          <button className="link danger" onClick={clear}>
            <Trash2 />
            Clear review
          </button>
        </div>
      )}
    </div>
  )
}

export function Help() {
  return (
    <div className="help">
      <h3>
        <ScanText /> Choose what to read
      </h3>
      <p>
        Click TermsLens on a regular web page to read its main frame, or select policy text first.
        Expand hidden sections before scanning. For PDFs or restricted pages, paste the text. A
        selection can omit important exceptions.
      </p>
      <h3>
        <TextSelect /> Check each explanation
      </h3>
      <p>
        Select a card to highlight its exact passage. Line numbers belong to the snapshot. Website
        spacing is normalized. “Show on page” selects the matching text on an unchanged page. An
        existing excerpt stays selected.
      </p>
      <h3>
        <ShieldCheck /> What the rules can miss
      </h3>
      <p>
        TermsLens recognizes common English patterns and a few German ones. “Check wording” marks a
        possible exception, mismatch or unclear rule. Even unmarked passages may need context. No match
        does not mean no restrictions. Verify dates, prices and exclusions in the original. This is a
        reading aid and provides no legal advice.
      </p>
      <h3>
        <FileSearch /> DocuMind
      </h3>
      <p>
        The local DocuMind 0.2.0 engine checks the same text for dates, action words and ambiguous
        wording. Its clues can include false positives. Change the slash date order to match the
        document.
      </p>
      <h3>
        <LockKeyhole /> Local processing
      </h3>
      <p>
        Reviews stay in memory in this tab. TermsLens sends no document text to a server and keeps no
        review history. Optional website shortcuts store a temporary connection code in this browser.
        Clear the review from New review or close the tab. Clipboard copies and saved files stay under
        your control.
      </p>
    </div>
  )
}

export function Export({
  source,
  report,
  withDM,
}: {
  source: Source
  report: string
  withDM: boolean
}) {
  const [status, setStatus] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(report)
      setStatus('Report copied.')
    } catch {
      setStatus('Clipboard unavailable. Save the report as a text file instead.')
    }
  }
  return (
    <div className="export">
      <p>
        The report includes every listed explanation, review flag and exact quote
        {withDM ? ' plus the current DocuMind results' : ''}. Filters don’t affect the file.
      </p>
      <button
        className="option"
        onClick={() => {
          save(report, 'TermsLens-report.txt')
          setStatus('Report download requested.')
        }}
      >
        <Download />
        Save report <small>TXT</small>
      </button>
      <button className="option" onClick={copy}>
        {status === 'Report copied.' ? <Check /> : <Copy />}Copy report
      </button>
      <button
        className="option"
        onClick={() => {
          save(source.text, 'TermsLens-source.txt')
          setStatus('Source download requested.')
        }}
      >
        <FileText />
        Save original text <small>TXT · DocuMind</small>
      </button>
      <p role="status">{status || 'Saved files and clipboard copies may contain private text.'}</p>
    </div>
  )
}
