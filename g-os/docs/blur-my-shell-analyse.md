# Analyse de Blur my Shell et intégration du flou de fenêtres dans G-OS

> **Décembre 2026 :** le flou de fenêtre décrit ici (`WindowBlurService`) n’a jamais été activé et a été retiré. Seul
> `NativeWindowBlur` reste pour les fenêtres. Ce document est gardé pour l’historique.

> **24 décembre 2026 :** le flou derrière les applications existe de nouveau, sous une autre forme (`app-blur*`,
> `src/blur/services/window-blur.ts`). Il ne dépend plus du thème : le contenu de la fenêtre devient un peu translucide,
> et le moteur de flou commun est posé dessous, comme premier calque de la fenêtre. Le code est écrit pour g-os, sans
> reprise de Blur my Shell. Restent opaques : le plein écran, les applications ignorées, les copies (vue d’ensemble,
> Alt+Tab) et les captures d’une fenêtre. Les anciennes clés `window-blur*` ne sont plus lues.

Sources analysées :
- Blur my Shell, dépôt `aunetx/blur-my-shell`, commit `b497e3e` (19 déc. 2026), cloné en lecture seule.
- G-OS : `src/blur/`, `schemas/org.gnome.shell.extensions.g-os-2.gschema.xml`.
- Framework : `node_modules/gnome-extension-framework/packages/ui/src/shell/` (`window-capture.ts`, `native-window-blur.ts`).

## 1. Ce que fait Blur my Shell (BMS)

**Le flou de fenêtre est piloté par des réglages, pas par le thème.**

- Pour chaque fenêtre suivie, BMS insère un acteur de flou *sous* l'acteur de la fenêtre
  (`components/applications/index.js`, `create_blur_effect`). Deux modes : statique (capture du
  fond) et dynamique (pipeline de shaders, `render/dynamic_surface.js`).
- Les fenêtres concernées sont choisies par règles (`window_rules.js`) : liste blanche ou
  liste noire, motifs joker sur `WM_CLASS` ou sur le titre (préfixe `title:`), et types de cadre
  (normal, dialogue, utilitaire).
- L'opacité du contenu est réduite pour laisser voir le flou (`window_opacity.js`). L'opacité
  peut dépendre du focus (`DYNAMIC_OPACITY`) : la fenêtre active reste nette, les autres
  deviennent translucides.
- Les popups GTK et Wayland suivent les règles de leur fenêtre parente (`matches_popup`).

**BMS ne détecte pas la transparence du thème.** Le seul usage du thème est dans
`conveniences/style.js` : il lit le nom de la feuille (`yaru`), `Main.getStyleVariant()` et
`color-scheme` pour choisir le pipeline clair ou sombre. Il n'interroge jamais l'alpha des
couleurs CSS. Le panneau reçoit ses propres classes (`transparent-panel`, `contrasted-panel`).

## 2. Ce que G-OS fait déjà

| Mécanisme | Réglage | Défaut | Principe |
|---|---|---|---|
| Flou de fenêtre (`WindowBlurService`) | `window-blur`, `window-blur-radius` (4 à 24) | désactivé | Flou sous les **zones translucides** de la fenêtre, masque alpha capturé à chaque peinture. Expérimental. |
| Flou natif (`NativeWindowBlur`) | `window-native-blur-customize`, `window-native-blur-radius` (4 à 48) | désactivé, 24 | Règle les paramètres de flou du compositeur Mutter (`get/set_background_blur_params`) pour les fenêtres qui le demandent. |
| Flou des menus, notifications, panneau, widgets | `menu-blur`, `notification-blur`, etc. | selon clé | Lit `get_theme_node()` pour le fond du composant. |

Point clé : le flou de fenêtre de G-OS n'est visible **que là où le contenu de la fenêtre est
translucide**. Il est donc naturellement piloté par le thème : c'est le CSS qui décide de
l'alpha, et G-OS n'a rien à deviner. C'est le contraire de BMS, qui floute toute la fenêtre
puis rend l'opacité.

Le thème `G-Os-Blur` (`~/.themes/G-Os-Blur/gnome-shell/blur-overrides.css`) applique déjà ce
principe au Shell : panneau à `rgba(242, 245, 249, 0.42)`, menus à 0,8, modales à 0,88, écran de
verrouillage transparent. Mais le thème actif est aujourd'hui `WhiteSur-Dark`, et `window-blur`
vaut `false` par défaut.

## 3. Différences et conséquences pour G-OS

| Sujet | Blur my Shell | G-OS |
|---|---|---|
| Qui décide du flou | règles par application (réglages) | pixels translucides du contenu (thème) |
| Forme du flou | toute la fenêtre, révélée par opacité | masque alpha, seulement les zones translucides |
| Sélection | WM_CLASS, titre, types de cadre | aucune règle encore |
| Lecture du thème | nom de feuille, color-scheme | `get_theme_node()` pour les composants |

## 4. Licence : ne pas copier le code

BMS est sous **GPL-3.0** (fichier `LICENSE` du dépôt ; l'AUR indique MIT, à ne pas retenir sans
vérifier). La licence de G-OS n'apparaît ni dans `package.json` ni dans `metadata.json`. Tant que
celle de G-OS n'est pas établie, il faut **réimplémenter les idées**, pas copier de fichiers.

Les idées utiles à reprendre, réécrites :
- règles par application (WM_CLASS ou titre, joker, liste blanche ou noire) ;
- opacité du contenu séparée du flou, avec restauration propre ;
- flou sélectionné par le focus.

## 5. Proposition : activation du flou par le thème

Objectif : quand le thème rend les fenêtres translucides, le flou de fenêtre s'active seul.

**Option recommandée : G-OS mesure le thème.**
1. À chaque changement de thème (`St.ThemeContext`, `changed`), G-OS lit l'alpha du fond
   d'une fenêtre de référence via `get_theme_node().get_background_color()`, comme le fait déjà
   `dock-appearance.ts`.
2. Si l'alpha est inférieur à 1, `window-blur` passe à vrai automatiquement, sous réserve d'un
   réglage `window-blur-follow-theme` (défaut vrai).
3. Le rayon reste `window-blur-radius`.

Avantage : aucun marqueur à maintenir, le thème reste la seule source de vérité. Limite : la
mesure porte sur une fenêtre de référence, pas sur chaque application.

**Option complémentaire : marqueur explicite.** Une classe CSS `g-os-window-blur` sur le thème
ou un fichier de métadonnées dans le thème (`G-Os-Blur/gnome-shell/`) indique que le thème
veut le flou. Plus simple à déboguer, mais à maintenir à la main.

**Option écartée : copier les règles de BMS.** Les règles par application conviennent à une
fonction future ; elles ne sont pas nécessaires pour activer le flou par le thème.

## 6. Risques et points à vérifier à l'écran

- **Écran de verrouillage** : ne doit jamais être flouté avec le bureau visible derrière. Le
  thème `G-Os-Blur` le rend déjà transparent : prévoir une exclusion explicite.
- **Double flou** : le masque de `window-blur` et le flou natif peuvent se cumuler. Le code de
  `window-blur.ts` le signale déjà ; tester les deux réglages séparément.
- **Performance** : le flou est recalculé à chaque peinture (`window-blur.ts`). À mesurer avec
  plusieurs fenêtres translucides.
- **Stabilité** : `window-blur` est marqué expérimental. Activer automatiquement une
  fonction expérimentale doit donc être un choix explicite, pas un défaut.
- **Rendu réel non vérifié ici** : l'analyse porte sur le code. Aucune session GNOME n'a été
  observée avec `window-blur` actif.

## 7. Prochaines étapes proposées

1. Confirmer la licence de G-OS (à établir avant toute reprise de code BMS).
2. Ajouter `window-blur-follow-theme` au schéma et la mesure de l'alpha dans `WindowBlurService`.
3. Tester avec `G-Os-Blur` comme thème Shell actif, sur une fenêtre à contenu translucide.
4. Vérifier le rendu avec et sans le flou natif, et l'écran de verrouillage.

## Remarque sur Rouge Encre

Le thème Rouge Encre utilise `backdrop-filter` dans GTK 4. Ce flou agit sur ce que la fenêtre a
déjà peint derrière l'en-tête. Il ne floute pas le bureau. Un flou du bureau derrière une
fenêtre GTK nécessite la voie compositeur (`NativeWindowBlur`) ; ce point reste à vérifier.

## 8. Statut de l'implémentation

Réalisé dans le code :
- `src/blur/services/window-blur-policy.ts` : décision pure (`windowBlurWanted`), testée par
  `tests/window-blur-policy.test.mjs` (5 tests, passent).
- `src/blur/services/window-blur-probe.ts` : sonde cachée `.g-os-window-blur-probe`, dont l'alpha
  du fond est lu via `get_theme_node()`.
- `window-blur.ts` et `blur-service.ts` : le flou suit la sonde et se resynchronise au
  changement de thème (`St.ThemeContext`, signal `changed`).
- `~/.themes/G-Os-Blur` et `G-Os-Blur-Dark` : règle de sonde ajoutée dans `blur-overrides.css`
  (fond `rgba(0, 0, 0, 0.4)`). Sauvegardes : `blur-overrides.css.bak-before-probe`.

Clé `window-blur-follow-theme` : elle a disparu du schéma
(`schemas/org.gnome.shell.extensions.g-os-2.gschema.xml`) pendant le travail. Le code ne la lit
que si le schéma la définit ; sinon le suivi du thème est considéré comme activé. Pour la
rétablir, réinsérer la clé (`type="b"`, défaut `true`) dans le schéma. Le build TypeScript passe,
et la suite de tests du projet passe (86 tests).

Non vérifié : le comportement réel dans GNOME Shell 51 (sonde cachée dans `uiGroup`, résolution
de son style, rendu du flou). Aucune session Shell n'a été lancée.
