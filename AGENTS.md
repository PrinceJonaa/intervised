# Repository Guardrails

## Git Safety
- After creating a commit on `main`, always run `git push origin main` in the same turn.
- After pushing, verify sync with `git status -sb` and confirm `main...origin/main` has no `ahead` count.
- Never run `git reset` (especially to `origin/main`) unless the user explicitly asks for it.

## Deployment Reliability
- If deployment visibility is in question, verify the latest commit SHA on both local `HEAD` and `origin/main`.
- For Vercel-connected pushes, check commit status and report whether deployment is `pending`, `success`, or `failure`.

## Editorial style
Keep Intervised copy, controls, metadata and public content free of emoji, decorative Unicode arrows and text-art icons. Use descriptive labels and the existing Lucide SVG components. Hide decorative icons from assistive technology and give icon-only controls an accessible name. Preserve private submissions and evidence verbatim.

## Intervised creative direction
Before changing public UI, read [creative direction](docs/implementation/creative-direction.md). E10.03 supersedes the E10.02 navy and rounded treatments on Home. Keep the black canvas, upright display serif, champagne orbit, hairlines, chapter controls and direct project and service routes. Use src/direction.css and src/Cinema.tsx. Distinguish stock atmosphere from verified project captures. Preserve reduced motion, data saver and silent previews. Read the service cover notes before replacing photography. E10.01 was skipped by the owner and E08 remains deferred.

## E10.04 navigation
Keep the explicit Home and Account links, native full-screen dialog, six numbered destinations, direct Photography and Start a project links, and the five mobile shortcuts. Route focus and the service dropdown have separate dismissal behavior. Run tests/directory.spec.ts alongside the journey suite. PR #84 review images are limited to three thumbnails under src/menu-preview. Never move review files to public or publish the full ranking ledger as part of navigation work. See docs/implementation/creative-direction.md.
