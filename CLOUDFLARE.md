# Deploy TermsLens 1.1.0

Open **docs/Cloudflare-Guide.html** in a browser for the setup steps, checks, troubleshooting, rollback and Cloudflare reference links.

**Proposed hostname** is `termslens.lknzmzd.com`. It must be available and under your control. This package creates no DNS records or Cloudflare resources by itself.

## Option A · Pages Direct Upload

For a single upload, create a Cloudflare Pages project in Workers & Pages and choose the drag-and-drop option. Upload `LKNZMZD-TermsLens-1.1.0-Cloudflare.zip`. Its root has index.html and _headers. Verify the generated pages.dev address. In the Pages project, add the hostname under Custom domains and follow the DNS prompts. Make every subsequent release with a new upload. Moving from Pages Direct Upload to automatic Git deployments requires a new project.

## Option B · Workers Static Assets from GitHub

For updates on pushes, import a repository containing this extracted source into Workers Builds. The suggested repository name is `LKNZMZD-TERMSLENS`. Choose a dedicated project and grant access only to the required repository. No server API or application secrets are needed.

| Setting | Value |
| --- | --- |
| Worker name | `lknzmzd-termslens` |
| Branch | `main` |
| Root | Directory containing package.json and wrangler.jsonc |
| Node | 24 via .node-version or NODE_VERSION |
| Dependency installation | Enabled |
| Build command | `npm run build:web` |
| Deploy command | `npx --yes wrangler@4.176.0 deploy` |
| Static directory | `./dist/site`, configured in wrangler.jsonc |

Check the generated workers.dev deployment. Add the custom domain in Worker's Settings → Domains & Routes. Use a single deployment for this hostname. Preserve existing DNS records for other applications. A separate CI workflow runs tests and a Wrangler dry run without publishing.

## Release check

Verify that `/privacy/`, `/install/`, the downloadable Chrome ZIP, the policy examples and the local reader work. Approve website shortcuts only after deployment at the exact HTTPS hostname. Open the extension and choose Website → Connect shortcuts. Confirm in the new tab within five minutes. Test the blank extension review, sample and DocuMind example. Revoke access from Connected → Disconnect.

If the hostname changes, edit ORIGIN in `src/config.ts`, rebuild, redeploy and install the new extension. Update the optional LKNZMZD hub entry in `docs/hub-entry.json` and documentation as well. Preview domains cannot request extension shortcuts.

[Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Static Assets](https://developers.cloudflare.com/workers/static-assets/) · [Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Workers domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Pages domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
