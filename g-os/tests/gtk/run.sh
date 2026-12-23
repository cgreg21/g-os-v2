#!/bin/bash
# Runs every GTK smoke test at the same time, each on its own virtual screen, then prints what failed.
# Needs the stage of tests/gtk/stage-prefs.mjs. The settings are in memory: the ones of the user are never read.
cd "$(dirname "$0")/../.." || exit 1
export GSETTINGS_BACKEND=memory GTK_A11Y=none GDK_BACKEND=x11 GSK_RENDERER=cairo
logs=$(mktemp -d)
for test in tests/gtk/*-smoke.js; do
  (timeout 60 xvfb-run -a -s '-screen 0 1920x1200x24' gjs -m "$test" >"$logs/$(basename "$test")" 2>&1; echo "exit $?" >>"$logs/$(basename "$test")") &
  # xvfb-run looks for a free display: two at once could pick the same.
  sleep 0.3
done
wait
failed=0
for log in "$logs"/*; do
  echo "$(basename "$log"): $(grep -c '^ok' "$log") ok, $(tail -n 1 "$log")"
  if [ "$(tail -n 1 "$log")" != 'exit 0' ]; then
    failed=1
    grep -E '^ÉCHEC|JS ERROR|threw|Error|\.js:[0-9]' "$log"
  fi
done
rm -r "$logs"
exit $failed
