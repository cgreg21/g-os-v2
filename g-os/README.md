# g-os 2

g-os 2 est une extension GNOME Shell 51 écrite avec [gef](https://github.com/cgreg21/gef) (`gnome-extension-framework` 0.1.0-alpha.6). Elle contient le **système de widgets** ; les widgets eux-mêmes sont des projets indépendants, un dépôt chacun, créés avec `gef new <nom> --type g-os-widget`.

Pendant le développement, l'extension a l'UUID `g-os-2@greg.local` et ses données dans `~/.local/share/g-os-2/`, pour cohabiter avec g-os 1.

## Organisation

```
src/extension.ts                 active et désactive le système de widgets
src/widget-system/
  contract.ts                    contrat des widgets (gef + version et requires.g-os)
  semver.ts                      versions et intervalles
  store.ts                       magasin versionné : <racine>/<id>/<version>/, index.json
  catalog.ts                     widgets fournis + installés, plus haute version compatible
  loader.ts                      import de widget.js par id@version, CSS
  instances.ts                   instances, configuration et état persistants
  widget-api.ts                  l'objet `api` du contrat (version 1)
  desktop-surface.ts             couche bureau de chaque écran, grille
  widget-system.ts               assemble le tout
  file-system.ts, gio-file-system.ts
widgets.lock.json                widgets fournis : dépôt, version, SHA-256
scripts/fetch-widgets.mjs        télécharge et vérifie les widgets fournis
scripts/package.mjs              build/<uuid>/ + runtime gef + widgets, puis zip
docs/widget-contract.md          contrat, versions, installation et chargement
```

Widgets (un dépôt chacun) : `g-os-widget-clock` est le premier. Les autres widgets fournis par g-os 1 (calendrier, média, notes, tâches, calculatrice, minuteur, chronomètre, horloge mondiale, moniteur système, tableau de bord, stockage, météo) suivront le même modèle.

## Développer

```sh
npm install
npm test               # build + tests Node du système de widgets
npm run package        # build + widgets fournis + build/g-os-2@greg.local.shell-extension.zip
gnome-extensions install --force build/g-os-2@greg.local.shell-extension.zip
```

`npm run package` télécharge les widgets de `widgets.lock.json` depuis leurs releases. Tant qu'un widget n'est pas publié, indiquez son dossier local dans `widgets.local.json` (voir [docs/widget-contract.md](docs/widget-contract.md)).

Au premier lancement, g-os place une instance de chaque widget fourni sur l'écran principal.

## État du scaffold

Fait :
- magasin versionné, catalogue, contrôle de compatibilité, chargement par version, instances et état (testés sous Node) ;
- `api` du contrat : éléments St, horloge, connexions, timers, état, configuration, formatage, notifications ;
- surface bureau : instances placées sur la grille de chaque écran ; seules les instances modifiées sont recréées.

À porter depuis g-os 1, dans cet ordre :
1. Gestionnaire de widgets (catalogue, ajout, configuration, import d'un dossier, désinstallation, Erreurs) et page Widgets des préférences.
2. Déplacement sur la grille, verrouillage, « Au premier plan », mode Modifier la disposition.
3. Surface Dock (formats Large et 1x1, panneau de détail) : demande d'abord le Dock dans g-os 2.
4. Moteur Widget Simple.
5. Le reste de l'`api` : `systemStats`, `diskStats`, `solve`, `sharedTimer`, médias, météo, calendrier, `createDockBuiltin`.
6. Les autres widgets, chacun dans son dépôt.

Rien n'a encore été essayé dans une vraie session GNOME Shell 51 : les tests couvrent la logique, pas le rendu St.
