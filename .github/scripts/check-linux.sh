#!/usr/bin/env bash
set -euo pipefail

# Run only inside an isolated X server. A real desktop's calibration and
# preferences must never participate in an installer test.
[[ -n "${DISPLAY:-}" && -z "${WAYLAND_DISPLAY:-}" ]]
xrandr --query | grep -q '^screen connected'
export XDG_CONFIG_HOME="$(mktemp -d)"
export GDK_BACKEND=x11 GDK_SCALE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1 LC_ALL=C
xrandr --output screen --gamma 1:1:1 --brightness 1
baseline=$(xrandr --verbose | grep -E 'Gamma:|Brightness:')
"$1" &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
window=$(timeout 35 xdotool search --sync --onlyvisible --name '^Emberlight$' | head -1)
# Wait for the webview to finish loading before clicking the filter switch.
sleep 4
toggle() { xdotool mousemove --window "$window" 387 32 click 1; }
toggle
sleep 2
xrandr --verbose | grep -E 'Gamma:|Brightness:'
xrandr --verbose | grep -Eq 'Brightness: 0\.85'
# Open the panel, choose Night, then switch off in the main window.
# The saved brightness proves the main window received the new preset.
xdotool mousemove --window "$window" 289 32 click 1
panel=$(timeout 12 xdotool search --sync --onlyvisible --name '^Emberlight Quick Controls$' | head -1)
sleep 1
xdotool mousemove --window "$panel" 305 126 click 1
sleep 2
xrandr --verbose | grep -Eq 'Brightness: 0\.60?'
xdotool mousemove --window "$panel" 320 320 click 1
sleep 1
toggle
sleep 2
grep -Eq '"brightness": 60' "$XDG_CONFIG_HOME/io.github.alonghi.emberlight/preferences.json"
[[ "$(xrandr --verbose | grep -E 'Gamma:|Brightness:')" == "$baseline" ]]
echo "Filter applied and original display values restored for $1"
