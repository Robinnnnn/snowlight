#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p .tmp public/ice
${CXX:-c++} -std=c++17 -O3 -Wall -Wextra -pedantic tools/crystal.cpp $(pkg-config --cflags --libs libpng) -o .tmp/crystal
.tmp/crystal
for crystal in stellar sector fern lace dendrite; do
    cwebp -quiet -lossless -exact ".tmp/$crystal.png" -o ".tmp/$crystal.webp"
    mv ".tmp/$crystal.webp" "public/ice/$crystal.webp"
done
cp .tmp/age2.png .tmp/age6.png public/ice/
${CXX:-c++} -std=c++17 -O3 -Wall -Wextra -pedantic tools/stamps.cpp $(pkg-config --cflags --libs libpng) -o .tmp/stamps
.tmp/stamps
${CXX:-c++} -std=c++17 -O3 -Wall -Wextra -pedantic tools/variety.cpp $(pkg-config --cflags --libs libpng libwebp) -o .tmp/variety-bake
.tmp/variety-bake
