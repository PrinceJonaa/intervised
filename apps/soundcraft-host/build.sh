#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --fail --location --retry 2 --proto '=https' -o "$tmp/web.zip" https://github.com/storytold/soundcraft/releases/download/v0.21.0/soundcraft-web-0.21.0.zip
echo "ab702786b24d2fcfde729825b606500f7ff602bd5c41552599e052a82eadd4e7  $tmp/web.zip" | sha256sum -c -
python3 - "$tmp/web.zip" <<'PY'
import pathlib, zipfile, sys, shutil
with zipfile.ZipFile(sys.argv[1]) as z:
    for n in z.namelist():
        p=pathlib.PurePosixPath(n)
        if p.is_absolute() or '..' in p.parts: raise ValueError(n)
    z.extractall('stage')
roots=list(pathlib.Path('stage').rglob('index.html'))
if len(roots)!=1: raise ValueError('Expected one application entry')
shutil.copytree(roots[0].parent,'dist',dirs_exist_ok=True)
if not list(pathlib.Path('dist').rglob('*.wasm')): raise ValueError('Missing WASM')
PY
for file in LICENSE-APACHE LICENSE-MIT NOTICE ATTRIBUTION.md; do
  curl --fail --location --retry 2 --proto '=https' -o "dist/$file" "https://raw.githubusercontent.com/storytold/soundcraft/v0.21.0/$file"
done

cat > dist/_headers <<'HEADERS'
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
HEADERS
python3 - <<'PY'
from pathlib import Path
for p in Path('dist').rglob('*'):
    if p.is_file() and p.stat().st_size > 25*1024*1024:
        raise ValueError(f'Cloudflare Pages asset exceeds 25 MiB: {p}')
PY
