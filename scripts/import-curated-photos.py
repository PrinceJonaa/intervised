#!/usr/bin/env python3
"""Import approved S/A photographs from a private local manifest.
Requires Pillow. A dry run never writes public images or source files.
"""
import argparse
import json
import re
from pathlib import Path
from PIL import Image, ImageOps

CLEARANCES = (
    "portfolio_owner_approval",
    "photographer_usage_rights",
    "subject_and_likeness_clearance",
    "client_and_venue_clearance",
    "attribution_reviewed",
)

def check(entry, source_dir):
    required = ("id", "title", "alt", "score", "tier", "project",
                "source_file", "drive_id", "source_url", "clearances")
    for name in required:
        if name not in entry:
            raise ValueError(f"missing {name}: {entry.get('id', '<unknown>')}")
    ident = entry["id"]
    if not re.fullmatch(r"curated-[a-z0-9][a-z0-9-]*", ident):
        raise ValueError(f"unsafe asset id: {ident!r}")
    score = entry["score"]
    if isinstance(score, bool) or not isinstance(score, (int, float)) or not 80 <= score <= 100:
        raise ValueError(f"{ident}: score must be 80 to 100")
    if entry["tier"] != ("S" if score >= 90 else "A"):
        raise ValueError(f"{ident}: tier/score mismatch")
    if not isinstance(entry["alt"], str) or not entry["alt"].strip():
        raise ValueError(f"{ident}: descriptive alt text required")
    filename = entry["source_file"]
    if not isinstance(filename, str) or Path(filename).name != filename or filename.startswith("."):
        raise ValueError(f"{ident}: unsafe local source filename")
    path = source_dir / filename
    if not path.is_file():
        raise FileNotFoundError(path)
    if not isinstance(entry["clearances"], dict):
        raise ValueError(f"{ident}: invalid clearances")
    missing = [name for name in CLEARANCES if entry["clearances"].get(name) is not True]
    return path, missing

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--source-dir", type=Path, required=True)
    ap.add_argument("--repo", type=Path, default=Path.cwd())
    ap.add_argument("--publish", action="store_true")
    a = ap.parse_args()
    rows = json.loads(a.manifest.read_text(encoding="utf-8")).get("items", [])
    if not isinstance(rows, list) or not rows:
        raise ValueError("manifest needs at least one item")
    if len({item["id"] for item in rows}) != len(rows):
        raise ValueError("duplicate asset IDs")
    checks = [(row, *check(row, a.source_dir)) for row in rows]
    pending = [(row["id"], missing) for row, _, missing in checks if missing]
    print(json.dumps({"items": len(rows), "S": sum(row["tier"] == "S" for row in rows),
                      "A": sum(row["tier"] == "A" for row in rows),
                      "publication_ready": len(rows)-len(pending),
                      "blocked": [{"id": ident, "missing": missing} for ident, missing in pending]}, indent=2))
    if not a.publish:
        print("Dry run only: no public files written.")
        return
    if pending:
        raise SystemExit("Publication blocked. Resolve every rights and attribution gate first.")
    photo_dir = a.repo / "public" / "photos"
    target = a.repo / "src" / "approved-curated-photos.ts"
    if not photo_dir.is_dir() or not target.parent.is_dir():
        raise ValueError("--repo must be an Intervised checkout")
    for row in rows:
        for suffix in (".webp", "-small.webp"):
            out = photo_dir / (row["id"] + suffix)
            if out.exists():
                raise FileExistsError(f"Refusing overwrite: {out}")
    marker = 'export const approvedCuratedPhotos: PortfolioFrame[] = '
    previous = target.read_text(encoding="utf-8")
    if marker not in previous:
        raise ValueError("existing approved registry is not importer-generated")
    existing = json.loads(previous.split(marker, 1)[1].strip().removesuffix(";"))
    if not isinstance(existing, list):
        raise ValueError("approved photo registry must be a list")
    old_ids = {record["id"] for record in existing}
    overlap = old_ids.intersection(row["id"] for row in rows)
    if overlap:
        raise ValueError(f"already approved IDs need an explicit update workflow: {sorted(overlap)}")
    approved = []
    for row, original, _ in checks:
        with Image.open(original) as input_image:
            image = ImageOps.exif_transpose(input_image).convert("RGB")
        width, height = image.size
        for suffix, edge, quality in ((".webp", 1440, 83), ("-small.webp", 700, 79)):
            output = image.copy()
            output.thumbnail((edge, edge), Image.Resampling.LANCZOS)
            output.save(photo_dir / (row["id"] + suffix), "WEBP", quality=quality, method=6)
        approved.append({key: row[key] for key in ("id", "title", "alt", "score", "tier", "project")})
        approved[-1].update(width=width, height=height, hero=bool(row.get("hero", False)))
    header = ('import type { PortfolioFrame } from "./portfolio";\n\n'
              '// Generated only after all publication clearances were verified.\n'
              'export const approvedCuratedPhotos: PortfolioFrame[] = ')
    target.write_text(header + json.dumps(existing + approved, indent=2, ensure_ascii=False) + ';\n', encoding="utf-8")
    print("Generated WebPs and approved photo registry. Review/tests required before merging.")

if __name__ == "__main__":
    main()
