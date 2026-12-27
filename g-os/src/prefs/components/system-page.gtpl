<AdwPreferencesPage name="system-page" title="Système">
  <AdwPreferencesGroup title="Raccourcis clavier">
    <GosFeatureRow key="shortcuts-help-enabled" [title]="titled('shortcuts-help')" subtitle="Tous les raccourcis de g-os et de GNOME, sur un seul écran.">
      <g-os-shortcut-row [m]="m()" setting="shortcuts-help" />
      <GosSwitchRow key="shortcuts-help-hold" title="Afficher aussi en maintenant Super"
        subtitle="L’aide-mémoire disparaît dès que la touche est relâchée." />
    </GosFeatureRow>
    <GosFeatureRow key="coverflow-enabled" title="Sélecteur de fenêtres — Alt+Tab" subtitle="Présente les fenêtres ouvertes en Cover Flow.">
      <GosSwitchRow key="coverflow-current-workspace-only" title="Limiter à l’espace de travail courant" />
      <GosSpinRow key="coverflow-animation-duration" title="Durée de la transition (ms)" range="0 500 20" />
    </GosFeatureRow>
    <GosFeatureRow key="enable-spotlight" [title]="titled('spotlight-search')" subtitle="Applications, fenêtres, actions, dossiers, fichiers récents, copies et calculs. Sans elle, le bouton de la barre ouvre la recherche de GNOME.">
      <g-os-shortcut-row [m]="m()" setting="spotlight-search"
        subtitle="Avec plusieurs claviers, GNOME garde Super+Espace pour en changer : Ctrl+Alt+Espace le remplace." />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Fenêtres">
    <GosFeatureRow key="tiling-enabled" title="Ranger les fenêtres par zones"
      subtitle="Glissez une fenêtre vers un côté, un coin, le haut ou le bas de l’écran. Tirez ensuite un bord commun pour agrandir l’une et réduire l’autre.">
      <GosSwitchRow key="tiling-assist" title="Compléter l’espace libre" subtitle="Propose les autres fenêtres une fois la première rangée." />
      <GosSpinRow key="tiling-gap" title="Espace entre les fenêtres (px)" range="0 32 1" />
      <g-os-shortcut-row [m]="m()" setting="tiling-left" title="Vers la gauche" subtitle="Plusieurs fois : moitié, tiers, deux tiers." />
      <g-os-shortcut-row [m]="m()" setting="tiling-right" title="Vers la droite" subtitle="Plusieurs fois : moitié, tiers, deux tiers." />
      <g-os-shortcut-row [m]="m()" setting="tiling-up" title="Vers le haut" subtitle="Quart du haut, puis plein écran." />
      <g-os-shortcut-row [m]="m()" setting="tiling-down" title="Vers le bas" subtitle="Quart du bas, puis taille d’origine." />
      <g-os-shortcut-row [m]="m()" setting="tiling-layouts" title="Dispositions enregistrées"
        subtitle="Enregistre les fenêtres, puis les rouvre et les replace, à la demande, au démarrage ou quand vous branchez un écran, chacune sur son espace de travail." />
    </GosFeatureRow>
    <GosFeatureRow key="window-memory" title="Rouvrir les applications à leur place"
      subtitle="Même taille, même endroit et même écran que la dernière fois.">
      <GosSwitchRow key="window-memory-workspace" title="Retrouver aussi l’espace de travail"
        subtitle="GNOME affiche l’espace où l’application s’ouvre." />
      <AdwActionRow title="Applications à ignorer" [subtitle]="ignored('window-memory-ignored') || 'Aucune'" [subtitleLines]="2" [useMarkup]="false" [sensitive]="m().enabled('window-memory-ignored')">
        <GosButton label="Choisir…" (clicked)="chooseIgnored('window-memory-ignored', 'Elles s’ouvriront là où GNOME les place.')" />
      </AdwActionRow>
    </GosFeatureRow>
    <GosSwitchRow key="window-buttons-left" title="Boutons de fenêtre à gauche"
      subtitle="Certaines applications dessinent leurs propres boutons et ignorent ce réglage." />
    <GosFeatureRow key="app-blur" title="Flou derrière les applications"
      subtitle="Rend leurs fenêtres un peu transparentes, sauf en plein écran. Peut solliciter le processeur graphique.">
      <GosSwitchRow key="app-blur-liquid" title="Fond en verre liquide" subtitle="Seul le fond des fenêtres devient du verre : les textes et les images restent nets. Demande l’option Verre liquide, plus bas." />
      <GosSpinRow key="app-blur-liquid-opacity" title="Opacité du fond en verre" subtitle="En pour cent. Plus elle est basse, plus le verre se voit." range="20 95 5" />
      <GosSpinRow key="app-blur-opacity" title="Opacité des fenêtres" subtitle="Sans le verre liquide : textes compris, en pour cent." range="50 95 1" />
      <GosSpinRow key="app-blur-radius" title="Intensité du flou des applications" range="4 48 1" />
      <GosSpinRow key="app-blur-corners" title="Arrondi des fenêtres" subtitle="À augmenter si le flou dépasse dans les coins." range="0 32 1" />
      <AdwActionRow title="Applications à ignorer" [subtitle]="ignored('app-blur-ignored') || 'Aucune'" [subtitleLines]="2" [useMarkup]="false" [sensitive]="m().enabled('app-blur-ignored')">
        <GosButton label="Choisir…" (clicked)="chooseIgnored('app-blur-ignored', 'Leurs fenêtres resteront opaques. Utile pour les vidéos, les photos et les jeux.')" />
      </AdwActionRow>
    </GosFeatureRow>
    <GosFeatureRow key="overview-blur" title="Fond d’écran flouté dans la vue d’ensemble" subtitle="À la place du fond gris, derrière les espaces de travail et la grille d’applications.">
      <GosSpinRow key="overview-blur-radius" title="Intensité du flou de la vue d’ensemble" range="10 100 5" />
      <GosSpinRow key="overview-blur-brightness" title="Luminosité du fond" subtitle="En pour cent. À baisser si les textes se lisent mal." range="20 100 5" />
    </GosFeatureRow>
    <GosFeatureRow key="app-folder-blur" title="Flou des dossiers d’applications" subtitle="Derrière un dossier ouvert de la grille. Son fond devient translucide et la grille reste visible autour.">
      <GosSpinRow key="app-folder-blur-radius" title="Intensité du flou des dossiers" range="4 48 1" />
    </GosFeatureRow>
    <GosFeatureRow key="dialog-blur" title="Flou derrière les boîtes de dialogue" subtitle="Mot de passe, extinction, commande à exécuter… L’écran est flouté tant qu’elles sont ouvertes.">
      <GosSpinRow key="dialog-blur-radius" title="Intensité du flou des dialogues" range="4 48 1" />
    </GosFeatureRow>
    <GosFeatureRow key="window-native-blur-customize" title="Régler le flou natif des fenêtres"
      subtitle="Pour les applications Wayland qui demandent elles-mêmes un flou. Ne rend pas les fenêtres transparentes.">
      <GosSpinRow key="window-native-blur-radius" title="Intensité du flou natif" range="4 48 1" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Espaces de travail" [sensitive]="m().enabled('workspace-names')"
    description="Un espace nommé reste à sa place, même vide. Son nom s’affiche quand vous y entrez, et dans la vue d’ensemble. Les espaces suivants restent gérés par GNOME.">
    <GosButton slot="header-suffix" icon-name="list-add-symbolic" [tooltipText]="full() ? 'Six espaces au plus' : 'Nommer un espace'" [sensitive]="!full()"
      (clicked)="editWorkspace(null)" />
    @for (one of workspaces(); track one.id) {
      <AdwActionRow [useMarkup]="false" [title]="one.name" [subtitle]="'Espace ' + ($index + 1) + (one.concentration ? ' · Mode concentration' : '') + (one.apps ? ' · Son propre Dock' : '') + (one.picture ? ' · Son fond d’écran' : '')">
        <GtkImage slot="prefix" [iconName]="one.icon" />
        <GosButton icon-name="go-up-symbolic" tooltip-text="Placer avant ; ses fenêtres et ses règles suivent" [sensitive]="$index > 0" (clicked)="raiseWorkspace(one.id)" />
        <GosButton icon-name="document-edit-symbolic" tooltip-text="Modifier cet espace" (clicked)="editWorkspace(one.id)" />
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Retirer ce nom ; ses fenêtres restent ouvertes" (clicked)="removeWorkspace(one.id)" />
      </AdwActionRow>
    } @empty {
      <AdwActionRow title="Aucun espace nommé" subtitle="Par exemple « Travail » et « Perso ». Ajoutez-en un avec le bouton +." />
    }
    <GosSwitchRow key="panel-show-workspaces" title="Afficher dans la barre supérieure" subtitle="L’espace en cours. Un clic montre les autres, la molette en change." />
  </AdwPreferencesGroup>

  <g-os-keyboard-layouts [m]="m()" />

  <AdwPreferencesGroup title="Écran intégré">
    <GosFeatureRow key="auto-rotate" title="Rotation automatique" subtitle="L’écran suit la position de l’ordinateur, s’il a un capteur de mouvement. À couper pour le garder comme il est ; aussi dans le menu de l’écran.">
      <GosComboRow key="auto-rotate-correction" title="Corriger le sens" subtitle="Si l’image n’est pas droite une fois l’ordinateur tourné."
        choices="Aucune correction|Un quart de tour à gauche|Un demi-tour|Un quart de tour à droite" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Écrans externes">
    <GosSwitchRow key="external-brightness" title="Régler leur luminosité" [subtitle]="screenHelp" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Bulle de volume et de luminosité">
    <GosFeatureRow key="osd-custom" title="Style de g-os" subtitle="S’affiche quand vous réglez le son, le micro ou la luminosité, au clavier ou à la molette.">
      <GosComboRow key="osd-position" title="Position de la bulle"
        choices="Haut centre|Haut gauche|Haut droite|Milieu gauche|Centre|Milieu droite|Bas gauche|Bas centre|Bas droite" />
      <GosSwitchRow key="osd-percent" title="Afficher le pourcentage" />
      <GosSwitchRow key="osd-blur" title="Flou de la bulle" subtitle="Peut solliciter le processeur graphique." />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Notifications">
    <GosComboRow key="notification-position" title="Position à l’écran"
      choices="Haut centre|Haut gauche|Haut droite|Milieu gauche|Centre|Milieu droite|Bas gauche|Bas centre|Bas droite" />
    <GosFeatureRow key="notification-blur" title="Flou des notifications" subtitle="Peut solliciter le processeur graphique.">
      <GosSpinRow key="notification-blur-radius" title="Intensité du flou des notifications" range="4 24 1" />
    </GosFeatureRow>
    <GosFeatureRow key="accessory-battery-alert" title="Batterie faible des accessoires"
      subtitle="Souris, clavier, casque… Prévient une fois, avant l’alerte de GNOME à 20 %.">
      <GosSpinRow key="accessory-battery-level" title="Prévenir à partir de (%)" range="25 60 5" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Aspect des flous" description="Pour tous ceux de g-os : barre, Dock, menus, notifications, fenêtres, boîtes de dialogue, widgets et textes en verre dépoli.">
    <GosComboRow key="glass-tint" title="Teinte du verre" subtitle="La couleur du fond d’écran change avec lui." choices="Aucune|Couleur choisie|Couleur d’accentuation|Couleur du fond d’écran" />
    @if (m().s['glass-tint'] === 1) {
      <g-os-color-row title="Couleur de la teinte" fallback="#3584e4" initial="#3584e4"
        [(value)]="m().s['glass-tint-color']" [sensitive]="m().enabled('glass-tint-color')" />
    }
    <GosSpinRow key="glass-tint-strength" title="Force de la teinte (%)" range="5 80 5" />
    <GosSpinRow key="glass-brightness" title="Luminosité (%)" subtitle="À baisser ou à augmenter si les textes se lisent mal." range="40 160 5" />
    <GosSpinRow key="glass-saturation" title="Vivacité des couleurs (%)" subtitle="0 : en noir et blanc." range="0 200 10" />
    <GosSpinRow key="glass-grain" title="Grain (%)" subtitle="0 : du verre lisse. 100 : le grain discret de GNOME. À partir de 400 : un aspect de papier." range="0 1000 50" />
    <GosFeatureRow key="glass-liquid" title="Verre liquide" subtitle="Les bords déforment ce qui est derrière, comme une vitre épaisse. Demande plus au processeur graphique.">
      <GosSpinRow key="glass-liquid-blur" title="Flou du centre (%)" subtitle="Bas : un verre clair. Haut : un verre dépoli. Les grandes surfaces, comme les fenêtres, en gardent jusqu’à deux fois plus." range="5 100 5" />
      <GosSpinRow key="glass-liquid-strength" title="Déformation (%)" range="0 100 5" />
      <GosSpinRow key="glass-liquid-width" title="Largeur du bord (px)" range="6 40 1" />
      <GosSpinRow key="glass-liquid-shine" title="Reflet (%)" range="0 100 5" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Performances">
    <GosComboRow key="blur-quality" title="Qualité des flous" subtitle="Pour tous ceux de g-os. Plus elle est basse, moins ils demandent au processeur et à la mémoire, et moins souvent ils suivent les vidéos."
      choices="Légère|Équilibrée|Élevée" />
    <GosComboRow key="light-effects" title="Couper les flous" subtitle="Tous ceux de g-os, tant que cela dure. Vos réglages de flou ne changent pas."
      choices="Jamais|En économie d’énergie|En économie d’énergie ou sur batterie" />
    <GosSwitchRow key="game-mode-light" title="Alléger g-os pendant un jeu" subtitle="Dès qu’un jeu utilise GameMode : les flous se coupent, le fond d’écran suivant attend. Tout revient à la fin." />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Réinitialisation">
    <AdwActionRow title="Rétablir les réglages par défaut" subtitle="Tous vos choix seront remplacés.">
      <GosButton label="Rétablir…" (clicked)="confirmReset()" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
