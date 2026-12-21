# E10 curated photography

PR #84 provided 34 ranked selections and 68 responsive WebP files. The original scores, projects and categories from the Intervised Universal Visual Rankings ledger are in curated-rankings.json, keyed by selection ID.

Development uses src/selects.ts and src/portfolio.ts for the gallery and project placements. Each ID has public/photos/<id>.webp and public/photos/<id>-small.webp. Keep scripts/public-media.json in sync with any replacements. Keep originals and local manifests in private-media/ or media-review/.

The staging registry and importer in the PR history were superseded by the direct integration in 666ef71c. Do not run that importer against this gallery.
