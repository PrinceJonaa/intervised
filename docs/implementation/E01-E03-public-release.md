# Intervised 2.0 public experience · E01–E03

Development only, December 20, 2026. This supersedes the open public UX items in the earlier E00–E03 and E02 checkpoints. Existing private workspace, billing, production routing and deployment policy are unchanged.

## E01 · Navigation

- Use the named Home link or mobile Home tab. Work sections link to websites, photography, interactive studies and systems. Create includes Studio. The footer and static pages remain usable without JavaScript.
- Route focus runs inside the resolved Suspense boundary. Returning to a link restores its position and focus when the original link is present. Changes to a filter do not refocus main. Router updates are synchronous so controlled queries and rapid photo arrow presses cannot read an old URL.
- The legacy /beats redirect stays pinned to Step Dad regardless of which release is featured. Account and contact links are shared with the prior implementation.
- The build checks every rendered HTML document for one main heading and local href/src targets. This checks paths only. Browser checks cover selected anchors, redirects, query states, touch, keyboard, media, static browsing, 320 px layout and automated accessibility.

## E02 · Photography and evidence

- /photography?photo=band-stoop opens the shared viewer. Copy link uses the public derivative route. The archive shows original proportions, archive context, optional scoped credit, zoom, touch and keyboard navigation. Swiping is disabled while zoomed so the enlarged frame can pan. The homepage strip preloads near the viewport, uses hidden visual repeats at the wrap and pauses for manual interaction. Hero rotation remains separate.
- Public inventory joins src/portfolio.ts, src/proof.ts, src/films.ts and src/publication.ts against scripts/public-media.json. Prerender rejects unknown or changed placed media, missing source fields and exact duplicate files. Reusing one file in multiple placements is permitted. The browser comparison checks 64-bit difference hashes for all gallery pairs and corresponding previews. Investigate a flagged pair visually. An absence of flags does not establish rights or uniqueness.
- To add a photograph, verify source access, private master, current use rights and consent, compare candidate and archive visually, then add only the approved derivatives, checksums, dimensions, alt, focal position and approved credits. Scores are advisory. Never copy a private candidate into public to preview it. The lock records existing public bytes, not independent legal clearance.
- Project tours remain the actual HBK and BBB captures. Service examples include the 320 px fix, a rule-based intake walkthrough, a portrait and an editorial reel. No fabricated AI result, audio comparison, ISMS group photograph or live partnership. The ISMS profile isolates the route matching behavior from PrinceJonaa/ISMs-Site at 0233adcbe0129d4ef6e0b5a580af41a3b6bb096b, src/components/layout/MobileNav.tsx. This is a component reconstruction, not a screenshot of a current deployment.

## E03 · Public attribution, product discovery and requests

- Public profiles are addressed by /about?profile= followed by prince-jona, reina-hondo, black-boy-band or isms. Preserve independent roles. No training records, employment or authority are inferred from a credit. To withdraw visibility, remove the relevant scope and public record, including associated biography, imagery, data and any direct references, then rebuild. UI filtering alone is insufficient to purge previously shipped content. Keep consent evidence outside the client. No new individual endorsements were inferred.
- Work with us separates commissions, collaboration, learning, contribution and partnership. A request receipt confirms inbox delivery only. No invoice, acceptance, reservation, entitlement or charge is created by this flow.
- Add releases to packs in src/beat-pack.ts with unique URL-safe slug and ZIP, approved cover, title and nonempty track list. The first release is featured. Store only public MP3s as /beats/{track-slug}.mp3. ZIP creation reads only the listed tracks. Catalog pages, player, license inquiry, route metadata and sitemap derive from this list. Search combines metadata on the same track. Optional genre, mood, producer and license appear only when supplied. Merch, unconfirmed pricing and other empty departments remain absent.
- Run npm run build, npm test, npm run lint and npm run e2e with Chromium. scripts/measure.mjs measures a local preview on port 4173. Field percentiles, real-device accessibility certification, connected payment and entitlement flows remain separate milestones.
