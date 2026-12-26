# Horloge analogique pour g-os 2

Widget **Horloge analogique** du bureau, de la barre et du Dock de g-os 2, développé avec [gef](https://github.com/cgreg21/gef) (`gef new --type g-os-widget`). C'est un projet indépendant : il a sa propre version, sa CI et ses releases. g-os l'embarque à la version indiquée dans son `widgets.lock.json`.

- Douze cadrans : Classique, Concentrique, Pilote, Terrain, Plongée, Chronographe, Épure, Anneaux, Galets, Lune, Points et Rouge Encre, en forme ronde ou carrée.
- Fond du cadran, trotteuse, couleurs des aiguilles et d'accent au choix. Sans changement de couleur, chaque cadran garde les siennes.
- Petits compteurs du cadran au choix : date, batterie, processeur, mémoire, météo ou prochain rendez-vous. Les cadrans en ont jusqu'à quatre ; sans choix, ils gardent les leurs.
- Dans le Dock : le cadran choisi au format d'une icône, ou à côté de l'heure et d'une information au format large.
- Dans la barre : toujours le cadran classique, seul lisible à cette taille.

## Cadrans

Chaque cadran est un dossier avec un fichier `face.json`, lu et dessiné par le moteur de `src/watchface/`. Ceux du widget sont dans `assets/faces/` ; l’utilisateur ajoute les siens dans `~/.local/share/g-os-2/faces/`. **Le format est décrit dans [FACES.md](FACES.md)**, avec un exemple complet dans `examples/regulateur/`.

`npm run face` vérifie les cadrans du widget et redessine leurs images. Un nouveau cadran fourni s’ajoute aussi aux `choices`, `labels` et `pictures` de l’option `face` dans `widget.json` (vérifié par les tests).

## Développer

```sh
npm install
npm run check   # gef widget-check : valide widget.json
npm test        # build + tests Node
npm run package # dossier importable dist-widget/analog-clock/
```

Pour essayer le widget avec g-os 2 sans release, ajoutez dans le dépôt g-os un fichier `widgets.local.json` :

```json
{"analog-clock": "../g-os-widget-analog-clock/dist-widget/analog-clock"}
```

## Versions

- `version` de `widget.json` et de `package.json` doivent être identiques (vérifié par les tests).
- `requires.g-os` indique les versions de g-os acceptées. g-os refuse le widget en dehors de cet intervalle et l'affiche dans Erreurs.
- Chaque version s'installe dans son propre dossier (`~/.local/share/g-os-2/widgets/analog-clock/<version>/`), donc une mise à jour ne demande ni nouvel identifiant ni redémarrage de session.

## Publier

1. Augmenter la version dans `widget.json` et `package.json`.
2. Pousser un tag `v<version>`. Le workflow `release.yml` construit `analog-clock-<version>.zip` et l'attache à la release GitHub, avec son SHA-256.
3. Dans g-os, mettre à jour `widgets.lock.json` avec la version et le SHA-256.
