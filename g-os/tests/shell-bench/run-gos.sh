#!/bin/bash
# Usage: run-gos.sh ZIP SECONDS — installs the extension zip and runs a headless GNOME Shell 51 with it enabled.
set -e
UUID=g-os-2@greg.local
EXT=/root/.local/share/gnome-shell/extensions
rm -rf "$EXT/$UUID"; mkdir -p "$EXT/$UUID"; unzip -q -o "$1" -d "$EXT/$UUID"
[ -d /opt/fake/check ] && { rm -rf "$EXT/g-os-check@test"; cp -r /opt/fake/check "$EXT/g-os-check@test"; }
glib-compile-schemas "$EXT/$UUID/schemas" 2>/dev/null || true
mkdir -p /run/dbus /tmp/rt; chmod 700 /tmp/rt
pgrep -f "dbus-daemon --system" >/dev/null || { rm -f /run/dbus/system_bus_socket /run/dbus/pid; dbus-daemon --system --fork 2>/dev/null; }
pgrep -f login1.py >/dev/null || (python3 /opt/fake/login1.py >/tmp/login1.log 2>&1 &)
sleep 1
export XDG_RUNTIME_DIR=/tmp/rt HOME=/root XDG_SESSION_TYPE=wayland
rm -f /tmp/check.json /tmp/rt/gnome-shell-disable-extensions
set +e
SHOT_DELAY=${SHOT_DELAY:-1000} GSET="${GSET:-}" APP=${APP:-} GOS_CHECK=${GOS_CHECK:-} timeout "${2:-25}" dbus-run-session -- bash -c "
  gsettings set org.gnome.shell disable-extension-version-validation true
  gsettings set org.gnome.shell enabled-extensions \"['$UUID', 'g-os-check@test']\"
  gsettings set org.gnome.shell welcome-dialog-last-shown-version '999'
  for kv in $GSET; do gsettings --schemadir $EXT/$UUID/schemas set org.gnome.shell.extensions.g-os-2 \${kv%%=*} \"\${kv#*=}\"; done
  if [ -n \"$APP\" ]; then (sleep 3; WAYLAND_DISPLAY=wayland-0 GDK_BACKEND=wayland gjs -m \"$APP\" > /tmp/app.log 2>&1) & fi
  exec gnome-shell --headless --virtual-monitor 1280x800 --no-x11" > /tmp/shell.log 2>&1
echo "exit $?"
