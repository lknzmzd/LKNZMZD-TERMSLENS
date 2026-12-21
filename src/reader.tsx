import { WebsiteButton } from './website-button.tsx'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  BadgeDollarSign,
  BookOpen,
  CalendarClock,
  CalendarX2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  ClipboardList,
  Clock3,
  Download,
  FileSearch,
  FileText,
  Globe2,
  Info,
  Layers3,
  ListFilter,
  LockKeyhole,
  Maximize2,
  PackageOpen,
  Plus,
  RefreshCw,
  Scale,
  SearchX,
  ShieldQuestion,
  TriangleAlert,
} from 'lucide-react'
import { type Source, type Capture } from './model.ts'
import { analyze, isHeading, topics, type Citation, type Finding } from './engine.ts'
import { docuMind, type Cue } from './documind.ts'
import { locate, plainReport } from './report.ts'
import { Dialog, Export, Help, NewReview } from './dialogs.tsx'

export function Brand() {
  return (
    <div className="brand">
      <svg className="logo" aria-hidden="true" width="36" height="36" viewBox="0 0 40 40">
        <rect width="40" height="40" rx="11" fill="#116558" />
        <g stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M15.5 30H10V9h14l4 4v2M14 15h7M14 20h3" />
          <circle cx="24" cy="24" r="6" stroke="#dcffa8" />
          <path d="M28.5 28.5 33 33" stroke="#dcffa8" />
        </g>
      </svg>
      <strong>
        Terms<span>Lens</span>
      </strong>
      <small>LKNZMZD</small>
    </div>
  )
}

type Item = Finding | Cue
function itemLabel(item: Item) {
  return 'topic' in item ? item.topic : item.group
}
function byCategory(item: Item, category: string) {
  return (
    itemLabel(item) === category ||
    ('topic' in item && category === 'Cancellation' && item.title === 'Renewal and cancellation')
  )
}
function icon(item: Item) {
  if ('group' in item)
    return {
      Dates: CalendarClock,
      Actions: ClipboardList,
      Review: ShieldQuestion,
      'Document type': FileText,
    }[item.group]
  if (item.title.startsWith('When cancellation')) return Clock3
  return {
    Renewals: RefreshCw,
    Cancellation: CalendarX2,
    Returns: PackageOpen,
    'Refunds & fees': BadgeDollarSign,
    'Other terms': Scale,
  }[item.topic]
}
function SourceBody({ lines, selected }: { lines: string[]; selected?: Item }) {
  const frame = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = frame.current!
    const reveal = () => {
      const highlight = el.querySelector('mark')
      if (!highlight) {
        el.scrollTop = 0
        return
      }
      const view = el.getBoundingClientRect(),
        target = highlight.getBoundingClientRect()
      if (target.top < view.top + 24 || target.bottom > view.bottom - 30)
        el.scrollTop += target.top - view.top - view.height * 0.28
    }
    const observer = new ResizeObserver(reveal)
    observer.observe(el)
    const token = requestAnimationFrame(reveal)
    return () => {
      cancelAnimationFrame(token)
      observer.disconnect()
    }
  }, [selected?.id, selected?.line, selected?.start, lines])
  return (
    <div tabIndex={0} role="region" aria-label="Original text" ref={frame} className="paper">
      {lines.map((s, i) => {
        const active = i + 1 === selected?.line
        return (
          <div
            key={i}
            className={
              'row' +
              (active ? ' active' : '') +
              (isHeading(s) ? ' heading' : '') +
              (!s.trim() ? ' blank' : '')
            }
          >
            <span className="ln" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div dir="auto">
              {active && selected ? (
                <>
                  {s.slice(0, selected.start)}
                  <mark>{selected.quote}</mark>
                  {s.slice(selected.start + selected.quote.length)}
                </>
              ) : (
                s
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Empty({ children, reset }: { children: ReactNode; reset?: () => void }) {
  return (
    <div className="empty">
      <SearchX />
      <h3>No matching passages</h3>
      <p>{children}</p>
      {reset && (
        <button className="secondary" onClick={reset}>
          Clear filter
        </button>
      )}
    </div>
  )
}
export function Review({
  initial,
  dates = false,
  startIndex = 0,
  home,
  connect = false,
}: {
  initial: Capture
  dates?: boolean
  startIndex?: number
  home?: () => void
  connect?: boolean
}) {
  const [source, setSource] = useState<Source | undefined>(initial.source)
  const [initialError, setInitialError] = useState(initial.error)
  const [panel, setPanel] = useState<'' | 'new' | 'export' | 'help' | 'source'>('')
  useEffect(() => {
    if (startIndex > 0 && cards.current) {
      const target = cards.current.querySelectorAll<HTMLButtonElement>('.card')[startIndex]
      if (target && innerWidth > 800)
        cards.current.scrollTop = Math.max(
          0,
          target.getBoundingClientRect().top - cards.current.getBoundingClientRect().top - 15,
        )
      else if (target && innerWidth <= 800) setPanel('source')
    }
  }, [startIndex])
  const [notice, setNotice] = useState('')
  const [dm, setDm] = useState(dates),
    [order, setOrder] = useState<'DMY' | 'MDY'>('DMY')
  const [filter, setFilter] = useState('All topics')
  const [idx, setIdx] = useState(startIndex)
  const cards = useRef<HTMLDivElement>(null)
  const analysis = useMemo(
    () => (source ? analyze(source.text) : { lines: [], findings: [], skipped: 0 }),
    [source],
  )
  const { lines, findings } = analysis
  const doc = useMemo(
    () => (dm && source ? docuMind(source.text, order) : undefined),
    [dm, source, order],
  )
  const all: Item[] = doc?.cues || findings
  const skip = doc?.skipped ?? analysis.skipped
  const filtered = all.filter(
    (f) =>
      filter === 'All topics' ||
      (filter === 'Check wording' ? 'review' in f && f.review : byCategory(f, filter)),
  )
  const selected = filtered[idx]
  const options = dm ? ['Dates', 'Actions', 'Review', 'Document type'] : topics
  const flagged = findings.filter((f) => f.review).length
  const live = source?.documentId && source.tabId !== undefined
  function reset(next = false, f = 'All topics') {
    setIdx(0)
    setFilter(f)
    setDm(next)
    setNotice('')
    if (cards.current) cards.current.scrollTop = 0
  }
  function load(next?: Source) {
    setInitialError(undefined)
    setSource(next ? { ...next } : undefined)
    setPanel('')
    setOrder('DMY')
    reset(!!next && dates)
    window.scrollTo(0, 0)
  }
  function pick(index: number) {
    setIdx(index)
    setNotice('')
    if (window.matchMedia('(max-width: 800px)').matches) setPanel('source')
  }
  function step(delta: number) {
    const i = idx + delta
    if (i < 0 || i >= filtered.length) return
    setIdx(i)
    setNotice('')
    const region = cards.current,
      button = region?.querySelectorAll<HTMLButtonElement>('.card')[i]
    if (region && button && innerWidth > 800) {
      const r = region.getBoundingClientRect(),
        b = button.getBoundingClientRect()
      if (b.top < r.top || b.bottom > r.bottom) region.scrollTop += b.top - r.top - 15
    }
  }
  const close = () => setPanel('')
  async function show() {
    if (!source || !selected) return
    try {
      await locate(source, selected)
      setNotice('')
    } catch (e) {
      setNotice((e as Error).message)
    }
  }
  const reader = (
    <>
      <div className="readerbar">
        <h2>
          <BookOpen />
          Original text
        </h2>
        <div className="nav">
          {selected && (
            <>
              <span aria-live="polite">
                {idx + 1} of {filtered.length}
              </span>
              <button
                aria-label="Previous passage"
                className="icon"
                disabled={idx === 0}
                onClick={() => step(-1)}
              >
                <ChevronUp />
              </button>
              <button
                aria-label="Next passage"
                className="icon"
                disabled={idx === filtered.length - 1}
                onClick={() => step(1)}
              >
                <ChevronDown />
              </button>
            </>
          )}
          {panel !== 'source' && (
            <button
              className="icon expand"
              title="Expand original text"
              aria-label="Expand original text"
              onClick={() => setPanel('source')}
            >
              <Maximize2 />
            </button>
          )}
        </div>
      </div>
      <SourceBody lines={lines} selected={selected} />
      <div className="readerfoot">
        <span>
          {selected ? 'Line ' + selected.line + ' of ' + lines.length : lines.length + ' lines'} ·{' '}
          {source?.kind === 'Selection' ? 'Selected excerpt' : 'Text snapshot'}
        </span>
        {selected && live && (
          <button className="link" onClick={show}>
            Show on page <ArrowUpRight />
          </button>
        )}
      </div>
      {notice && (
        <div role="alert" className="warning">
          {notice}
        </div>
      )}
    </>
  )
  return (
    <>
      <header>
        <div className="wrap top">
          {home ? (
            <button onClick={home} aria-label="TermsLens home">
              <Brand />
            </button>
          ) : (
            <Brand />
          )}
          <div className="toolrow">
            {home ? (
              <button className="secondary websitebtn" onClick={home} aria-label="Website">
                <Globe2 />
                <span>Website</span>
              </button>
            ) : location.protocol === 'chrome-extension:' ? (
              <WebsiteButton initial={connect} />
            ) : null}
            <button className="quiet local" onClick={() => setPanel('help')}>
              <LockKeyhole />
              Local only
            </button>
            <button
              title="How TermsLens works"
              aria-label="Help and privacy"
              className="icon helpbtn"
              onClick={() => setPanel('help')}
            >
              <CircleHelp />
            </button>
            {source && (
              <button className="primary" onClick={() => setPanel('new')}>
                <Plus />
                New review
              </button>
            )}
          </div>
        </div>
      </header>
      {!source ? (
        <main className="starter">
          <div className="intro">
            <div className="startericon">
              <FileSearch />
            </div>
            <h1>{dates ? 'Review with DocuMind' : 'Review website terms'}</h1>
          </div>
          {dates && (
            <p className="dmExplain">
              Check possible dates and action cues locally. Switch to Key terms for policy explanations.
            </p>
          )}
          <NewReview initial={initialError} load={load} />
        </main>
      ) : (
        <main className="wrap workspace">
          <div className="dochead">
            <div className="titleblock">
              <div className="titlerow">
                <h1 title={source.title} dir="auto">
                  {source.title}
                </h1>
                {source.kind === 'Sample' && <span className="sample">Sample</span>}
              </div>
              <div className="meta">
                {source.host ? (
                  <span>
                    <Globe2 />
                    {source.host}
                  </span>
                ) : (
                  <span>
                    <FileText />
                    {source.kind}
                  </span>
                )}
                {source.kind === 'Selection' && <span>Selection only</span>}
                <span className="linecount">
                  {lines.length} {lines.length === 1 ? 'line' : 'lines'}
                </span>
                <span className="findingcount">
                  {findings.length} {findings.length === 1 ? 'passage' : 'passages'}
                  {analysis.skipped > 0 ? ' shown' : ''}
                </span>
                {flagged > 0 && (
                  <button className="attention" onClick={() => reset(false, 'Check wording')}>
                    <TriangleAlert />
                    {flagged} to check
                  </button>
                )}
              </div>
            </div>
            <button className="secondary exportbtn" onClick={() => setPanel('export')}>
              <Download />
              Export
            </button>
          </div>
          <div className="columns">
            <section className="summary" aria-label="Review findings">
              <div className="tabbar">
                <div className="tabs">
                  <button
                    className={dm ? '' : 'selected'}
                    aria-pressed={!dm}
                    onClick={() => reset(false)}
                  >
                    <Layers3 />
                    Key terms
                  </button>
                  <button
                    className={dm ? 'selected' : ''}
                    aria-pressed={dm}
                    onClick={() => reset(true)}
                  >
                    <FileSearch />
                    DocuMind
                  </button>
                </div>
                <label className="filter">
                  <ListFilter />
                  <span>{filter === 'All topics' && dm ? 'All cues' : filter}</span>
                  <ChevronDown />
                  <select
                    aria-label="Filter results"
                    value={filter}
                    onChange={(e) => reset(dm, e.target.value)}
                  >
                    <option value="All topics">
                      {dm ? 'All cues' : 'All topics'} ({all.length})
                    </option>
                    {!dm && <option value="Check wording">Check wording ({flagged})</option>}
                    {options.map((o) => (
                      <option key={o} value={o}>
                        {o} ({all.filter((f) => byCategory(f, o)).length})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {dm && (
                <div className="dmhead">
                  <p>
                    DocuMind checks dates and action words locally. Verify each clue in the original.
                  </p>
                  <label>
                    Slash dates{' '}
                    <select
                      value={order}
                      onChange={(e) => {
                        setOrder(e.target.value as 'DMY' | 'MDY')
                        reset(true)
                      }}
                    >
                      <option value="DMY">Day first</option>
                      <option value="MDY">Month first</option>
                    </select>
                  </label>
                </div>
              )}
              {!!skip && (
                <div className="warning">
                  Showing the first 250 results. {skip} additional matches omitted. Review a shorter
                  selection.
                </div>
              )}
              <div className="cards" ref={cards}>
                {filtered.map((item, i) => {
                  const Icon = icon(item)
                  const warning = 'review' in item ? item.review : item.group === 'Review'
                  return (
                    <button
                      key={item.id}
                      className={'card' + (selected === item ? ' chosen' : '')}
                      onClick={() => pick(i)}
                      aria-pressed={selected === item}
                    >
                      <span className="tile" data-kind={itemLabel(item)}>
                        <Icon />
                      </span>
                      <span className="cardcontent">
                        <span className="cardtop">
                          <strong>{item.title}</strong>
                          <span className="ref">
                            Line {item.line}
                            <ArrowUpRight />
                          </span>
                        </span>
                        <span className="explain">
                          {'summary' in item ? item.summary : item.description}
                        </span>
                        {warning && (
                          <span className="check">
                            <TriangleAlert />
                            Check wording
                          </span>
                        )}
                        {'note' in item && item.note && selected === item && (
                          <span className="note">{item.note}</span>
                        )}
                        {'group' in item && <span className="cue">{item.group}</span>}
                      </span>
                    </button>
                  )
                })}
                {!filtered.length && (
                  <Empty reset={filter !== 'All topics' ? () => reset(dm) : undefined}>
                    {filter !== 'All topics'
                      ? 'No results in this category. Try all results and check the original text.'
                      : dm
                        ? 'DocuMind found no supported cues. Check dates and obligations manually.'
                        : 'No supported wording was detected. TermsLens covers common English phrases and a few German ones. Read the original for other conditions.'}
                  </Empty>
                )}
              </div>
              <button onClick={() => setPanel('source')} className="mobileReader secondary">
                <BookOpen />
                Read original text
              </button>
            </section>
            <aside className="reader">{reader}</aside>
          </div>
          <footer>
            <Info />
            Rule-based reading aid. Check the original for exceptions. This is not legal advice.
          </footer>
        </main>
      )}
      {panel === 'help' && (
        <Dialog title="How TermsLens works" close={close}>
          <Help />
        </Dialog>
      )}
      {panel === 'new' && (
        <Dialog title="New review" close={close}>
          <NewReview load={load} current={source} clear={() => load()} />
        </Dialog>
      )}
      {panel === 'export' && source && (
        <Dialog title="Export review" close={close}>
          <Export
            source={source}
            report={plainReport(source, findings, analysis.skipped, doc?.cues, order, doc?.skipped)}
            withDM={dm}
          />
        </Dialog>
      )}
      {panel === 'source' && (
        <Dialog title="Source passage" close={close}>
          {selected && (
            <div className="selectioninfo">
              <strong>{selected.title}</strong>
              <p>{'summary' in selected ? selected.summary : selected.description}</p>
              {'note' in selected && selected.note && <small>{selected.note}</small>}
            </div>
          )}
          <div className="reader">{reader}</div>
        </Dialog>
      )}
    </>
  )
}
