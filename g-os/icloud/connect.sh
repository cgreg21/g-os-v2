#!/bin/bash
# Connects g-os to the reminders of iCloud: installs the bridge apart from the system the first time, then signs in.
here=$(dirname "$(readlink -f "$0")")
folder="${XDG_DATA_HOME:-$HOME/.local/share}/g-os/icloud"
python="$folder/venv/bin/python"

end() {
  echo
  read -rp 'Entrée pour fermer. ' _
  exit "$1"
}

echo 'Rappels iCloud dans g-os'
echo
for program in python3 git; do
  command -v "$program" >/dev/null || { echo "Il manque $program."; end 1; }
done
(umask 077 && mkdir -p "$folder")
if ! cmp -s "$here/requirements.txt" "$folder/installed.txt" || ! "$python" -I -c 'import pyicloud' 2>/dev/null; then
  echo 'Installation de pyicloud, environ 60 Mo, dans votre dossier personnel…'
  if ! python3 -m venv --clear "$folder/venv" || ! "$python" -m pip install -q --disable-pip-version-check -r "$here/requirements.txt"; then
    echo 'L’installation a échoué.'
    end 1
  fi
  cp "$here/requirements.txt" "$folder/installed.txt"
  echo
fi
"$python" -I -B "$here/icloud.py" connect "$folder"
end $?
