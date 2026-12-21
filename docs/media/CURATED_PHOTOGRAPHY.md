# Curated photography integration (S/A) — E10 media handoff

The canonical source is the Notion **Intervised — Universal Visual Rankings** ledger. S = 90–100, A = 80–89. Scores describe visual quality, not permission to publish. The ledger includes restricted files; never export these into a public repo.

The development branch integrates a rights-gated media registry with the existing responsive photography gallery and hero. The initial registry is empty. No new images, private links or client likenesses are publicly exposed. All 15 existing portfolio photographs and their routes remain unchanged.

## Private source and publication

1. Work from a privately delivered owner review package. Do not commit the original photos, private manifest, Drive IDs, client contracts or release forms.
2. Inspect the exact originals, confirm the Notion score and check for duplicate media where applicable.
3. Record five independent clearance gates per photograph in the **private** manifest: portfolio owner approval, photographer usage rights, all identifiable subject/likeness clearance, client/venue clearance, and attribution review. All five must be explicitly true. Notion's "Check before publishing" is not approval.
4. Copy approved entries into a separate manifest and run `python3 scripts/import-curated-photos.py --manifest /private/approved.json --source-dir /private/sources --repo .` for a dry run. The script requires Pillow. Run again with `--publish` only when every selected file passes.
5. Inspect generated `public/photos/curated-*.webp` and `-small.webp` plus `src/approved-curated-photos.ts`. Verify credits, ALT text, crops, bundle/performance, browser/device compatibility, tests and client rights before merging.

Each generated image preserves its aspect ratio and has an optimized large (1440px max edge) and small (700px max edge) WebP derivative. Optional `hero: true` explicitly permits a photo into the existing hero, without replacing the homepage structure. Original source photos stay untouched in Drive.

The owner's S/A request supersedes the earlier proposed >95-only curation gate for this specific batch. The consent, technical quality, attribution and client-access gates remain mandatory. No production deployment is authorized.
