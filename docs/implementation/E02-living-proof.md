# E02 — Living Proof: development increment (2026-12-19)

Base: `be47b94515b646d92b326c06fcbdfca6e6465e97`. Development branch only, no production promotion, new paid service, external form submission, or provider changes.

## Evidence manifest

The public media in `public/proof` are derivative captures of actual running interfaces, not generated site designs or stock photography. Public artist interfaces were rendered in an isolated Chromium QA session using retrieved same-origin deployed public HTML/static assets. External services, streaming and media downloads were blocked, and WebGL disabled; no private source was copied, login used or live mutation performed. These captures document interface behavior, not external playback or confirmed transactions. The owner's earlier authorization covers their GitHub projects; separate permission/credit checks remain necessary for future imported third-party photography.

| Asset(s) | Source and demonstrated action |
| --- | --- |
| heartz4sale.webp / .mp4 | [Public Heartz4Sale homepage](https://heartz4sale.com/) and same-origin booking form; scroll to release section then follow Book link to /book. No booking submission. Current missing album artwork was not replaced or fabricated in capture. |
| black-boy-band.webp / .mp4 | [Public BBB music route](https://blackboyband.vercel.app/music), show music page and open actual channel menu. No 3D channel switching, radio playback or streaming demonstrated. |
| website-bug-fix.webp | Local Intervised at 320px. Reproduced overflow by removing the exact two max-width:347px rules added in the prior increment, then compared actual browser renders with and without those rules. Document width changed 353px → 320px. The left and right screenshots were arranged into one image; not a historical production screen or client claim. |
| service-workflow.webp / .mp4 | Local Intervised, enter "workflow" into service finder, navigate to AI workflow service scope, then its request form. Rule-based search and navigation, not AI inference or a completed/submitted automation. |

Videos are silent, 5 seconds at 640px width, H.264, fast-start MP4. WebP stills are small compressed captures. Three videos total 173,016 bytes; four stills total 56,466 bytes. Full-screen proof player includes explanatory text, accessible controls, and fallback still. Existing approved studio and band films, archive photographs and Step Dad are unchanged; no new portrait selections imported.

## UX and performance

- Selected Work preserves card dimensions and text; actual interface preview sits inside each card as a muted background, a dark gradient preserves readable text, explicit play/pause and project links remain separate. A single video mounts only after 60% intersection and a 700ms dwell, pauses/offloads outside view, on hidden page, with reduced motion or data saver, while dialogs are open, and on explicit pause. Mouse/focus selects a visible card; touch uses explicit control. Full case-study proof on demand.
- Service cards use a real regression comparison and rule-based workflow screenshot; respective service pages disclose provenance. No claim that the service finder executes AI.
- Home and Work photography strip moves at a gentle rate in view, reverses at ends instead of abrupt jump, and pauses on hover, focus, touch/manual control, hidden tab, reduced motion, data saver, or open gallery viewer. Removed visible scrollbar and homepage divider; accessible arrows remain. This CSS/DOM fallback is not seamless repeating WGPU scene; E04 remains gated.
- Screenshot geometry from 390x900 and 1440x900: hero, selected-work container, services and featured pack rectangles identical to prior branch. Gallery height and the following section Y coordinate differ by 1px (removed border). No CLS observed in single synthetic run.

| Viewport/cache | Local LCP ms | CLS | Transfer bytes |
| --- | ---: | ---: | ---: |
| 390 cold | 440 | 0 | 1,124,905 |
| 390 warm | 380 | 0 | 7,500 |
| 1440 cold | 456 | 0 | 1,084,607 |
| 1440 warm | 404 | 0 | 7,200 |

Linux headless Chromium 158, loopback, unthrottled, one navigation per condition, not production p75. Cold initial transfer includes uncompressed JS/CSS and lazy thumbnails. Only proof stills fetched in initial run; no proof MP4. Main gzipped JS approx 99 KB and CSS 11.41 KB. 600 KB compressed cold target remains unverified; INP, throttled network, real phones, other engines and assistive tech testing pending.

## Remaining gates

- More comprehensive BBB radio/channel walkthrough (actual playback), HBK artwork issue if separately requested, captured ISMS historical proof only with appropriate source, and actual AI-assisted workflow evidence.
- New editorial S-ranked media import pending rights, provenance, dedup and approved selection manifest; preserve approved current pictures.
- Expanded contributor bios and attribution, operational private member/admin areas, independent RhythmCut integration, adaptive Rust/wgpu engine and unified audio are separate increments.
- Do not present proof as client success metrics; no live booking/transaction occurred.

## Validation result

Typecheck, lint, isolated D1 unit 1/1, Vite build and 69-page prerender passed. Final complete browser rerun: **27/27 passed in 55.1s**, including all original 21 checks and six new proof/motion tests. Automated axe checks pass on the new proof views; this is not WCAG 2.2 AA certification. All seven new media blobs matched local Git object hashes. Measurements above preceded the final hover/focus selection and dialog-pause refinements (no geometry changes).
