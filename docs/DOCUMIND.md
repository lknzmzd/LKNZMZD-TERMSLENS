# DocuMind connection

TermsLens uses the existing LKNZMZD DocuMind review engine directly. The reviewed DocuMind project runs locally in the browser. It exposes no document ingestion API. No endpoint, token, hosted account or sync service is assumed.

## Version and provenance

The two unmodified JavaScript modules came from [LKNZMZD-DOCUMIND at commit 25b601a](https://github.com/lknzmzd/LKNZMZD-DOCUMIND/tree/25b601a367b1f25dd0dc51d2785c8618627828d1/src). Both Git blob hashes are checked by the build.

| Upstream source | Local file | Git blob SHA-1 |
| --- | --- | --- |
| src/analyze.mjs | documind/analyze.mjs | afe6f2ff082a3d042a9bcc25e82d87a19579384e |
| src/document.mjs | documind/document.mjs | 380662dca4f2c7960f0ca1e7db6bc8cfd4c40ce5 |

The modules retain the upstream project's ownership. Third-party notices for React, React DOM, Scheduler, Lucide and Inter are bundled with each release. The source archive includes a copy in NOTICES.txt.

## Data flow

1. The extension passes the normalized source snapshot to the review tab. The offline demo starts with a fictional sample.
2. Selecting **DocuMind** invokes `analyzeDocument([{number: 1, text}], order)` in that tab. Order is DMY or MDY. No PDF libraries are needed. The review uses one text page, regardless of website layout.
3. The adapter compares every evidence string with its original trimmed line. It rejects a mismatch. Duplicate cues with the same interpretation on the same line are grouped. A date mentioned more than once can appear once.
4. Selecting a result highlights the source line. A relative interval stays relative. Date ordering, business-day rules, holidays, legal effect, negation, clock times and time zones require human verification.
5. To continue in the separate DocuMind application, export **Save original text** and use its **Open PDF or TXT** control. This is a manual file handoff. The embedded review does not modify the standalone application's state.

## Updating

Review upstream changes to both modules and their dependencies. Replace the paired sources together, verify Git blob IDs and update the build pins and version labels. Run the tests and compare dates, line references, limits and exported text on synthetic fixtures before releasing. If integrating into a larger repository, keep this package self-contained or adjust CI's working directory and lockfile path.
