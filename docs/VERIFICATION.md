# Verification notes for 1.1.0

## Completed

- TypeScript strict type checking, production bundle generation and verification of both pinned DocuMind source hashes.
- 42 passing Node tests for direct rules, negation, deadlines, item conditions, fees, exceptions, competing clauses, evidence offsets, date ambiguity, limited German coverage, oversized inputs and report exports.
- Chrome Headless Shell 159.0.8154.112 with Playwright, using synthetic data. Checked all nine sample citations, filtering, navigation, DocuMind, changing date order, report download, pasted HTML treated as text, UTF-8 import, invalid files, clearing a review and no HTTP requests from the offline demo.
- Checked document width at 320, 375, 390, 768, 801, 910 and 1300 pixels and verified a highlighted passage in the mobile dialog. Also visually inspected desktop and mobile layouts.
- Ran the DOM capture function against a browser fixture for selections, inline elements, hidden controls, duplicate text, closed sections, oversized text and stale-page rejection. Checked the shipped manifest, ZIP and worker with a simulated Chrome extension API adapter.

## Website checks

- The Cloudflare archive was checked against the build output. Both the offline preview and the served test fixture supplied the same Chrome ZIP as the extension build.
- The website tests use the generated static files with a local Playwright request handler. The production URL is simulated. They cover eight viewport widths, the three examples, text review, DocuMind, installation, privacy and preview restrictions.
- The compiled service worker and real website were exercised with simulated Chrome messaging and tab metadata. Tests check one-use invitations, approval timing, origin and tab checks, launch allowlisting, reconnect behavior, expiry, disconnect and tab closure.
- Wrangler 4.176.0 accepted the static assets configuration in a dry run. No Cloudflare deployment or DNS change was made.

## Still to verify in full Chrome

The build environment denied the process socket needed to start full Chrome for Testing. The unpacked installation smoke test and physical toolbar click were not verified here. The included workflow runs the full installation smoke test in a Chromium-capable environment. No GitHub workflow was triggered by this handoff.

1. Run `npm run check` and `npm run test:chrome` with full Chromium installed. Confirm extension registration, real worker messaging, permissions and the sample flow.
2. Load `dist/chrome` as an unpacked extension. Open a public HTML policy. Click the icon and compare several quoted passages against the original.
3. Select a short excerpt first and repeat. Ensure unrelated paragraphs are missing. Try **Show on page** from both kinds of review.
4. Navigate the source tab to a different document. The original review should stay usable and decline to jump to stale content.
5. Try a restricted tab, use paste, then export a source TXT file and import it into DocuMind. Verify that blank lines and source passages remain aligned.
6. On the deployed domain, open Website in the extension and approve a connection. Confirm all three launches work, disconnect and confirm a fresh invite is required.
7. Confirm the installed extension makes no outbound document requests and keeps no review history after a reload.

Tests measure specific examples, not real-world legal accuracy. There has been no Chrome Web Store submission, independent security audit or legal review.
