# Horloge pour g-os 2

Widget **Horloge** du bureau et du Dock de g-os 2, développé avec [gef](https://github.com/cgreg21/gef) (`gef new --type g-os-widget`). C'est un projet indépendant : il a sa propre version, sa CI et ses releases. g-os l'embarque à la version indiquée dans son `widgets.lock.json`.

- Heure au format du système, 24 h ou 12 h, et date facultative.
- Sur le bureau : heure et date. Dans le Dock : heure seule, en format Large ou 1x1.

## Développer

```sh
npm install
npm run check   # gef widget-check : valide widget.json
npm test        # build + tests Node
npm run package # dossier importable dist-widget/clock/
```

Pour essayer le widget avec g-os 2 sans release, ajoutez dans le dépôt g-os un fichier `widgets.local.json` :

```json
{"clock": "../g-os-widget-clock/dist-widget/clock"}
```

## Versions

- `version` de `widget.json` et de `package.json` doivent être identiques (vérifié par les tests).
- `requires.g-os` indique les versions de g-os acceptées. g-os refuse le widget en dehors de cet intervalle et l'affiche dans Erreurs.
- Chaque version s'installe dans son propre dossier (`~/.local/share/g-os-2/widgets/clock/<version>/`), donc une mise à jour ne demande ni nouvel identifiant ni redémarrage de session.

## Publier

1. Augmenter la version dans `widget.json` et `package.json`.
2. Pousser un tag `v<version>`. Le workflow `release.yml` construit `clock-<version>.zip` et l'attache à la release GitHub, avec son SHA-256.
3. Dans g-os, mettre à jour `widgets.lock.json` avec la version et le SHA-256.
