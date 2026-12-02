#!/usr/bin/env bash
# Worked example 2: post-deploy verification. Run it against a Deploy Preview or production URL:
#   bash 02-verify-deploy.sh https://<site>.netlify.app
# Every check prints PASS/FAIL; exit code is non-zero if any check failed.
set -u
BASE="${1:?usage: verify-deploy.sh <base-url>}"
SHA_EXPECTED=63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0
fails=0
check() { if [ "$2" = ok ]; then echo "PASS $1"; else echo "FAIL $1 — $3"; fails=$((fails+1)); fi; }
hdr() { printf '%s\n' "$1" | tr -d '\r' | grep -i "^$2:" | head -1 | cut -d: -f2- | sed 's/^ *//'; }

H=$(curl -sS -D - -o /dev/null "$BASE/")
status=$(printf '%s\n' "$H" | head -1 | awk '{print $2}')
[ "$status" = 200 ] && check "/ returns 200" ok || check "/ returns 200" no "$status"
csp=$(hdr "$H" content-security-policy)
case "$csp" in *"'unsafe-eval'"*) check "CSP allows 'unsafe-eval' for opencv.js" ok;; *) check "CSP allows 'unsafe-eval' for opencv.js" no "$csp";; esac
[ "$(hdr "$H" x-content-type-options)" = nosniff ] && check "nosniff header" ok || check "nosniff header" no "missing"
case "$(hdr "$H" permissions-policy)" in *"camera=(self)"*) check "camera=(self) policy" ok;; *) check "camera=(self) policy" no "missing";; esac

V="$BASE/vendor/opencv-4.13.0/opencv.js"
H=$(curl -sS -D - -o /dev/null "$V")
ct=$(hdr "$H" content-type)
case "$ct" in *javascript*) check "opencv.js served as JavaScript (not an HTML fallback)" ok;; *) check "opencv.js served as JavaScript (not an HTML fallback)" no "$ct";; esac
cc=$(hdr "$H" cache-control)
case "$cc" in *immutable*max-age=31536000*|*max-age=31536000*immutable*) check "opencv.js cached immutable for 1 year" ok;; *) check "opencv.js cached immutable for 1 year" no "$cc";; esac
sha=$(curl -sS "$V" | sha256sum | cut -d' ' -f1)
[ "$sha" = "$SHA_EXPECTED" ] && check "opencv.js SHA-256 matches the pinned build" ok || check "opencv.js SHA-256 matches the pinned build" no "$sha"
exit $fails
