#!/usr/bin/env bash
# Saves a frozen copy of the EmulatorJS files the PSP play page needs into public/emulatorjs/, so the hub never runs
# emulator code straight from someone else's server. Run it only to update on purpose, then test a game and commit.
#   scripts/update-emulatorjs.sh            (nightly: the 4.2.3 release draws PSP game text as blocks)
#   scripts/update-emulatorjs.sh 4.3.0      (a release, once one after 4.2.3 ships)
set -euo pipefail
VERSION="${1:-nightly}"
SRC="https://cdn.emulatorjs.org/$VERSION/data"
DEST="$(cd "$(dirname "$0")/.." && pwd)/public/emulatorjs"
FILES=(
  loader.js emulator.min.js emulator.min.css version.json
  cores/reports/ppsspp.json cores/ppsspp-thread-wasm.data cores/ppsspp-assets.zip
  compression/extract7z.js compression/extractzip.js compression/libunrar.js compression/libunrar.wasm
)

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
for f in "${FILES[@]}"; do
  mkdir -p "$TMP/$(dirname "$f")"
  curl -fsSL --retry 3 -o "$TMP/$f" "$SRC/$f"
done
# Turn off EmulatorJS's fallback that fetches and runs a core from its CDN when a local one fails to load.
grep -q 'cdnFallback:!0' "$TMP/emulator.min.js" || { echo "cdnFallback switch not found in emulator.min.js: check it by hand" >&2; exit 1; }
sed -i 's/cdnFallback:!0/cdnFallback:!1/g' "$TMP/emulator.min.js"
curl -fsSL -o "$TMP/LICENSE" https://raw.githubusercontent.com/EmulatorJS/EmulatorJS/main/LICENSE
{
  echo "EmulatorJS ($VERSION), saved $(date -u +%Y-%m-%d) from $SRC by scripts/update-emulatorjs.sh."
  echo "EmulatorJS is GPL-3.0 (see LICENSE here): https://github.com/EmulatorJS/EmulatorJS"
  echo "Changed: emulator.min.js has cdnFallback:!0 set to !1, so a core is never fetched from the CDN."
  echo
  echo "sha256:"
  (cd "$TMP" && sha256sum "${FILES[@]}")
} > "$TMP/SOURCE.txt"

# Swap in the new copy only once every file downloaded.
rm -rf "$DEST"
mkdir -p "$(dirname "$DEST")"
mv "$TMP" "$DEST"
trap - EXIT
chmod 755 "$DEST"
echo "Saved to $DEST ($(du -sh "$DEST" | cut -f1)). Test a game, then commit."
