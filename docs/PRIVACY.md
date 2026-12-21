# Privacy and accuracy

## Permissions

| Permission | Use |
| --- | --- |
| activeTab | Temporary access after clicking the toolbar action on a page |
| storage | Store temporary invitation and launch codes in Chrome session storage |
| scripting | Run an isolated text reader on that tab and recheck an exact quote when requested |

There are no standing host permissions, background page scans, content scripts on every site, cloud calls, analytics, saved history or persistent document storage. The extension packages all application code, fonts and icons. No installation or registration is needed for the standalone demo.

## Website and shortcuts

A visit or a ZIP download generates a normal hosting request. The static site has no policy ingestion API. Its own application code sends no policy text to the host. Visitors may leave the site through the LKNZMZD hub link.

The extension accepts external messages from the configured HTTPS host only. Connecting is voluntary. A five-minute invitation carries the extension ID and a one-time random code in an address fragment. The site removes this fragment. Approval rotates the code and binds it to the invited top-level tab. Chrome session storage retains only the current tab identifier, temporary authorization code, expiry, launch timestamp and connection state. The website stores its own code and extension ID in the tab's session storage. If browser storage is unavailable, the website keeps the connection in memory only. Do not copy or send an invitation.

Commands open only a blank extension review or built-in examples. The site cannot supply a URL, launch an active-tab scan or retrieve a review. Revoke with Connected → Disconnect or Website → Disconnect website. The connection expires after eight hours at most. Closing the invited tab or replacing the invitation revokes it sooner. Expired session metadata may remain until the next request or browser session cleanup.

## What stays in memory

The page reader collects ordinary main-frame text or the selected excerpt, a page title, hostname and capture time. The review tab gets the source tab and document identifiers for returning to the quote. Source paths and query strings are not added as metadata. They may still appear inside visible text or a page title. That material can contain personal data even when form controls are excluded. Prefer selecting just the necessary public passage.

A random one-time token identifies a pending capture in service-worker memory. The opened extension page claims it and removes the fragment from its address. Unclaimed entries expire after 25 seconds or when the worker is discarded. The service worker has no persistent copy.

Selecting **Show on page** can change the selection and scroll position. Other scripts on that page may observe these interactions. The reader refuses to navigate to a changed document or different text. On a selection-based review it preserves the excerpt.

Copying and saving are explicit choices. Files, clipboard history, downloads, browser session recovery and other applications are outside the extension's control. Clear or close ends an in-app review. This does not securely erase memory or delete saved copies.

## How to interpret results

The rule engine matches whole supported phrases after normalizing spacing and selected heading prefixes. Timing, prices and conditions in direct explanations come from those phrases. Other recognized topics produce questions or definitions with a review flag. It can miss clauses, join or split text incorrectly, or flag normal statements. A quote verifies where the text came from. It cannot verify the contract's completeness, enforceability or relevance to a particular customer.

One-based line numbers refer to the displayed snapshot. Per-line character offsets are zero-based UTF-16 offsets. Before displaying each finding the engine compares the original substring with the quote. Some adjacent exceptions and conflicting limits are flagged. The system cannot reliably resolve cross-references, nested exceptions, alternative plans, conditional billing rules or changes to local law. Open the full policy, read the surrounding text and confirm important decisions with the provider or an appropriate adviser.
