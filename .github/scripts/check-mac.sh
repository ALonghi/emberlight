#!/usr/bin/env bash
set -euo pipefail

# Check what people download. A valid staging bundle can still lose its seal
# when files are copied into the disk image or installed from it.
[[ $# == 1 && -f "$1" ]]
work=$(mktemp -d)
mount="$work/volume"
app="$work/Emberlight.app"
hdiutil verify "$1"
hdiutil attach "$1" -readonly -nobrowse -mountpoint "$mount"
trap 'hdiutil detach "$mount" >/dev/null' EXIT
codesign --verify --deep --strict --verbose=2 "$mount/Emberlight.app"
ditto "$mount/Emberlight.app" "$app"
codesign --verify --deep --strict --verbose=2 "$app"
codesign --display --verbose=2 "$app"
test -s "$app/Contents/_CodeSignature/CodeResources"

# Launch the actual installed executable on this disposable runner. This
# checks startup and architecture compatibility, not Gatekeeper notarization.
binary="$app/Contents/MacOS/emberlight"
file "$binary"
"$binary" &
pid=$!
sleep 5
kill -0 "$pid"
kill "$pid"
wait "$pid" || true
echo "Emberlight stayed running through startup."
