# Contrat des widgets g-os 2

g-os 2 reprend le contrat des widgets JavaScript de g-os 1 (`WIDGETS.md`, `apiVersion: 1`) : `widget.json`, `widget.js` qui exporte `create(context)` et retourne `{actor, dragHandle?, update?, destroy?}`, le même `context` et la même `api`. Un widget créé avec `gef new <nom> --type g-os-widget` le respecte déjà.

## Ce qui change dans `widget.json`

Deux champs deviennent obligatoires :

```json
{
  "apiVersion": 1,
  "id": "clock",
  "version": "1.0.0",
  "requires": {"g-os": ">=2.0.0-alpha.0 <3.0.0"},
  "...": "le reste est identique à g-os 1"
}
```

| Champ | Règle |
| --- | --- |
| `version` | Version semver stricte du paquet (`1.2.0`, `1.3.0-beta.1`). Une version installée n'est jamais remplacée : chaque publication a une nouvelle version. |
| `requires.g-os` | Intervalle de versions de g-os accepté : comparateurs (`>=2.0.0 <3.0.0`), `^2.1.0`, `~2.1.0`, alternatives avec `\|\|`. Comme pour npm, une préversion de g-os ne satisfait qu'un intervalle qui nomme une préversion de la même version. |

Les règles de g-os 1 sont vérifiées par `validateGosWidgetManifest` de gef, la même fonction que `gef widget-check`. g-os 2 ajoute seulement les deux champs ci-dessus (`src/widget-system/contract.ts`).

## Fenêtre de configuration

Chaque champ de `configuration` peut dire où et comment la fenêtre de configuration le montre. Tout est facultatif :

| Champ | Rôle |
| --- | --- |
| `subtitle` | Précision sous le titre (à côté du titre pour un champ de texte). |
| `labels` | Textes affichés à la place des valeurs de `choices`, dans le même ordre. |
| `pictures` | Pour un `select` : l'image de chaque valeur de `choices`, dans le même ordre (chemins dans le paquet). La fenêtre montre alors les images au lieu d'une liste. |
| `collection` | Pour un `select` avec `pictures` : le dossier où l’utilisateur ajoute ses propres choix (voir « Choix ajoutés par l’utilisateur »). |
| `section` | Onglet : `content` (Contenu) ou `appearance` (Apparence). Par défaut, les couleurs et les polices sont dans Apparence, le reste dans Contenu. |
| `group` | Titre du groupe qui réunit les champs. |
| `block` | Titre d'un bloc replié, pour une longue série de champs. |
| `when` | `{"autre-champ": valeur}` : le champ ne sert que si l'autre a cette valeur, ou l'une de celles d'une liste (`{"face": ["pilot", "diver"]}`), et reste caché sinon. Avec un interrupteur du même onglet (`{"show-date": true}`), le champ devient une option repliée sous cet interrupteur. Avec plusieurs champs, toutes les valeurs sont attendues. |
| `editor` | Pour un `text` : `launchers` montre, à la place du champ, une liste d'applications, de dossiers, de sites et de commandes. Sa valeur se lit avec `api.watchLaunchItems` (voir « Raccourcis »). |

Sur le bureau, l'option commune « Couleurs des textes et des icônes » (`adaptive-colors`) laisse g-os remplacer le blanc, le noir et les gris du widget selon le fond d'écran. Une couleur vive est gardée, éclaircie ou foncée si elle devient illisible. Un champ `color` qui n'a de sens qu'avec l'option par défaut le dit par `"when": {"adaptive-colors": "Choisies"}` : le widget reçoit alors du blanc. Un dessin suit l'option s'il lit sa couleur dans le style de sa zone (`area.get_theme_node().get_foreground_color()`).

La valeur enregistrée d'un champ caché est conservée. Une version de g-os qui ne connaît pas ces champs les ignore.

## Choix ajoutés par l’utilisateur

Une option peut recevoir des choix en plus de ceux du paquet, par exemple les cadrans de l’horloge analogique :

```json
{"key": "face", "type": "select", "choices": ["classic"], "pictures": ["assets/faces/classic/preview.png"],
 "collection": {"folder": "faces", "file": "face.json", "options": {"info-top": "slots.top"}}}
```

- Chaque choix est un dossier de `~/.local/share/g-os-2/<folder>/`. Il contient le fichier `file`, un JSON avec un `name`, et si possible une image `preview.png`. Ce sont des données : g-os les trouve et les montre, le widget les lit.
- `options` dit à quelles options du widget ces choix donnent un effet. Ici, `info-top`, qui attend certaines valeurs de `face` avec `when`, est aussi montrée pour un choix dont le JSON a une propriété `slots.top`.
- La valeur de l’option est `user:<dossier>`, qui ne peut pas se confondre avec un choix du paquet.
- `api.addedChoices?.(clé)` donne au widget la liste `{value, folder, picture}` : la valeur, l’adresse du dossier, et le chemin où le widget peut dessiner l’image d’un choix qui n’en a pas. `api.watchAddedChoices?.(clé, fonction)` donne la même liste tout de suite, puis à chaque changement.
- g-os suit ces dossiers. Quand un fichier change, seuls les widgets qui montrent ce choix sont refaits.
- Un choix supprimé laisse sa place au premier du paquet ; s’il revient, le widget le retrouve.

## Détails dans la barre supérieure

Un clic sur un widget de la barre ouvre un menu. Par défaut, il montre la vue du widget sur le bureau (`target: "desktop"`, avec `panel: true` dans le contexte, comme dans le Dock). Le champ facultatif `details` demande à la place des détails fournis par g-os :

| Valeur | Contenu |
| --- | --- |
| `system` | Processeur, mémoire, disque, versions, durée d'allumage et applications qui consomment le plus. |
| `batteries` | Chaque batterie de l'ordinateur et des accessoires. |
| `network` | Connexions, adresses, débits et volumes échangés. |
| `disks` | Place libre sur le disque du système, les disques branchés et les partages. |
| `calendar` | Le calendrier du mois. |

`api.createMediaProgress()` donne la barre de lecture du morceau en cours (un acteur à placer dans la vue, ou `null`) : elle interroge le lecteur chaque seconde et se cache s'il ne dit pas sa position.

`api.mediaPosition()` donne la position en secondes (ou `null`), pour un widget qui la dessine lui-même.

Un bouton du widget garde son action : seul un clic à côté ouvre le menu. Une valeur inconnue est ignorée.

## Dans le Dock

Le format large mesure 2,5 icônes ; le champ facultatif `dockLength` (de 2 à 5) donne une autre longueur. Un widget ajouté au Dock prend ce format, ou le format carré si le manifeste contient `"dockFormat": "square"`. Sur un Dock vertical, il est tourné d'un quart de tour, alors que le format carré reste droit. Le nom accessible de l'acteur (`accessible_name`), s'il est donné, sert d'infobulle à la place du nom du widget.

Sur le bureau, l'utilisateur peut retirer la bordure du cadre. Un widget dont le cadre n'en a pas l'indique avec le champ facultatif `"border": false` : l'interrupteur n'apparaît pas dans ses réglages.

Un widget qui dessine son propre fond avec certaines options le dit par le champ facultatif `themeCard` : `{"face": "classic"}` signifie que le fond « Thème » ne dessine un cadre (avec sa bordure et son ombre) que si l'option `face` vaut `classic`. Un fond « Personnalisé » est toujours dessiné.

## Vue compacte (barre et Dock)

Un widget peut laisser g-os dessiner ses petits formats : il décrit ce qu'il montre, et tous les widgets ont alors le même aspect. Les types sont dans `g-os/types/compact-view.d.ts`, à importer avec `import type` seulement.

- `api.compactFormat` vaut `line` dans la barre, `large` ou `square` dans le Dock, et `null` sur le bureau, où le widget se dessine lui-même.
- `api.compact(vue)`, appelée dès `create` puis à chaque changement, donne les images (`pictures` : icône, anneau, pochette, page, ou `draw`, un dessin du widget), le titre, le détail, les boutons (`controls`) et la ligne de progression. Dans le Dock, les boutons prennent la place des textes sous le pointeur, ou restent toujours visibles si la vue n'a pas de texte. Un bouton avec `gicon` montre une icône en couleurs, à la taille des images ; la barre et le format carré ne montrent que celui qui est `primary`.
- Avec l'animation « Magnification », les widgets du Dock grandissent comme les icônes. g-os redessine alors la vue compacte 2, 3 ou 4 fois plus grande, puis la réduit : rien n'est étiré. Un `draw` reçoit toujours la taille du repos, dans un contexte Cairo déjà mis à l'échelle. Un widget qui se dessine lui-même dans le Dock est agrandi tel quel ; seules ses icônes sont chargées en plus grand.

Les icônes sont symboliques. `colored` demande l'icône en couleurs du thème, avec repli sur la version symbolique.

## Texte en verre dépoli

`api.blurText?.(étiquette, rayon, fonction)` floute ce qui est derrière les lettres d'une `St.Label` du bureau, et seulement là. À appeler une fois par étiquette ; le flou part avec le widget. Le rayon va de 1 à 60 pixels. La couleur du texte est peinte par-dessus : il faut la rendre transparente pour voir le flou.

`fonction(visible)` dit si le flou est montré, tout de suite puis à chaque changement. g-os le met de côté pour économiser l'énergie : le texte doit alors reprendre sa couleur entière pour rester lisible. Hors du bureau, la fonction n'est jamais appelée. Absent des premières versions de g-os, d'où le `?.`.

L'utilisateur peut aussi le demander pour les grands textes d'un widget du bureau, par l'option commune « Grands textes en verre dépoli » (`text-glass`) : le widget n'a rien à faire. L'effet commence à 16 pixels et il est entier à 32 : plus petites, les lettres sont trop fines pour montrer un flou. Un texte posé sur un fond opaque et un champ de saisie restent tels quels. Un widget sans texte, ou qui a ses propres réglages, retire l'option par le champ facultatif `"textGlass": false`.

## Raccourcis et prochain rendez-vous

- `api.watchLaunchItems(valeur, fonction)` lit un champ dont `editor` vaut `launchers`. La fonction reçoit les éléments à ouvrir (nom, icône en couleurs, `run()`), tout de suite puis quand une application est installée ou retirée. Une application absente est omise. `run()` ferme aussi le menu où le widget est affiché. Une commande qui échoue est signalée par une notification. Types : `g-os/types/launch-items.d.ts`.
- `api.watchNextEvent(fonction)` donne le prochain rendez-vous des agendas de GNOME dans les 24 heures (`{title, start, end}`), ou `null`, chaque minute et à chaque changement. Les évènements d'une journée entière sont ignorés.

## Widget sans données

`api.setEmpty(true)` retire le widget de la barre, du Dock ou du bureau tant qu'il n'a rien à montrer (aucun lecteur, aucun accessoire, pas de mesure) ; `api.setEmpty(false)` le ramène. En mode « Modifier la disposition », son icône (`icon` dans `widget.json`) prend sa place pour qu'il puisse être déplacé. Un widget que l'on remplit soi-même (notes, tâches) ne doit pas l'appeler.

## Widget qui a du nouveau

`api.setCalling?.(true)` demande à être vu tant qu'il se passe quelque chose (musique en lecture, minuteur en marche, batterie faible) ; `api.setCalling?.(false)` y met fin. La pile du widget le montre alors, sauf si l'utilisateur en choisit un autre. Ne pas l'appeler pour un état permanent. Absent des premières versions de g-os, d'où le `?.`.

## Compatibilité

- g-os refuse un widget dont `apiVersion` n'est pas pris en charge ou dont `requires.g-os` exclut la version installée. Le widget apparaît dans Erreurs et ses instances sont conservées.
- Le contrat `apiVersion: 1` ne reçoit que des ajouts (nouveaux champs du contexte, nouvelles fonctions de l'`api`). Un changement cassant crée `apiVersion: 2`, et g-os garde la version 1 en parallèle pendant toute la série 2.x.
- g-os suit semver : un widget qui déclare `>=2.0.0 <3.0.0` fonctionne avec toute la série 2.

## Installation et chargement

```
<extension>/widgets/              widgets fournis, construits depuis widgets.lock.json (lecture seule)
~/.local/share/g-os-2/widgets/    widgets installés par l'utilisateur
  index.json                      version active de chaque widget
  clock/1.0.0/                    un dossier par version
  clock/1.1.0/
~/.local/share/g-os-2/instances.json   instances, configuration et état
```

- Pour chaque identifiant, g-os utilise la plus haute version compatible, qu'elle soit fournie ou installée. Désinstaller la version de l'utilisateur fait revenir la version fournie.
- GJS garde un module importé pour toute la session. Comme chaque version a son propre dossier, son `widget.js` a une nouvelle URI : une mise à jour charge le nouveau module sans changer d'identifiant ni relancer la session. L'ancien module reste en mémoire jusqu'à la fin de la session.
- g-os garde la version précédente pour un retour arrière (`WidgetStore.activate`) et supprime les plus anciennes.
- Le CSS du widget est chargé une seule fois par identifiant : celui de la version utilisée.
- Chaque widget embarque son runtime gef (environ 60 fichiers). Deux widgets peuvent donc utiliser des versions de gef différentes.

## Widgets fournis

`widgets.lock.json` fige la version et le SHA-256 de chaque widget fourni :

```json
{"version": 1, "widgets": {"clock": {"repository": "cgreg21/g-os-widget-clock", "version": "1.0.0", "sha256": "…"}}}
```

`npm run widgets:fetch` télécharge `https://github.com/<repository>/releases/download/v<version>/<id>-<version>.zip`, vérifie le SHA-256 et installe le paquet dans `build/bundled-widgets/`. En développement, `widgets.local.json` (non versionné) remplace une release par un dossier local :

```json
{"clock": "../g-os-widget-clock/dist-widget/clock"}
```
