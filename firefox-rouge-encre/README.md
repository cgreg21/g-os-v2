# Rouge encre — thème Firefox

Thème Firefox « papier crème et encre rouge ». Une seule feuille de couleurs : `manifest.json`.

## Installer

Option 1 — depuis le dossier (développement) :
1. Ouvrir `about:debugging#/runtime/this-firefox`.
2. « Charger un module complémentaire temporaire… » → choisir `manifest.json`.
   (Temporaire : à refaire au redémarrage de Firefox.)

Option 2 — fichier `.xpi` :
1. Lancer `./build.sh` dans ce dossier (crée `rouge-encre.xpi`).
2. Dans Firefox, glisser le `.xpi` dans la fenêtre, ou `about:addons` → engrenage → « Installer depuis un fichier ».

Note : Firefox release/ESR refuse les modules non signés. Pour un `.xpi` permanent sans signature, utiliser Firefox Developer Edition ou Nightly et mettre `xpinstall.signatures.required` à `false` dans `about:config`.

## Palette

| Rôle | Couleur |
|---|---|
| Cadre (encre rouge foncé) | `#7a1c1c` |
| Accent (encre rouge) | `#a4161a` |
| Fond / onglet actif (papier) | `#fbf6ee` |
| Barre d'outils (papier vieilli) | `#f3ebdf` |
| Texte (encre noire chaude) | `#2b1d1a` |
