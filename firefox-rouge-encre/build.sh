#!/usr/bin/env bash
# Construit rouge-encre.xpi à partir de manifest.json (un .xpi est un zip).
set -euo pipefail
cd "$(dirname "$0")"
python3 -c 'import json,sys; json.load(open("manifest.json"))' # valide le JSON
rm -f rouge-encre.xpi
zip -q -X rouge-encre.xpi manifest.json
echo "Créé : $(pwd)/rouge-encre.xpi"
