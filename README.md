# Intervised

A creative and technical studio in New York City and online. This repository contains the public website and the source for its Cloudflare inquiry service.

## Run and check

Use Node 22.13+ and npm. Install Chromium through Playwright if you do not have a system browser.

```sh
npm ci
npm run lint
npm run build
npm test
npx playwright install chromium
npm run e2e
```

The build pre-renders the public routes as HTML, generates a sitemap and loads additional JavaScript by route. Run `npm start` to review the static build. Run `npm run worker:build` and `node scripts/test-server.mjs` for a local site at http://127.0.0.1:3432 with the Worker connected to an ephemeral D1 database. The latter is the server used by the browser tests. Production submissions are never necessary for local development.

## Deployment

Vercel builds the site from Git with the settings in `vercel.json`. Keep the clean URL setting enabled so the pre-rendered pages work as direct links. The public form uses the same-origin `/api/intake` route. Vercel forwards it to a separate Worker. `GET /api/health` verifies that the database is reachable without returning any customer details. Private account and billing features are outside this deployment.

The Worker is deployed independently. For a new environment, use an isolated D1 database. Apply `cloudflare/inquiries.sql`, bind the database as `DB`, and add a rate limiter named `LIMIT` with a dedicated namespace and a limit of 12 per minute. Build the module with `npm run worker:build`. Deploy `.local/worker.mjs` as an ES module with compatibility date 2026-06-01. Match the permitted site origins and Vercel rewrites to the intended environment. Review and deploy the Worker when changing service slugs, revisions or scheduling requirements in `src/catalog.ts`.

Authorized operators can review new entries in the Cloudflare D1 console under the inquiries table. The Worker has no public read or management endpoint. A successful submission saves a message once and returns a reference. It does not send an email, confirm a booking, accept work or process payment.

## Content and recovery

The Intervised wordmark and emblem come from the studio logo. The three photographs in *Between sets* are Intervised originals. The 760 px WebP previews in `public/art` serve the homepage and the 1800 px versions in `public/photos` support the gallery. The web versions omit camera metadata. Keep original files, private footage and client review materials outside the repository. The other artwork and concept reel illustrate the studio’s disciplines. The soundtrack is Huashu’s “City Groove”. Font, soundtrack and tool notices are in `docs/licenses`. The Journal preserves the two previously published articles with their original bylines.

The previous site is preserved at [67afd08](https://github.com/PrinceJonaa/intervised/tree/67afd08004917e44931df13a52295f64e3e5ea62) and the branch `archive/intervised-v1-2026-12-07`. To roll back the public site, promote the previous known-good production deployment on Vercel, then revert the relevant Git changes in a new commit. Preserve inquiry storage across rollbacks. This release does not migrate or delete the former site's database.
