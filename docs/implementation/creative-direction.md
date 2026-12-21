# Intervised creative direction · E10.04

December 21, 2026 · Development direction for review. The owner skipped E10.01. This document records the implementation choices for this pass so future contributors can continue them. It does not imply owner approval of later redesigns or production release.

## The idea

Make the public site feel like a New York studio publishing its own magazine. Let a visitor see the photograph, hear the recording or try the interface before asking them to read a long explanation. Use the orbit in the Intervised logo as the recurring graphic. Draw the gold orbit once on entry and let the work take over.

A client should be able to answer three questions on a phone. What can this studio help me finish? Can I see or hear an example? How do I start? Keep the direct service and project paths visible while people explore.

## Visual language

- Home uses near-black #080808, warm black #10100f, bone #f1ebdf, champagne #c7a574 and fine #38342f rules. The existing shell elsewhere retains its E10.02 palette pending later passes.
- Set display text in upright Instrument Serif, body in Inter and transport labels in a system monospace. Stack the headline on phones. Keep edges square. Reserve the round glass control for opening the reel.
- Avoid nested cards, floating label boxes, repetitive gradient panels, emoji and text-art icons. Use plain language and Lucide SVGs for controls. Decorative drawings stay hidden from assistive technology.
- Stock photographs can illustrate services. Keep them separate from work the studio has actually made. Never pass a stock image off as commissioned work, a team member or the physical studio. See [service covers](service-covers.md). Use original approved images for the portfolio. Editorial scores guide selection and have no mandatory cutoff.

## Four disciplines

| Division | Accent and mark | Show first | Action to preserve |
| --- | --- | --- | --- |
| Audio | Champagne #c7a574, layered waveform | A real mix, performance or original release | Play on request, pause, open the pack or book a session |
| Visuals | Coral #ff9f90, rotating lens planes | A strong full frame with room for the subject | Open the viewer, inspect credits, move between frames |
| Web | Sky #91caff, offset page planes | A working interaction in a real case study | Inspect the implementation or request a fix |
| Systems | Mint #89e0cf, converging paths | A tool transforming an input into an observable result | Launch the tool or discuss a workflow |

Keep the name beside the drawing. Color alone never identifies a destination. The decorative waveform does not claim to represent a recording. Use the same artwork in the index and destination. Use verified interface captures for the Web and Systems chapters and work previews. Keep retired client sites historical.

## Motion and navigation

Open on “Sound. Image. Systems.” The orbit lasts up to 1.5 seconds once per session and dismisses on input. Chapter hover, focus, tap or a horizontal swipe selects a preview. Play reel opens a viewport-sized dialog at that chapter. In the dialog the same four buttons seek in five-second increments. Use native controls, captions and Escape. Keep previews silent and pause them offscreen. Reduced motion and data saver use stills.

The first image is [illustrative stock](https://images.unsplash.com/photo-1598488035139-bdbb2231ce04) under the [Unsplash license](https://unsplash.com/license), graded and served locally. It dissolves to the existing gallery session. Replace with original moving console footage when available. The 20-second reel combines the first ten seconds of In the Room with the Heartz4Sale and service finder captures over Nothing New. The Systems clip shows rule-based intake. It makes no AI inference claim. The 24-second The World Around It is a separate film. Keep the service thumbnails distinct, retain full project and contributor links, and preserve the photo archive and Step Dad player. Make the destination directly tappable with no hover prerequisite. Respect reduced motion. Do not autoplay audio or force scroll position. The initial experience must remain usable without GPU acceleration.

On mobile, use a clear active indicator and preserve the existing five destinations, safe areas, visible focus and explicit return paths. On desktop keep Home visible and use the same accent for active navigation. Use direct action labels. An account, agreement or billing screen should prioritize legibility and explicit states.

## Where the decisions live

- src/direction.css loads last from src/main.tsx. It owns shared tokens, header and action treatments, cinematic home styles, typography and responsive rules. Scope new artwork to its surface. Avoid adding new competing theme layers.
- src/DivisionArt.tsx draws four scalable marks. src/pages/Home.tsx, src/pages/Services.tsx and src/ui.tsx connect them through data-division and the local --signal property.
- src/Cinema.tsx owns the stage. Use public/cinema for reviewed derivatives and update scripts/public-media.json and scripts/validate-media.ts together. The former HeroPhotos component is retained off the homepage.
- tests/direction.spec.ts checks keyboard routing, consistent colors, reduced motion and narrow screens. Run npm run verify:release with the browser dependencies described in [E09](E09.md). Check real views at 320, 353, 390 and 1440 pixels. Preserve E09 performance budgets and WCAG 2.2 AA. Never change a geometry baseline just to silence a failed test.

## Subsequent work

E10.03 replaces the opening photo carousel, expands project imagery and moves the four service destinations into Popular services. The six-section Chromium baselines now reflect these changes at the same widths and tolerance. Keep tests/journey.spec.ts coverage for chapter selection, focus, motion and data saver. E10.04 implements the navigation described below. E10.05 covers interactive proof. E10.06 expands the four disciplines. E10.07 develops photography, catalog and audio. E10.08 covers Lab, Academy and Systems. E10.09 focuses on mobile art direction. E10.10 verifies the assembled experience. These are planned passes. Preserve the existing account, commerce, permission, media and release controls throughout.

## E10.03 verification notes

Run the E09 matrix against the local preview with the same 390 and 1440 pixel viewports. The initial reduced-motion page stayed below 350 KB across Chromium, Firefox and WebKit. Interactive playback and motion-enabled previews add media bytes. The explainer poster loads near its section and the favicon is a 64 px export of the existing mark. The 20-second film loads only on activation. Confirm motion, sound, browser controls and safe areas on physical phones before production.

## E10.04 · Full-screen navigation

Keep the desktop navigation and mobile bottom bar from section 2 of the [engineering specification](https://app.notion.com/p/43badfe90e7081d3945ce331ce276a99). The black and champagne navigation shell follows visitors across routes. Home and Account are explicit in the menu. Work, Services, Studio, Systems, Catalog and Journal are numbered. Services remains a direct path to intake. Studio targets the founders section. Photography, Academy, Lab, The Field, About, Work with us, Careers and Contact remain one tap away. The final action opens a custom project request.

The native dialog contains keyboard focus, scrolls independently and closes on Escape or selection. Browser Back restores focus to the menu trigger when returning from a menu link. Hover and keyboard focus change the picture. Touch opens a destination immediately. Respect reduced motion and avoid animating restored history positions. Keep the active route distinct from a temporary preview.

### Photo review

[PR 84](https://github.com/PrinceJonaa/intervised/pull/84) at fe470b5 contains 34 pairs of derivatives. The [Notion ledger](https://app.notion.com/p/43aadfe90e708119b1d2c59d00fe6c7f) separates ranking from publication clearance. The approved gallery remains intact. Three unchanged small derivatives are staged under src/menu-preview for development review. Work uses the violin portrait, Studio uses the duo, and Catalog labels Manhattan as cover artwork. No client images from the new batch enter this pass.

Run INTERVISED_REVIEW=1 npm run build for a local review build. Vercel preview builds use VERCEL_ENV=preview. Confirm the menu-preview folder has exactly three WebPs, and that opening the menu requests only the selected frame. Standard builds omit these derivatives and use approved portfolio frames. Keep production on hold pending publication review. A future merge of PR 84 must address its public/photos paths separately because Vite copies public assets regardless of registry status.
