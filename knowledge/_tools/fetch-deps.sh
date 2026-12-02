#!/usr/bin/env bash
# Fetch the third-party files the examples need into knowledge/.cache (gitignored):
#  - the pinned official opencv.js 4.13.0 (SHA-256 checked)
#  - axe-core 4.14.1 from npm (for the QA accessibility example)
set -euo pipefail
cd "$(dirname "$0")/.."
CACHE=.cache
OCV="$CACHE/vendor/opencv-4.13.0/opencv.js"
SHA=63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0
mkdir -p "$(dirname "$OCV")"
if [ ! -f "$OCV" ]; then
  if [ -f ../docs/validation/harness/site/vendor/opencv-4.13.0/opencv.js ]; then
    cp ../docs/validation/harness/site/vendor/opencv-4.13.0/opencv.js "$OCV"
  else
    curl -fsSL -o "$OCV" https://docs.opencv.org/4.13.0/opencv.js
  fi
fi
echo "$SHA  $OCV" | sha256sum -c -
if [ ! -f "$CACHE/node_modules/axe-core/axe.min.js" ]; then
  npm install --silent --no-audit --no-fund --prefix "$CACHE" axe-core@4.14.1
fi
echo "deps ready in knowledge/$CACHE"
