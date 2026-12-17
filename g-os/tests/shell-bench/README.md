# Banc d'essai GNOME Shell 51 (sans écran)

Fait tourner un vrai GNOME Shell 51 sans écran avec g-os activé, puis décrit les acteurs de la barre dans
`/tmp/check.json` et prend `/tmp/shot.png`. Pour développer dans un conteneur Linux (root) ; inutile sur un
vrai bureau GNOME.

1. `debootstrap --variant=minbase --components=main,universe tenacious /root/chroot51 http://archive.ubuntu.com/ubuntu`
   (Ubuntu 26.10 a GNOME Shell 51 ; sur un hôte plus ancien : `ln -s gutsy /usr/share/debootstrap/scripts/tenacious`).
2. Monter `proc`, `dev` et `sys` dans le chroot, puis y installer
   `gnome-shell dbus dbus-x11 python3-gi dconf-gsettings-backend dconf-service unzip` sans les recommandés.
3. Copier ce dossier dans `/opt/fake` du chroot, et le paquet de l'extension dans `/tmp/gos.zip`.
4. `APP=/opt/fake/win.js` ouvre une vraie fenêtre GTK 4 (`win.js`) pendant l’essai. `chroot /root/chroot51 /opt/fake/run-gos.sh /tmp/gos.zip 14`. `GOS_CHECK=/tmp/probe.js` ajoute le
   résultat d'un script (corps de fonction recevant `Main, St, find, describe, global`).

`login1.py` remplace systemd-logind, que GNOME Shell exige et qu'un conteneur n'a pas.

Depuis l'hôte : `tests/shell-bench/bench.sh sonde.js nom [paquet.zip]` lance le banc et copie la capture dans
`/tmp/nom.png` ; `tests/shell-bench/menu-probe.sh "Son" nom` ouvre le menu du bouton de la barre qui porte ce
nom accessible et liste ses textes. Comparer deux paquets revient à comparer leurs captures.

Variables utiles : `GSET="cle=valeur autre=valeur"` règle des clés de g-os avant le démarrage,
`SHOT_DELAY=3500` retarde la capture (en ms), `SECS=15` allonge l'essai, `APP=/opt/fake/win.js` ouvre une
fenêtre. Un dossier `~/Downloads` et `~/.config/user-dirs.dirs` dans le chroot donnent du contenu aux piles.
