# g-os-widget-weather

Widget **Météo** pour [g-os 2](https://github.com/cgreg21/g-os) : Conditions actuelles et prévisions Open-Meteo pour la ville de la barre.

Ce depot est independant de g-os. g-os le charge depuis `widgets.lock.json` (version publiee) ou
`widgets.local.json` (dossier local pendant le developpement).

## Commandes

```sh
npm ci
npm test          # compile puis verifie le manifeste et le module
npm run package   # prepare dist-widget/weather/, importable depuis le gestionnaire de widgets
npm run release   # zip + sha256 a recopier dans widgets.lock.json de g-os
```

## Publier une version

1. Monter `version` dans `widget.json` et `package.json` (meme valeur).
2. `git tag v<version> && git push --tags` : le workflow Release publie le zip.
3. Dans g-os, mettre a jour `widgets.lock.json` avec la version et le sha256.

Contrat des widgets : `docs/widget-contract.md` dans g-os.
