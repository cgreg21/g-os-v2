# Horloge reClock pour g-os 2

Widget **Horloge reClock** du bureau et de la barre supérieure de g-os 2, développé avec [gef](https://github.com/cgreg21/gef). C'est un projet indépendant : il a sa propre version, sa CI et ses releases. g-os l'embarque à la version indiquée dans son `widgets.lock.json`.

Version 2.0.0 : réécriture complète. Les réglages `uppercase`, `date-style` (avec ses anciennes valeurs), `*-size`, `*-color` et `*-font` restent reconnus quand leur nom n'a pas changé ; `uppercase` n'existe plus (utiliser « Casse du jour et de la date »). Les polices « Systeme » gardent la police du thème.

## Réglages

**Contenu**
- Afficher le jour, la date, l'heure, les secondes, un fuseau secondaire (avec son libellé et son fuseau IANA).
- Format de l'heure : système, 24 h ou 12 h ; séparateur de l'heure (`:`, `h`, rien…).
- Format de la date : court, long, numérique ou ISO ; casse du jour et de la date : normal, majuscules, minuscules ou capitale.

**Mise en page**
- Disposition : colonne ou ligne.
- Alignement horizontal (gauche, centre, droite) et vertical (haut, centre, bas).
- Espacement entre les éléments : le même partout, ou un pour chacun (jour et date, date et heure, heure et fuseau secondaire). Une valeur négative rapproche deux éléments, utile avec une police qui laisse beaucoup de vide autour des lettres.
- Marge intérieure.
- Adapter le texte à la taille du widget : le texte grandit ou rétrécit avec le widget. Désactivé, les tailles sont celles réglées. La barre supérieure s'adapte toujours à sa hauteur.

**Pour chaque élément** (jour, date, heure, fuseau secondaire)
- Taille, couleur (avec transparence `#rrggbbaa`), police (vide = police du thème), graisse (fin à très gras), italique.
- Espacement des lettres, opacité.
- Ombre : activée, couleur, flou, décalage horizontal et vertical.
- Verre dépoli (bureau) : ce qui est derrière les lettres apparaît flou à travers elles. Intensité du flou, et part de la couleur qui reste par-dessus. Quand g-os met les flous de côté pour économiser l'énergie, le texte reprend sa couleur entière.

Le fond et l'ombre de la carte elle-même se règlent dans g-os (apparence du widget).

## Développer

```sh
npm install
npm run check   # gef widget-check : valide widget.json
npm test        # build + tests Node (logique : format, styles, ajustement du texte)
npm run package # dossier importable dist-widget/reclock/
```

Les valeurs par défaut de `widget.json` et celles du code (`src/services/reclock-config.ts`) doivent rester identiques : les tests le vérifient.

Pour essayer le widget avec g-os 2 sans release, ajoutez dans le dépôt g-os un fichier `widgets.local.json` :

```json
{"reclock": "../g-os-widget-reclock/dist-widget/reclock"}
```

## Structure

- `src/services/` : logique pure (réglages, textes, styles, ajustement) et horloge GLib. Testée avec Node.
- `src/app/` : composant visuel (liaison aux éléments St, mesure du texte au redimensionnement).
- `src/widget.ts` : point d'entrée lu par g-os.

## Versions

- `version` de `widget.json` et de `package.json` doivent être identiques (vérifié par les tests).
- `requires.g-os` indique les versions de g-os acceptées.
- Chaque version s'installe dans son propre dossier, donc une mise à jour ne demande ni nouvel identifiant ni redémarrage de session.

## Publier

1. Vérifier que `widget.json` et `package.json` ont la même version.
2. Pousser un tag `v<version>`. Le workflow `release.yml` construit `reclock-<version>.zip` et l'attache à la release GitHub, avec son SHA-256.
3. Dans g-os, mettre à jour `widgets.lock.json` avec la version et le SHA-256.

## Origine et licence

Ce widget est un portage pour g-os de [KDE Modern reClock](https://github.com/YoannDev90/KDE-Modern-reClock), de YoannDev90, lui-même issu de [KDE Modern Clock](https://github.com/Prayag2/kde_modernclock), de Prayag Jain. Il a été réécrit en TypeScript avec gef et modifié depuis décembre 2026 : réglages par élément, verre dépoli, barre supérieure.

Comme ces deux projets, il est sous licence [GPL-3.0](LICENSE), contrairement au reste de g-os.
