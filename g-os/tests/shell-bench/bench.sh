#!/bin/bash
# bench.sh PROBE.js OUT-PREFIX [zip] — runs the GNOME Shell 51 bench, prints the check result, saves the shot.
for m in proc sys dev; do mountpoint -q /root/chroot51/$m || case $m in proc) mount -t proc proc /root/chroot51/proc;; sys) mount -t sysfs sys /root/chroot51/sys;; dev) mount --bind /dev /root/chroot51/dev;; esac; done
cp "$1" /root/chroot51/tmp/probe.js
cp "${3:-/root/work/g-os/build/g-os-2@greg.local.shell-extension.zip}" /root/chroot51/tmp/run.zip
cd /root/chroot51 && SHOT_DELAY=${SHOT_DELAY:-1000} GSET="${GSET:-}" APP=${APP:-} GOS_CHECK=/tmp/probe.js chroot . /opt/fake/run-gos.sh /tmp/run.zip ${SECS:-12} >/dev/null
grep -E "JS ERROR|CRITICAL|JS WARNING" tmp/shell.log | grep -iv "login\|evolution\|accessib\|Xwayland\|GetUser\|fd limit\|connection is closed\|AppMenu registrar" | head -15
python3 -c "import json;d=json.load(open('tmp/check.json'));print('state',d['state'],d['error'],d.get('checkError'));print(json.dumps(d.get('script'))[:${LEN:-3000}])"
cp tmp/shot.png "/tmp/$2.png"
