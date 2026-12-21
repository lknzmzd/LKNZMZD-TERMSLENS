# LKNZMZD TermsLens 1.1.0

A Chrome Manifest V3 companion to DocuMind. Select a passage or open a policy page and click TermsLens. A new review tab pairs plain-language notes with the exact captured text. The standalone HTML demo runs the same reader and rules on a sample, a local TXT file or pasted text.

## Website and Chrome shortcuts

The website includes working examples, the browser-based reader, local DocuMind tools, an install page, a privacy page and a Chrome download. Open the single-file Website preview directly or publish the static assets with the [Cloudflare setup guide](CLOUDFLARE.md). The default hostname is proposed and has not been deployed as part of this package.

**Website** in the extension offers a simple visit, **Connect shortcuts** or **Disconnect website**. Connection is optional. Only the exact production origin can receive an invitation. Confirm in the new tab within five minutes, then use **Connected** to open a blank review, the sample or the DocuMind example. Approval applies to that tab for up to eight hours. A new invitation replaces the previous grant. The separate web reader accepts pasted text and TXT files. Site buttons cannot read a different tab or receive a report through this connection.

To upgrade an unpacked installation, replace the contents of its existing extension folder with the new Chrome ZIP contents, reload its card on the extensions page and reconnect if desired. The added storage permission supports temporary session grants.

## Install the unpacked extension

1. Extract the Chrome ZIP into a permanent folder. The folder should contain `manifest.json` directly.
2. Open `chrome://extensions` in desktop Chrome and enable **Developer mode**.
3. Choose **Load unpacked** and select that folder. Pin **LKNZMZD TermsLens** in the extensions menu if useful.
4. Open an HTTP or HTTPS policy page. Expand the relevant sections. Select a passage to limit the review, or clear any selection to scan the main document.
5. Click the extension icon. A fresh tab opens. For a first check, use a public policy without personal details.

For the source package, run the build first and load `dist/chrome`. A development build can be removed from the same extensions page. Nothing was published to a store.

## Read and check

- **Key terms** groups common renewal, cancellation, return, refund and general contract wording. The topic filter narrows the list. A clause with a renewal and cancellation deadline can appear under both topics.
- Select a card to highlight the corresponding sentence in **Original text**. Use the up and down arrows to move across the filtered results. The expanded reader works on small screens.
- **Check wording** calls attention to unsupported phrasing, nearby conditions and some competing statements. Verify all amounts, deadlines and exclusions, including unmarked passages.
- **Show on page** is available for a captured web page. It verifies the original document ID, text and location before scrolling back. For a full-page scan it selects the exact passage. For a selected excerpt it preserves the original selection. A dynamic page may need a fresh scan.
- **DocuMind** runs the bundled DocuMind 0.2.0 engine on the snapshot. It identifies possible dates, actions, document categories and phrases that need review. Choose the correct order for slash dates. A cue alone does not establish an obligation.
- **Export** saves or copies a plain-text report with source lines and quotes. Filters do not remove findings from the report. Open the DocuMind tab before exporting to include its results. **Save original text** exports a UTF-8 file accepted by the standalone DocuMind application.
- **New review** accepts pasted text or a plain UTF-8 TXT file. It also offers a sample and **Clear review**. Reloading or closing a review loses the in-memory results.

## Scope

English patterns cover many common phrases. A few German rules recognize renewal wording, notice periods and return shipping. Neither language has complete coverage. There is no generative AI, retrieval of linked policies, automatic legal advice or calendar calculation. A missing result says nothing about your rights or obligations. Check the original document, especially exception clauses, account-specific terms, separate schedules and regional policies.

Website capture uses the main HTML document. It omits hidden controls, closed disclosure contents, form field values and child frames. Shadow trees, image text, complex layouts, dynamically loaded sections and PDFs may be incomplete or unsupported. Use paste for restricted pages. Text layout whitespace is normalized. Citations use the captured lines, not the site's source-code line numbers.

Limits are 100,000 UTF-16 code units, 10,000 lines and 400,000 bytes for a TXT file. Capture also has traversal limits. Large sources are rejected, with a prompt to choose an excerpt. Each view displays up to 250 results and discloses omitted matches. Export uses the same limit. Save the original text to keep the complete snapshot.

## Build and verification

Use Node.js 24 and npm. The TypeScript and React app bundles with esbuild. The lockfile pins dependencies. The final extension and demo do not require a package manager, a server, credentials or runtime downloads.

```sh
npm ci
npm run build
npm test
npm run typecheck
npx playwright install chromium
npm run test:browser
npm run test:website
npm run test:chrome
npx --yes wrangler@4.176.0 deploy --dry-run
```

`npm run check` runs the type checker, Node tests, build and browser suites. The separate `test:chrome` command requires full Chromium with extension support. Set `CHROMIUM_PATH` to an appropriate executable to override Playwright's browser. The browser suite can run with Chrome Headless Shell. The extension installation check requires full Chromium or Chrome for Testing.

Build outputs are in `dist/`. The extension ZIP has the manifest at its root. The demo and site preview are self-contained HTML files. The Cloudflare ZIP includes the deployable site and the actual Chrome download. Publish only dist/site from a source build. The build verifies the two upstream source modules before bundling them. Keep their line endings as LF.

## Source guide

| Path | Purpose |
| --- | --- |
| `src/worker.ts`, `src/capture.ts` | On-demand extraction, one-time handoff and live passage verification |
| `src/engine.ts`, `src/model.ts` | Rules, source offsets, related text, limits and sample |
| `src/documind.ts`, `documind/` | DocuMind adapter and pinned upstream analysis modules |
| `src/app.tsx`, `src/reader.tsx`, `src/dialogs.tsx`, `src/style.css` | Review interface, source panel and import dialogs |
| `src/site.tsx`, `src/site.css` | Homepage, sample navigator, local review entry points and help pages |
| `src/bridge.ts`, `src/site-connection.tsx`, `src/website-button.tsx` | Invitation flow and fixed launch commands |
| `src/config.ts`, `wrangler.jsonc`, `public/_headers` | Production address, Worker assets and response headers |
| `src/report.ts` | Export and locating a passage on the source page |
| `tests/`, `scripts/` | Unit checks, build, browser testing and installation smoke test |

See [DocuMind integration](docs/DOCUMIND.md), [Privacy and accuracy](docs/PRIVACY.md) and [Verification notes](docs/VERIFICATION.md).
