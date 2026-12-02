#!/usr/bin/env bash
# Re-runs the browser validation of the code in docs/01 and docs/02.
# Needs: bash, curl, python3, node with the `playwright` package and a Chromium it can launch.
set -euo pipefail
H="$(cd "$(dirname "$0")" && pwd)"; DOCS="$(cd "$H/../.." && pwd)"; OUT="${OUT:-$H/../results}"
mkdir -p "$H/site/vendor/opencv-4.13.0" "$H/site/js" "$H/site/images" "$OUT"
# 1. Official OpenCV.js 4.13.0 (not committed: 11 MB)
[ -s "$H/site/vendor/opencv-4.13.0/opencv.js" ] || curl -fsSL -o "$H/site/vendor/opencv-4.13.0/opencv.js" https://docs.opencv.org/4.13.0/opencv.js
echo "63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0  $H/site/vendor/opencv-4.13.0/opencv.js" | sha256sum -c -
# 2. Public sample photos from the OpenCV repository (not committed)
for f in baboon messi5 home building fruits; do
  [ -s "$H/site/images/$f.jpg" ] || curl -fsSL -o "$H/site/images/$f.jpg" "https://raw.githubusercontent.com/opencv/opencv/4.13.0/samples/data/$f.jpg"
done
# 3. Extract line-art.js, cv-worker.js and engine.js verbatim from the docs
python3 -I "$H/tools/extract.py" "$DOCS" "$H/site"
# 4. Serve and run in headless Chromium
python3 -I -m http.server 8765 --bind 127.0.0.1 --directory "$H/site" >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV' EXIT; sleep 1
node "$H/tools/run.js" http://127.0.0.1:8765 "$OUT" > "$OUT/run.log"
node "$H/tools/await.js" http://127.0.0.1:8765 | tee -a "$OUT/run.log"
echo "Report: $OUT/report.json"
