# Prompt : stabiliser et généraliser le flou des menus du panel

Ce document contient (1) l'analyse du code actuel qui explique l'instabilité du flou sous les
menus du panel, (2) les options pour un flou stable et réutilisable, et (3) un prompt prêt à
être donné à un agent pour exécuter le travail.

Référence : `docs/blur-my-shell-analyse.md` (licence GPL de Blur my Shell : réimplémenter les idées,
ne pas copier le code).

---

## 1. Analyse du code actuel

### 1.1 Ce qui existe

Il y a **quatre mécanismes de flou distincts** dans `src/blur/` et `src/panel/`, qui ne partagent
qu'une partie de leur logique :

| Mécanisme | Fichier | Principe |
|---|---|---|
| Barre du panel | `src/panel/models/metrics.ts` (`syncPanelBlur`) | Effet `RoundedBackdrop` posé **directement sur l'acteur** `bar.panel`, via `syncBlurSurface` (`src/blur/services/blur-surface.ts`). Le plus propre : pas de frère, pas de style modifié. |
| Menus (y compris menus du panel) | `src/blur/services/menu-blur.ts` (`MenuBlurService`) | Un **acteur frère** (`Backdrop`) inséré dans `Main.uiGroup` sous le menu, positionné à la main. **Réécrit le `style` inline** du contenu (`popup-menu-content`) pour y mettre un fond semi-transparent. |
| Étiquettes de pile du Dock | `src/blur/services/stack-label-blur.ts` | Même schéma que les menus (frère + style modifié), dupliqué. |
| Fenêtres | `src/blur/services/window-blur.ts` | Frère par fenêtre + masque alpha capturé à chaque peinture (expérimental). |
| Notifications, galerie, widgets | `notification-blur.ts`, `gallery-blur.ts`, `widget-blur.ts` | Chacun réimplémente son propre cycle de vie. |

Le panel est donc le seul consommateur de `planBlurSurface` / `syncBlurSurface`. Les menus, eux,
n'utilisent pas ce module.

### 1.2 Pourquoi le flou des menus est instable

Causes identifiées à la lecture du code (à confirmer à l'écran) :

1. **Deux mécanismes pour un même effet.** Le panel pose l'effet sur son propre acteur ; les menus
   créent un acteur frère qu'il faut synchroniser à la main. Chaque écart entre les deux
   (position, opacité, z-order, cycle de vie) est une source de désynchronisation.

2. **Le style du contenu est réécrit.** `updateAppearance` lit `content.get_style()`, ajoute un
   `background-color` en `rgba(...)` avec alpha plafonné à 0,72, et appelle `set_style`. Conséquences :
   - le thème est contourné (la couleur calculée remplace celle de la feuille de style) ;
   - le style inline d'origine est mémorisé (`state.original`) puis restauré ; si un autre code modifie
     le style entre-temps, la logique `original` / `applied` peut restaurer une valeur périmée ;
   - `style-changed` déclenche à nouveau `updateAppearance`, d'où le drapeau `updating` qui masque
     une boucle, pas un état propre.

3. **La géométrie est poussée par signaux, pas recalculée.** `updateGeometry` n'est appelé que sur
   `notify::allocation`, `notify::opacity`, `translation-x/y`, `scale-x/y` de la racine et du contenu.
   Tout changement qui ne notifie pas l'une de ces propriétés (ancre, clip, `pivot-point`, défilement
   d'un `ScrollView`, ajout d'un élément qui change la hauteur sans réallocation de la racine, changement
   d'échelle du moniteur) laisse le flou **décalé ou périmé**. Le flou de l'animation d'ouverture est le
   cas le plus exposé.

4. **Le z-order n'est établi qu'une fois.** `insert_child_below(backdrop, root)` est fait à
   l'attachement. Aucun écouteur ne surveille la pile de `uiGroup` : si un autre popup, une notification
   ou un élément de la shell est restacké au-dessus, le flou peut passer au-dessus du menu ou sous un
   autre élément qui devrait le couvrir.

5. **Le lien racine / contenu est fragile.** `watch` ne s'applique que si `root._delegate?.box` existe et
   porte la classe `popup-menu-content` **au moment de `child-added`**. Si ce contenu est créé plus tard,
   le menu n'est jamais surveillé, sans erreur ni avertissement. `_delegate` est une propriété privée
   de la shell : à vérifier pour la version GNOME Shell 51 ciblée.

6. **Lecture du thème au mauvais moment.** `updateAppearance` lit `get_theme_node()` sur `style-changed`.
   Ce signal peut précéder le recalcul du nœud de thème ; la couleur lue peut être celle de l'état
   précédent (survient au changement de thème ou de variante clair/sombre).

7. **Alpha et couleur modifiés.** Le plafond `Math.min(color.alpha / 255, 0.72)` change l'aspect voulu
   par le thème, indépendamment du flou. C'est un choix esthétique caché dans le code de flou.

8. **Opacité figée à l'instant de la notification.** `set_opacity(content.get_paint_opacity())` ne
   suit pas l'opacité du contenu entre deux notifications si elle est animée par un autre chemin.

9. **Duplication.** `menu-blur.ts`, `stack-label-blur.ts` et `window-blur.ts` réimplémentent le même
   cycle : attacher, positionner, synchroniser le style, détacher, gérer `destroy`. Chaque correction
   doit être répétée trois fois, et les corrections divergent.

10. **Pas de test de comportement.** `tests/blur-surface.test.mjs` couvre la décision pure
    (`planBlurSurface`) ; `tests/core.test.mjs` ne teste que le filtre de clés `*-blur`. Rien ne vérifie
    le cycle de vie des acteurs, la géométrie, ni le style. `tests/shell-bench/menu-probe.sh` ouvre un menu et lit ses étiquettes ; il ne
    mesure pas le flou.

### 1.3 Ce qui est déjà bien

- `planBlurSurface` est un module pur, testé, avec bornes sur le rayon et les coins.
- `syncBlurSurface` garde l'effet et le désactive au lieu de le retirer : pas de reconstruction du
  pipeline à chaque bascule.
- `RoundedBackdrop` (GEF, `packages/ui/src/shell/rounded-backdrop.ts`) gère déjà la capture
  partielle selon les zones de dégradé et d'échelle fractionnaire, et la limite aux zones réellement
  endommagées.
- La sonde de thème (`window-blur-probe.ts`) et `window-blur-policy.ts` montrent un moyen propre de
  laisser le thème décider, sans lire ni modifier le style des composants.

---

## 2. Options pour un flou stable et réutilisable

### Option A : effet sur l'acteur du menu (recommandée pour les menus)

Poser le `RoundedBackdrop` directement sur le conteneur du menu, comme le fait le panel. Plus
de frère, plus de géométrie synchronisée, plus de z-order à maintenir.

- **Gain** : supprime les causes 1, 3, 4 et 8 d'un coup. Même chemin que le panel, donc un seul mécanisme.
- **Risque** : l'effet capture ce qui se trouve *sous* l'acteur. À vérifier que le menu reste lisible
  (le contenu est peint par-dessus le flou) et que les animations de `BoxPointer` ne le cassent pas.
  C'est pourquoi l'implémentation actuelle a probablement choisi le frère : **à confirmer par l'essai**,
  pas par hypothèse.

### Option B : frère synchronisé à chaque image

Garder le frère, mais recalculer sa géométrie et son z-order sur `before-paint` du stage (ou sur
`Main.layoutManager` ) au lieu de compter sur des signaux. Coût : quelques transformations par image,
négligeable pour un seul menu ouvert.

- **Gain** : couvre les causes 3, 4, 8 sans deviner quelles propriétés notifier.
- **Risque** : coût permanent si beaucoup de surfaces sont suivies ; à limiter aux surfaces ouvertes.

### Option C : flou piloté par le thème (sans style inline)

Au lieu d'écrire `background-color` dans le style du contenu, le thème déclare la translucidité
(comme la sonde de la fenêtre) et l'appliquée via une classe CSS dédiée, par exemple
`.g-os-menu-blur`. G-OS lit seulement l'alpha déclaré, par `get_theme_node()` sur une sonde cachée.

- **Gain** : supprime la cause 2 et 7. Le thème reste la seule source de vérité, et G-OS n'écrit
  plus de style. Cohérent avec `window-blur-probe.ts`.
- **Risque** : demande de mettre à jour les thèmes G-OS (`G-Os-Blur`, `G-Os-Blur-Dark`). Les thèmes
  tiers sans la classe n'auront pas de flou de menu, ce qui est un comportement voulu.

### Option D : un seul primitif réutilisable

Un service `BlurHost` (ou `blur-surface` étendu) qui :
- reçoit des cibles `{actor, radius, corners, enabled}` ;
- choisit la stratégie (effet sur l'acteur ou frère) par une fonction pure testée ;
- gère un seul jeu d'écouteurs (thème changé, échelle, restack, destruction) ;
- est utilisé par le panel, les menus, les étiquettes de pile, les notifications, la galerie
  et les widgets. Les fenêtres peuvent rester à part (masque alpha), mais partagent la même
  politique d'activation.

- **Gain** : cause 9 supprimée, une seule correction à faire, un seul endroit à tester.

### Option E : flou natif du compositeur

`NativeWindowBlur` règle le flou de Mutter pour les fenêtres qui le demandent. Il ne couvre pas les
acteurs `St` (menus). **Non retenu pour les menus** sans essai : à évaluer seulement si GNOME Shell 51
expose un flou par acteur.

### Recommandation

**C + D, avec A comme essai prioritaire pour les menus.** Concrètement :
1. Essayer A sur le menu (une seule ligne de différence avec le panel). Si le rendu et les animations
   sont corrects, supprimer le frère.
2. Dans tous les cas, supprimer l'écriture du style inline (C) et passer par une classe de thème.
3. Factoriser le cycle de vie dans un primitif unique (D), et y faire passer les étiquettes de pile.

---

## 3. Prompt à donner à l'agent

> Tu travailles dans `g-os/` (extension GNOME Shell, TypeScript, framework GEF dans
> `../gef`). Objectif : rendre le flou des menus du panel **stable** et **réutilisable**.
>
> **Contexte.** Lis d'abord `docs/menu-blur-prompt.md` (ce document), en particulier la section 1.2.
> Le flou des menus est implémenté dans `src/blur/services/menu-blur.ts` (acteur frère, géométrie
> par signaux, réécriture du style inline). Le flou de la barre du panel
> (`src/panel/models/metrics.ts`, `syncBlurSurface` dans `src/blur/services/blur-surface.ts`) utilise
> l'effet sur l'acteur lui-même. Les étiquettes de pile (`stack-label-blur.ts`) dupliquent le même schéma.
>
> **Ne pas.**
> - Copier du code de Blur my Shell (GPL-3.0). Réimplémenter les idées seulement.
> - Modifier le style inline d'un composant du thème. Le thème doit déclarer la translucidité.
> - Ajouter une clé de réglage sans la déclarer dans
>   `schemas/org.gnome.shell.extensions.g-os-2.gschema.xml`. Vérifier qu'elle est toujours présente
>   après ton travail : elle a déjà disparu une fois pendant une modification concurrente.
> - Committer. Ne fais que modifier le working tree, et laisse le commit à l'utilisateur.
>
> **Étapes.**
>
> 1. **Reproduire et mesurer.** Avant de changer quoi que ce soit, écris un test de comportement ou
>    une sonde (dans `tests/`, avec `node --test`, ou dans `tests/gtk/` si c'est du GJS) qui vérifie :
>    la géométrie du frère égale celle du menu pendant l'animation d'ouverture ; le style inline du
>    contenu est inchangé après ouverture et fermeture ; aucun acteur frère ne subsiste après fermeture ;
>    le flou suit un changement de thème clair/sombre sans rechargement. Si l'environnement ne permet pas
>    de lancer GNOME Shell, dis-le et limite-toi aux tests qui s'exécutent sans lui.
>
> 2. **Choisir la stratégie.** Essaie l'option A (effet sur le conteneur du menu) dans une branche de
>    travail. Compare avec le frère synchronisé à chaque image (option B). Garde celle qui passe la
>    sonde, et explique le choix dans le message de fin.
>
> 3. **Retirer la réécriture de style.** Remplace `updateAppearance` par une lecture de la translucidité
>    déclarée par le thème (classe dédiée, par exemple `.g-os-menu-blur`), sur le modèle de
>    `window-blur-probe.ts` et `window-blur-policy.ts`. Ajoute la règle aux thèmes `G-Os-Blur` et
>    `G-Os-Blur-Dark` (`~/.themes/`), en gardant une sauvegarde `.bak-before-menu-blur` avant modification.
>
> 4. **Factoriser.** Extrais le cycle de vie commun (attacher, positionner, synchroniser, détacher,
>    destruction) dans un primitif utilisé par `menu-blur.ts` et `stack-label-blur.ts`. La décision
>    (stratégie, activé ou non, rayon, coins) reste une fonction pure dans `src/blur/models/`, testée.
>    Ne touche pas au masque alpha de `window-blur.ts` sauf pour le partage de la politique d'activation.
>
> 5. **Robustesse.** Gère explicitement :
>    - la création tardive du contenu du menu (ne pas abandonner silencieusement) ;
>    - le changement d'échelle du moniteur (écouter `notify::scale-factor`, pas seulement pour le panel) ;
>    - le verrouillage de session (aucun flou, aucun acteur laissé en place) ;
>    - la destruction pendant une peinture (utiliser le même mécanisme différé que `window-blur.ts`) ;
>    - les sous-menus et les menus imbriqués (chaque racine suivie séparément) ;
>    - la lecture du thème après recalcul (ne pas lire sur `style-changed` seul).
>
> 6. **Tests.** Lance `npm test` (build + vérification des lignes + tests unitaires) et
>    `npm run test:gtk` si l'environnement le permet. Rapporte les sorties réelles, y compris les échecs.
>
> 7. **Vérification à l'écran** (à faire par l'utilisateur, à lister dans le rapport) :
>    ouverture et fermeture rapides répétées d'un menu du panel ; ouverture du menu pendant qu'une fenêtre
>    est déplacée derrière ; changement de thème ; échelle 125 % ; deux moniteurs ; écran de verrouillage ;
>    journal `journalctl --user` sans avertissement `G-OS` répété.
>
> **Rendu attendu.**
> - Liste des fichiers modifiés, avec une phrase par fichier.
> - Stratégie retenue et les raisons, avec le résultat des options écartées.
> - Résultats réels de `npm test`, et de `npm run test:gtk` si lancé.
> - Ce qui n'a pas été vérifié dans une session GNOME réelle.
> - Toute hypothèse restée non vérifiée (en particulier la propriété privée `_delegate` et le signal
>   `style-changed` avant recalcul du nœud de thème).

---

## 4. Statut de l'implémentation

Réalisé (recommandation C + D, option A pour les menus) :

- `src/blur/services/menu-blur.ts` : l'effet `g-os-menu-blur` est posé sur le contenu du menu
  (`popup-menu-content`). Plus d'acteur frère, plus de géométrie synchronisée, plus de z-order à tenir.
  Le style inline n'est plus jamais écrit. Le thème reste la seule source du remplissage.
- Le flou n'est actif que si le remplissage du thème est translucide (alpha strictement entre 0 et 255,
  sans dégradé ni image). Un menu à fond opaque n'est donc plus flouté : le flou n'aurait rien à montrer.
- `src/blur/services/blur-surface.ts` : primitif partagé. Option `fill: 'translucent' | 'visible'`
  (défaut `visible`, donc le panel ne change pas). Ajout de `cornersOf(node)`.
- `src/blur/models/blur-surface.ts` : `isTranslucentAlpha`, testé dans `tests/blur-surface.test.mjs`.
- `ensure_style()` avant la lecture du thème, pour ne pas lire un état périmé sur `style-changed`.

Points à noter :

- **Étiquettes de pile du Dock** (`stack-label-blur.ts`) : migrées sur le même primitif. L'effet est posé sur le
  label lui-même, seulement si le popup est transparent et si le label a un fond translucide. Les calculs de
  géométrie, de découpe et de scroll ont été supprimés (Clutter applique le clip des ancêtres à l'effet). Le
  style inline n'est plus écrit. Les thèmes `G-Os-Blur` et `G-Os-Blur-Dark` ont reçu un fond des labels à 0,72
  (au lieu de 0,96, et 0,72 était le plafond forcé jusqu'ici) pour garder le même rendu.
- **Pas de dérive de thème** : aucune classe CSS ajoutée aux thèmes `G-Os-Blur`. Le thème déclare déjà
  sa translucidité sur `popup-menu-content`, qui sert de signal.

Vérifié : `npm test` (build, 400 lignes max, 106 tests) et `npm run test:gtk` (prefs, widget manager,
sidebar) passent.

Non vérifié : le rendu réel sous GNOME Shell 51 (flou sous les menus du panel, animation d'ouverture,
changement de thème, échelle 125 %, verrouillage). Aucune session Shell n'a été lancée.
