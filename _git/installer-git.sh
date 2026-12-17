#!/bin/sh
# Installe ou met a jour g-os et ses 13 depots de widgets depuis les bundles git de ce dossier.
# A lancer depuis le dossier g-os-v2 :  sh _git/installer-git.sh
set -e
cd "$(dirname "$0")/.."
for entry in g-os:scaffold g-os-widget-calculator:main g-os-widget-calendar:main g-os-widget-clock:scaffold g-os-widget-media:main g-os-widget-notes:main g-os-widget-stopwatch:main g-os-widget-storage:main g-os-widget-system-dashboard:main g-os-widget-system-monitor:main g-os-widget-tasks:main g-os-widget-timer:main g-os-widget-weather:main g-os-widget-world-clock:main; do
  repo=${entry%%:*}; branch=${entry#*:}
  mkdir -p "$repo"
  if [ -d "$repo/.git" ]; then
    git -C "$repo" fetch -q "../_git/$repo.bundle" "$branch"
    git -C "$repo" merge -q --ff-only FETCH_HEAD
  else
    git -C "$repo" init -q -b "$branch"
    git -C "$repo" fetch -q "../_git/$repo.bundle" "$branch"
    git -C "$repo" reset -q --hard FETCH_HEAD
  fi
  if [ -f "_git/$repo.supprimes.txt" ]; then
    (cd "$repo" && while read -r path; do [ -n "$path" ] && rm -f "$path"; done < "../_git/$repo.supprimes.txt")
  fi
  if [ -f "_git/$repo.widgets.local.json" ] && [ ! -f "$repo/widgets.local.json" ]; then cp "_git/$repo.widgets.local.json" "$repo/widgets.local.json"; fi
  echo "$repo : $(git -C "$repo" log --oneline -1)"
done
echo "Ensuite : npm ci && npm run package dans chaque g-os-widget-*, puis dans g-os"
