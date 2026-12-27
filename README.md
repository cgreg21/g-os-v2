# g-os 2

Une extension pour **GNOME Shell 51** qui remplace la barre supérieure et le Dock, et ajoute des widgets et des outils au bureau. Elle est écrite en TypeScript avec [gef](https://github.com/cgreg21/gef).

> Version alpha : les réglages et le format des widgets peuvent encore changer. L'interface est en français.

## Ce qu'elle apporte

- **Barre supérieure** : réseau, son, luminosité, batterie, météo, médias, minuteur, menus des applications.
- **Dock** : applications, dossiers, emplacements, aperçu des fenêtres, masquage automatique.
- **Bureau** : icônes, piles, fonds d'écran animés ou tournants, widgets sur une grille.
- **Fenêtres** : rangement par zones, Alt+Tab en Cover Flow, mini-fenêtre, règles par application.
- **Outils** : terminal déroulant, historique du presse-papiers, étagère, rappels, capture d'écran, mode concentration.
- **Android** : télécommande, deck, pavé tactile, fichiers et notifications avec [G-OS Compagnon](https://github.com/cgreg21/g-os-companion).

Chaque partie se règle dans les préférences de l'extension.

## Widgets

| Usage | Widgets |
|---|---|
| Heure | Horloge, Horloge analogique, Horloge reClock, Horloge mondiale, Calendrier, Minuteur, Chronomètre |
| Système | Moniteur système, Tableau de bord, Stockage, Vitesse réseau, Batterie, Batterie (barre), Batteries des accessoires |
| Quotidien | Météo, Lecteur média, Notes, Tâches, Calculatrice, Raccourcis |

Pour écrire le vôtre, voir [le contrat des widgets](g-os/docs/widget-contract.md).

## Installer

Il faut GNOME Shell 51, Node.js 22 ou plus, `git`, `zip` et `glib-compile-schemas`. Il n'y a pas encore de version prête à installer : l'extension se construit depuis les sources, avec `gef` et `g-os-v2` côte à côte.

```sh
git clone https://github.com/cgreg21/gef.git
git clone https://github.com/cgreg21/g-os-v2.git
(cd gef && npm ci && npm run build)

cd g-os-v2
for widget in g-os-widget-*/; do (cd "$widget" && npm ci && npm run package) || break; done

cd g-os
# Prend les widgets construits juste au-dessus, au lieu de les télécharger.
node -p 'JSON.stringify(Object.fromEntries(fs.readdirSync("..").filter((d) => d.startsWith("g-os-widget-")).map((d) => [d.slice(12), `../${d}/dist-widget/${d.slice(12)}`])))' > widgets.local.json
npm ci && npm run package
gnome-extensions install --force build/g-os-2@greg.local.shell-extension.zip
```

Fermez puis rouvrez la session, et activez l'extension :

```sh
gnome-extensions enable g-os-2@greg.local
```

## Contenu du dépôt

| Dossier | Contenu |
|---|---|
| `g-os/` | L'extension et ses préférences |
| `g-os-widget-*/` | Les widgets, un projet chacun |
| `nautilus-folder-icon/` | Extension de Fichiers pour changer l'icône d'un dossier |
| `firefox-rouge-encre/` | Thème Firefox « papier crème et encre rouge » |

Les tests se lancent avec `npm test`, dans `g-os/` ou dans le dossier d'un widget.

## Licence

[0BSD](LICENSE) : utilisation, modification et redistribution libres, sans condition. Deux exceptions :

- **Horloge reClock** (`g-os-widget-reclock/`) est sous [GPL-3.0](g-os-widget-reclock/LICENSE) : c'est un portage de [KDE Modern reClock](https://github.com/YoannDev90/KDE-Modern-reClock), de YoannDev90, issu de [KDE Modern Clock](https://github.com/Prayag2/kde_modernclock), de Prayag Jain.
- **Le logo GNOME** (`g-os/icons/gnome-logo-symbolic.svg`) vient du thème d'icônes Adwaita, sous LGPL-3.0 ou CC BY-SA 3.0.
