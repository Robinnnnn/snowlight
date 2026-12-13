#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p .tmp public/ice
${CXX:-c++} -std=c++17 -O3 -Wall -Wextra -pedantic tools/crystal.cpp $(pkg-config --cflags --libs libpng) -o .tmp/crystal
.tmp/crystal
for crystal in stellar sector fern; do
    cwebp -quiet -lossless -exact ".tmp/$crystal.png" -o "public/ice/$crystal.webp"
done
