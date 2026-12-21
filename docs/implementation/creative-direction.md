# Intervised creative direction · E10.02

December 21, 2026 · Development direction for review. The owner skipped E10.01. This document records the implementation choices for this pass so future contributors can continue them. It does not imply owner approval of later redesigns or production release.

## The idea

Make the public site feel like a New York studio publishing its own magazine. Let a visitor see the photograph, hear the recording or try the interface before asking them to read a long explanation. Use the orbit in the Intervised logo as the recurring graphic. In the current build it appears in fine lines behind the opening photograph. The same line weight carries into four drawings made for the disciplines.

A client should be able to answer three questions on a phone. What can this studio help me finish? Can I see or hear an example? How do I start? Keep the direct service and project paths visible while people explore.

## Visual language

- Use the deep navy canvas (#001428), warm paper text (#faf6ed) and brass (#f4c95d). Brass identifies the primary action and the active location. Keep the original wordmark and proportions.
- Set headlines and interface text in Inter. Use italic Instrument Serif for a single expressive phrase or an image caption. Use the system monospace face for frame counts, categories and short production notes. Keep body copy natural and balanced across lines. The font files are already bundled.
- Anchor each composition with one strong image, title or interaction. Vary scale through open layouts, fine rules and deliberate crops. Start with the shared five-pixel corner radius for stills and actions. Keep the surface flat where possible. Reserve translucent layers for controls that need contrast over media.
- Avoid nested cards, floating label boxes, repetitive gradient panels, emoji and text-art icons. Use plain language and Lucide SVGs for controls. Decorative drawings stay hidden from assistive technology.
- Stock photographs can illustrate services. Keep them separate from work the studio has actually made. Never pass a stock image off as commissioned work, a team member or the physical studio. See [service covers](service-covers.md). Use original approved images for the portfolio. Editorial scores guide selection and have no mandatory cutoff.

## Four disciplines

| Division | Accent and mark | Show first | Action to preserve |
| --- | --- | --- | --- |
| Audio | Brass #f4c95d, layered waveform | A real mix, performance or original release | Play on request, pause, open the pack or book a session |
| Visuals | Coral #ff9f90, rotating lens planes | A strong full frame with room for the subject | Open the viewer, inspect credits, move between frames |
| Web | Sky #91caff, offset page planes | A working interaction in a real case study | Inspect the implementation or request a fix |
| Systems | Mint #89e0cf, converging paths | A tool transforming an input into an observable result | Launch the tool or discuss a workflow |

Keep the name beside the drawing. Color alone never identifies a destination. The decorative waveform does not claim to represent a recording. Use the same artwork in the index and destination. Controlled previews belong inside proof viewers. Keep retired client sites historical.

## Motion and navigation

Use the existing media controls and project geometry. A change of photograph also changes the light behind it. Keep the image counter and caption tied to the current frame. Use short, interruptible strokes on hover and keyboard focus. Make the destination directly tappable with no hover prerequisite. Respect reduced motion. Do not autoplay audio or force scroll position. The initial experience must remain usable without GPU acceleration.

On mobile, use a clear active indicator and preserve the existing five destinations, safe areas, visible focus and explicit return paths. On desktop keep Home visible and use the same accent for active navigation. Use direct action labels. An account, agreement or billing screen should prioritize legibility and explicit states.

## Where the decisions live

- src/direction.css loads last from src/main.tsx. It owns shared tokens, header and action treatments, photo lighting, typography and responsive rules. Scope new artwork to its surface. Avoid adding new competing theme layers.
- src/DivisionArt.tsx draws four scalable marks. src/pages/Home.tsx, src/pages/Services.tsx and src/ui.tsx connect them through data-division and the local --signal property.
- src/HeroPhotos.tsx binds the frame ID and count to approved photography. Keep future photo choices in src/portfolio.ts and review their crop and ambient color.
- tests/direction.spec.ts checks keyboard routing, consistent colors, reduced motion and narrow screens. Run npm run verify:release with the browser dependencies described in [E09](E09.md). Check real views at 320, 353, 390 and 1440 pixels. Preserve E09 performance budgets and WCAG 2.2 AA. Never change a geometry baseline just to silence a failed test.

## Subsequent work

E10.03 can revisit the opening composition, storytelling and transition into selected work. E10.04 covers navigation and spatial transitions. E10.05 covers interactive proof. E10.06 expands the four disciplines. E10.07 develops photography, catalog and audio. E10.08 covers Lab, Academy and Systems. E10.09 focuses on mobile art direction. E10.10 verifies the assembled experience. These are planned passes. Preserve the existing account, commerce, permission, media and release controls throughout.
