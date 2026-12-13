#!/usr/bin/env bash
# Rebuild using Zig 0.12 or the clang wasm32 freestanding toolchain.
set -eu
obj="$(mktemp --suffix=.o)"
trap 'rm -f "$obj"' EXIT
if [ -x "scratch/zig/package/zig" ]; then ZIG="scratch/zig/package/zig"; fi
"${ZIG:-zig}" cc -target wasm32-freestanding -O3 -flto -fno-math-errno -ffast-math -fno-stack-protector -fno-builtin -nostdlib -msimd128 -c src/engine/software/raster.c -o "$obj"
"${ZIG:-zig}" wasm-ld --no-entry --export=__heap_base --export-memory --strip-all -z stack-size=131072 -O3 "$obj" -o public/renderer.wasm
