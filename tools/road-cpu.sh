#!/bin/sh
# Rebuild the two CPU test-drive modules with Zig's clang and wasm-ld.
set -eu
obj="$(mktemp --suffix=.o)"
trap 'rm -f "$obj"' EXIT
if [ -x "scratch/zig/package/zig" ]; then ZIG="scratch/zig/package/zig"; fi
mkdir -p public/roads/cpu/v2
compile_raster() {
  "${ZIG:-zig}" cc -target wasm32-freestanding -O3 -flto -fno-math-errno -ffast-math \
    -fno-stack-protector -fno-builtin -nostdlib -msimd128 -mbulk-memory \
    "$@" -c src/engine/roads/cpu/raster.c -o "$obj"
}
link_raster() {
  "${ZIG:-zig}" wasm-ld --no-entry --export=__heap_base --export-memory --strip-all \
    -z stack-size=131072 -O3 "$obj" "$@"
}
compile_raster
link_raster -o public/roads/cpu/v2/drive.wasm
compile_raster -matomics -DROAD_THREADS
link_raster --shared-memory --import-memory --max-memory=1073741824 \
  --export=__stack_pointer --export=__tls_size --export=__wasm_init_tls \
  -o public/roads/cpu/v2/parallel.wasm
