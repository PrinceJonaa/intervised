#!/bin/sh
set -eu
cd "$(dirname "$0")"
cargo build --locked --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir ../public/engine target/wasm32-unknown-unknown/release/studio_light.wasm
