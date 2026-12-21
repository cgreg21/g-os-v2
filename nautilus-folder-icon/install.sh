#!/usr/bin/env sh
# Installs the folder icon extension for the current user, then restarts Nautilus.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
target="${XDG_DATA_HOME:-$HOME/.local/share}/nautilus-python/extensions"
mkdir -p "$target"
cp "$here/folder_icon.py" "$target/folder_icon.py"
echo "Extension installée : $target/folder_icon.py"
nautilus -q 2>/dev/null || true
echo "Nautilus redémarré."
