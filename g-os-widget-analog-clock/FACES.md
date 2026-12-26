# Créer un cadran

Un cadran de l’horloge analogique est un dossier. Il n’y a rien à programmer ni à compiler : le widget lit `face.json` et le dessine. Les douze cadrans fournis (`assets/faces/`) sont écrits de la même façon, et chacun peut servir de point de départ.

```
~/.local/share/g-os-2/faces/
  mon-cadran/
    face.json      le cadran
    preview.png    son image dans les réglages (facultatif : l’horloge la dessine)
    fond.png …     ses images, s’il en a
```

1. Copiez un dossier dans `~/.local/share/g-os-2/faces/`. Le bouton « Ajouter : ouvrir le dossier », sous les cadrans dans les réglages du widget, y mène.
2. Ouvrez les réglages d’une horloge et choisissez le cadran.
3. Modifiez `face.json` : l’horloge est redessinée à chaque enregistrement. Si quelque chose est faux, elle dit quoi, et où.

Le nom du dossier n’a que des lettres sans accent, des chiffres, `-` et `_`. Les liens symboliques sont ignorés.

## Un premier cadran

```json
{
  "format": 1,
  "name": "Premier cadran",
  "palette": { "dial": "#1b2430", "ink": "#f2efe6", "accent": "#ff8a3d" },
  "slots": { "bottom": { "at": [0, 0.42], "radius": 0.22, "info": "battery" } },
  "layers": [
    { "type": "mark", "repeat": 12, "angle": "i * 30", "inset": 0.06, "length": 0.12, "width": "max(0.03, px)" },
    { "type": "text", "if": "detailed", "text": "{weekday.short} {day}", "at": [0, -0.4], "size": 0.13, "color": "soft" },
    { "type": "hand", "show": "hour", "length": 0.5, "width": 0.07 },
    { "type": "hand", "show": "minute", "length": 0.8, "width": 0.045 },
    { "type": "hand", "show": "second", "length": 0.85, "tail": 0.2, "width": "max(0.02, px)", "color": "accent" },
    { "type": "disc", "radius": 0.05 }
  ]
}
```

## Les mesures

- Le centre est `[0, 0]` et le bord est à `1`. `x` va vers la droite, `y` vers le bas. Le cadran garde ainsi ses proportions à toutes les tailles.
- Les angles sont en degrés, dans le sens des aiguilles, à partir de midi.
- `inset` est une distance depuis le bord vers le centre. Un cadran carré suit alors ses côtés et ses coins sans rien changer.
- `px` vaut un pixel. `max(0.02, px)` donne un trait qui reste visible sur une petite horloge.

## Le fichier

| Propriété | Rôle |
| --- | --- |
| `format` | `1`. Obligatoire. |
| `name` | Le nom dans les réglages. Obligatoire. |
| `palette` | `ink` (chiffres et aiguilles) et `accent` (trotteuse), obligatoires, et `dial` (fond). Sans `dial`, le fond est un voile léger de `ink`. L’utilisateur peut remplacer `ink` et `accent`. |
| `colors` | D’autres couleurs, à nommer : `{"laiton": "#b98a3c"}`. Elles ne changent jamais. |
| `background` | Une image PNG qui couvre le fond et prend la forme du cadran. L’option « Fond du cadran » la retire. |
| `slots` | Les places des petits cadrans que l’utilisateur remplit : `top`, `left`, `right`, `bottom`. Chacune a `at`, `radius`, et si l’on veut `info`, ce qu’elle montre par défaut : `date`, `battery`, `cpu`, `memory`, `weather` ou `event`. |
| `let` | Des noms pour tout le cadran (voir « Les expressions »). |
| `layers` | Les calques, du dessous vers le dessus. Obligatoire. |
| `author`, `note` | Pour les lecteurs du fichier. |

## Les calques

Chaque calque a un `type`. Une propriété sans valeur par défaut est obligatoire. `color` vaut `ink` par défaut.

| Type | Ce qu’il dessine | Propriétés |
| --- | --- | --- |
| `hand` | Une aiguille. Celle des secondes disparaît avec l’option « Trotteuse ». | `show` (`hour`, `minute`, `second`), `length`, `width`, `shape` (`line` ou `sword`), `tail` (0), `round` (vrai), `color` |
| `mark` | Un repère, du bord vers le centre. | `angle`, `length`, `width`, `inset` (0), `round` (faux), `color` |
| `line` | Un trait le long d’un angle. | `angle`, `to`, `width`, `from` (0), `at`, `round` (vrai), `color` |
| `text` | Un texte autour de son milieu. | `text`, `size`, `at`, `bold` (vrai), `font`, `color` |
| `disc` | Un disque. | `radius`, `at`, `color` |
| `ring` | Un cercle. | `radius`, `width`, `at`, `color` |
| `arc` | Une partie de cercle. | `radius`, `width`, `to`, `from` (0), `at`, `color` |
| `band` | Une partie du tour, qui suit la forme du cadran. | `width`, `to`, `from` (0), `inset` (0), `color` |
| `outline` | Tout le tour, comme une lunette. | `width`, `inset` (0), `color` |
| `box` | Un rectangle. Avec `stroke`, seulement son trait. | `width`, `height`, `at`, `corner` (0), `stroke` (0), `color` |
| `polygon` | Une forme fermée. | `points`, `at`, `angle` (0), `color` |
| `image` | Une image PNG du dossier. `pivot` est le point de l’image placé en `at`, autour duquel elle tourne : `[0.5, 0.9]` pour une aiguille dont l’axe est près du bas. | `file`, `width`, `at`, `pivot` (`[0.5, 0.5]`), `angle` (0), `opacity` (1) |
| `moon` | La partie éclairée de la lune, ce soir. | `radius`, `at`, `color` |
| `infos` | Les petits cadrans des `slots`. Sans ce calque, ils sont sous la première aiguille. | `ground` (`fade(ink, 0.1)`), `ink`, `accent` |
| `group` | D’autres calques, autour d’un autre centre. | `layers`, `at`, `angle` (0) |

`at` vaut `[0, 0]` par défaut. Il s’écrit `[x, y]`, `{"angle": 90, "distance": 0.5}` (depuis le centre) ou `{"angle": 90, "inset": 0.1}` (depuis le bord).

Tous les calques acceptent aussi :

- `repeat` : le nombre de fois où il est dessiné ; `i` compte à partir de 0. À la place d’un nombre, des listes de même longueur donnent une valeur à chaque fois : `{"x": [0.1, 0.4], "nom": ["A", "B"]}`.
- `let` : des noms, `{"hourly": "i % 5 == 0"}`. Chacun peut se servir des précédents.
- `if` : le calque n’est dessiné que si l’expression est vraie.
- `note` : un commentaire.

## Les expressions

Partout où il faut un nombre, un angle ou une couleur, on peut écrire une expression entre guillemets. Dans un `text`, elle est entre accolades : `"{hour}:{two(minute)}"`.

- Calculs : `+ - * / %`, parenthèses.
- Comparaisons : `== != < <= > >=`, avec `&&` (et), `||` (ou), `!` (non). Vrai vaut 1, faux vaut 0.
- Choix : `i % 5 == 0 ? 0.1 : 0.05`.
- Texte : `'midi'`. Couleur : `#rrggbb` ou `#rrggbbaa`.

| Noms | Valeur |
| --- | --- |
| `hour`, `hour12`, `minute`, `second` | L’heure : de 0 à 23, de 1 à 12, de 0 à 59. |
| `hourAngle`, `minuteAngle`, `secondAngle` | L’angle de chaque aiguille. |
| `dayAngle` | L’angle d’une aiguille qui fait un tour en 24 heures. |
| `day`, `month`, `year`, `weekday` | La date. `weekday` vaut 0 le dimanche. |
| `weekday.short`, `weekday.long`, `month.short`, `month.long` | Les noms du jour et du mois. |
| `moon` | La lune : 0 nouvelle, 0.5 pleine. |
| `ink`, `soft`, `accent`, `dial` | Les couleurs. `soft` est `ink` en plus léger. |
| `px` | Un pixel. |
| `tiny` | Vrai dans le Dock : seules les grandes formes s’y distinguent. |
| `detailed` | Vrai si les petits textes sont lisibles. |
| `square`, `plate`, `seconds` | Les options : forme carrée, fond du cadran, trotteuse. |
| `info.top`, `info.left`, `info.right`, `info.bottom` | Vrai si un petit cadran occupe cette place. |

| Fonctions | Résultat |
| --- | --- |
| `min(a, b…)`, `max(a, b…)`, `clamp(valeur, bas, haut)`, `abs`, `floor`, `round`, `sqrt` | Calculs. |
| `sin(angle)`, `cos(angle)` | En degrés. |
| `two(nombre)` | Sur deux chiffres : `07`. |
| `fade(couleur, 0.5)` | Une couleur plus transparente. |
| `over(couleur)` | Noir ou blanc : ce qui se lit sur cette couleur. |
| `edge(angle, inset)` | La distance du centre au bord. |
| `covered(angle, distance)` | Vrai si un petit cadran cache ce point. |

## Vérifier et dessiner

Depuis le dépôt du widget, cette commande vérifie des cadrans et écrit leur `preview.png` :

```sh
npm run face -- ~/.local/share/g-os-2/faces/mon-cadran
npm run face -- examples/regulateur /tmp/essai.png 400 square   # ailleurs, à une autre taille
```

## Limites

Un cadran est une donnée : ses expressions ne savent que calculer, et il ne lit que les images de son dossier. Il a au plus 4 000 formes, 360 répétitions par calque et 8 groupes l’un dans l’autre. `face.json` fait 256 Kio au plus, chaque image 4 Mio et 2 048 pixels de côté. Dans la barre, l’horloge garde le cadran classique, seul lisible à cette taille.
