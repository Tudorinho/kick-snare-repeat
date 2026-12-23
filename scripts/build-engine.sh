#!/bin/sh
# Builds the Rust engine and puts it where the page imports it from.
set -e
cd "$(dirname "$0")/../engine"
cargo build --quiet --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/engine.wasm ../src/audio/engine.wasm
