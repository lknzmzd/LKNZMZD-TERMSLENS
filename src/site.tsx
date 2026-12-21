import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardPaste,
  ShieldCheck,
  FileSearch,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  LockKeyhole,
  Menu,
  FileText,
  ScanLine,
  TextSearch,
  Highlighter,
  RefreshCw,
  CalendarX2,
  PackageOpen,
  X,
} from 'lucide-react'
import { ChromeTools } from './site-connection.tsx'
import { Brand, Review } from './reader.tsx'
import { HUB, VERSION, ORIGIN } from './config.ts'
import { sample } from './model.ts'
import { analyze } from './engine.ts'
declare const CHROME_DOWNLOAD: string
declare const CHECKSUM: string
const offline = location.protocol === 'file:'
const info = analyze(sample.text).findings
const examples = [
  {
    title: 'Renewal',
    icon: RefreshCw,
    position: 0,
    mark: 'automatically renew every month at a rate of $12.99',
  },
  {
    title: 'Cancellation',
    icon: CalendarX2,
    position: 1,
    mark: 'at least 48 hours before your next billing date',
  },
  { title: 'Returns', icon: PackageOpen, position: 3, mark: 'within 30 days of delivery' },
]
function page() {
  if (location.hash.startsWith('#connect=')) return 'home'
  return (
    location.hash.slice(1) ||
    (location.pathname === '/privacy/'
      ? 'privacy'
      : location.pathname === '/install/'
        ? 'install'
        : 'home')
  )
}
function go(value: string) {
  location.hash = value
}
function Paper() {
  const [current, choose] = useState(0)
  const option = examples[current],
    f = info[option.position]
  const [prefix, suffix] = f.quote.split(option.mark)
  return (
    <section className="stage" aria-label="Interactive policy example">
      <div className="underSheet"></div>
      <div className="policy">
        <div className="snipHead">
          <div>
            <FileText />
            Sample policy
          </div>
          <span>Line {f.line}</span>
        </div>
        <div aria-live="polite" className="example" key={current}>
          <blockquote>
            “{prefix}
            <mark>{option.mark}</mark>
            {suffix}”
          </blockquote>
          <div className="decoded">
            <div className="smalltitle">
              <Highlighter />
              In plain language
            </div>
            <p>{f.summary}</p>
          </div>
        </div>
        <div className="paperbottom">
          <a href={'#sample-' + option.position}>
            See full review <ArrowUpRight />
          </a>
          <div className="pager">
            <button aria-label="Previous example" onClick={() => choose((current + 2) % 3)}>
              <ChevronLeft />
            </button>
            <span>{current + 1} / 3</span>
            <button aria-label="Next example" onClick={() => choose((current + 1) % 3)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      <div className="topicRow">
        {examples.map(({ title, icon: Icon }, i) => (
          <button key={title} aria-pressed={i === current} onClick={() => choose(i)}>
            <Icon />
            {title}
          </button>
        ))}
      </div>
    </section>
  )
}
function Header() {
  const [menu, toggle] = useState(false)
  return (
    <header className="sitehead">
      <div className="bound">
        <a aria-label="TermsLens home" href="#home" onClick={() => toggle(false)}>
          <Brand />
        </a>
        <nav id="webnav" className={menu ? 'open' : ''} onClick={() => toggle(false)}>
          <a href="#how">How it works</a>
          <a href="#documind">DocuMind</a>
          <a href="#install">Install</a>
          <a href="#privacy">Privacy</a>
        </nav>
        <div className="headbtns">
          <ChromeTools install={() => go('install')} />
          <button
            className="menu"
            aria-label="Navigation"
            aria-expanded={menu}
            aria-controls="webnav"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
function Footer() {
  return (
    <footer className="sitefooter">
      <div className="bound">
        <div>
          <b>TermsLens</b> · v{VERSION}
        </div>
        <div>
          <a href="#privacy">Privacy</a>
          <a href="#install">Installation</a>
          <a href={HUB} target="_blank" rel="noopener noreferrer">
            LKNZMZD hub <ArrowUpRight />
          </a>
        </div>
      </div>
    </footer>
  )
}
const steps = [
  {
    icon: ClipboardPaste,
    name: 'Bring your terms',
    description:
      'Paste text or open a TXT file. In Chrome, select a passage on a website and click the extension icon.',
    action: 'Start a review',
    href: 'review',
  },
  {
    icon: TextSearch,
    name: 'Check the wording',
    description:
      'Pick an explanation to highlight its exact source. Compare deadlines, exceptions and competing rules.',
    action: 'See an example',
    href: 'sample-0',
  },
  {
    icon: CalendarClock,
    name: 'Find dates with DocuMind',
    description:
      'Review dates and action words in the same text. Export a report with line numbers and quotes.',
    action: 'Open DocuMind',
    href: 'documind',
  },
]
function Home() {
  return (
    <>
      <main id="main">
        <div className="hero">
          <div className="bound heroGrid">
            <div className="copy">
              <div className="eyebrow">
                <span className="signal"></span>Policy reader
              </div>
              <h1>
                Know what you’re
                <br />
                <em>agreeing to.</em>
              </h1>
              <p>
                Check automatic renewals, cancellation deadlines and return rules in plain language. See
                the exact wording behind every explanation.
              </p>
              <div className="buttons">
                <a className="call" href="#review">
                  Review terms <ArrowRight />
                </a>
                <a className="call outline" href="#install">
                  <Download />
                  Get for Chrome
                </a>
              </div>
              <div className="micro">
                <LockKeyhole />
                Text stays in your browser
                <span />
                No account needed
              </div>
            </div>
            <Paper />
          </div>
        </div>
        <section className="bound how" id="how">
          <div className="howtitle">
            <h2>How it works</h2>
            <a href="#privacy">
              <ShieldCheck />
              Privacy &amp; limits <ArrowUpRight />
            </a>
          </div>
          <div className="steps">
            {steps.map(({ icon: Icon, name, description, action, href }) => (
              <article key={name}>
                <div className="stepicon">
                  <Icon />
                </div>
                <h3>{name}</h3>
                <p>{description}</p>
                <a href={'#' + href}>
                  {action}
                  <ArrowRight />
                </a>
              </article>
            ))}
          </div>
        </section>
        <div className="bound">
          <section className="feature">
            <div>
              <div className="eyebrow">
                <ScanLine />
                Chrome extension
              </div>
              <h2>Read a policy right where you find it.</h2>
              <p>
                Choose the text, click TermsLens and compare it with the original page. Connect Chrome
                here for quick access to the extension.
              </p>
            </div>
            <a className="call" href="#install">
              Install TermsLens <ArrowRight />
            </a>
          </section>
          <section className="qa">
            <h2>Common questions</h2>
            <div>
              <details>
                <summary>
                  Can I use the website without Chrome?
                  <ChevronDown />
                </summary>
                <p>
                  Yes. Choose Review terms to paste a policy or open a plain text file in a modern
                  browser. Reading another website directly requires the Chrome extension.
                </p>
              </details>
              <details>
                <summary>
                  What does Connect Chrome share?
                  <ChevronDown />
                </summary>
                <p>
                  Only a short-lived connection code and fixed launch commands. The site cannot request
                  a page scan, receive your report or view a private document through this connection.
                </p>
              </details>
              <details>
                <summary>
                  How reliable are the explanations?
                  <ChevronDown />
                </summary>
                <p>
                  TermsLens uses rules for common English phrases and a few German ones. A review flag
                  points to wording worth checking. Other terms and exceptions may still be missed. Read
                  the original before you act. This tool provides no legal advice.
                </p>
              </details>
            </div>
          </section>
        </div>
      </main>
    </>
  )
}
function Guide({ privacy }: { privacy: boolean }) {
  return (
    <main className="articlewrap" id="main">
      <a href="#home" className="back">
        <ChevronLeft />
        TermsLens home
      </a>
      {privacy ? (
        <>
          <h1>Privacy &amp; limits</h1>
          <p className="lead">
            TermsLens checks policy text in your browser. You decide what to open, save or copy.
          </p>
          <h2>Website visits</h2>
          <p>
            The hosting provider receives ordinary page and download requests, including network
            information such as your IP address. This build includes no advertising, analytics or
            document upload endpoint. Links to the LKNZMZD hub open a separate site.
          </p>
          <h2>Policy text</h2>
          <p>
            Pasted documents, TXT files and review results stay in the current review. Leaving or
            reloading a review clears the app view. Clipboard copies, downloaded reports, browser
            recovery and device backups are under your control.
          </p>
          <h2>Extension access</h2>
          <p>
            The extension uses temporary activeTab access and scripting when you click it. It reads a
            selection or main-frame text and uses a title, hostname, capture time and temporary tab and
            document identifiers for citations. It skips common form controls and hidden sections.
            Visible personal details can still be included. Select only the text you want to review.
          </p>
          <p>
            Unclaimed reviews expire from worker memory after 25 seconds or when the worker is
            discarded. Show on page checks the document and text again. The original page can observe
            changes to scrolling or selection.
          </p>
          <h2>Optional website shortcuts</h2>
          <p>
            Only {new URL(ORIGIN).hostname} can request this connection. The extension sends its ID and
            a one-time code in an address fragment, removed by the site on arrival. The invitation
            expires after five minutes. The connected tab and Chrome session store a replacement code
            locally. The grant lasts up to eight hours. Only a blank review and built-in examples can be
            opened.
          </p>
          <p>
            Select Connected and then Disconnect, or use Website → Disconnect website inside the
            extension. Closing the connected tab also revokes the grant. A new invitation replaces the
            old one.
          </p>
          <h2>Accuracy</h2>
          <p>
            TermsLens checks common English phrases and a small set of German patterns. Some legal
            conditions need more context. A missing match does not mean there are no restrictions.
            Website spacing is normalized and line numbers refer to the displayed snapshot. DocuMind
            flags possible dates and actions for manual review. Check the original before acting.
          </p>
          <p>
            Up to 100,000 characters, 10,000 lines and 250 displayed results per view. Plain UTF-8 TXT
            files must be at most 400 KB. Images, PDFs, dynamic pages and collapsed sections may need
            manual copying. This reading aid provides no legal advice.
          </p>
          <a className="call" href="#review">
            Review terms <ArrowRight />
          </a>
        </>
      ) : (
        <>
          <h1>Install TermsLens</h1>
          <p className="lead">
            Download the unpacked extension for desktop Chrome. This version installs manually.
          </p>
          <a
            className="call"
            download={offline ? 'LKNZMZD-TermsLens-' + VERSION + '-Chrome.zip' : undefined}
            href={CHROME_DOWNLOAD}
          >
            <Download />
            Download Chrome ZIP
          </a>
          <p className="checksum">
            Version {VERSION} · SHA-256 <code>{CHECKSUM}</code>
          </p>
          <h2>Load the extension</h2>
          <ol>
            <li>
              Extract the ZIP into a permanent folder. Find the folder containing{' '}
              <code>manifest.json</code>.
            </li>
            <li>
              Open <code>chrome://extensions</code> in desktop Chrome 120 or later and enable{' '}
              <b>Developer mode</b>.
            </li>
            <li>
              Choose <b>Load unpacked</b>, select that folder and pin TermsLens in your extensions menu.
            </li>
            <li>
              Visit a policy page, select a passage if needed and click the TermsLens toolbar icon. Your
              review opens in a new tab.
            </li>
          </ol>
          <h2>Connect website shortcuts</h2>
          <ol>
            <li>
              In TermsLens, choose <b>Website</b> and then <b>Connect shortcuts</b>.
            </li>
            <li>
              Confirm on the new tab at <b>{new URL(ORIGIN).hostname}</b> within five minutes. Preview
              addresses and local files cannot connect.
            </li>
            <li>
              Choose <b>Connected</b> to open a blank review or examples. To revoke access, choose{' '}
              <b>Disconnect</b>.
            </li>
          </ol>
          <h2>Updating from version 1.0</h2>
          <p>
            Replace the files in the existing unpacked extension folder with the new contents. Click
            Reload on its Chrome extensions card. The storage permission is for temporary shortcut
            codes. Reconnect after reloading.
          </p>
          <a className="back" href="#review">
            Use the web reader instead <ArrowRight />
          </a>
        </>
      )}
    </main>
  )
}
function Website() {
  const [route, setRoute] = useState(page)
  useEffect(() => {
    const change = () => setRoute(page())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.title =
      (
        {
          install: 'Install TermsLens',
          privacy: 'Privacy & limits',
          review: 'Policy reader',
          documind: 'DocuMind',
        } as Record<string, string>
      )[route] || 'TermsLens · LKNZMZD'
    if (route === 'how') document.getElementById('how')?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [route])
  const preview = /^sample-[013]$/.test(route)
  if (preview || route === 'review' || route === 'documind')
    return (
      <Review
        key={route}
        initial={preview ? { source: sample } : {}}
        startIndex={preview ? Number(route.slice(-1)) : 0}
        dates={route === 'documind'}
        home={() => go('home')}
      />
    )
  return (
    <div className="site">
      <Header />
      {route === 'install' || route === 'privacy' ? <Guide privacy={route === 'privacy'} /> : <Home />}
      <Footer />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Website />)
