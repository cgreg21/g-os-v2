<AdwPreferencesPage name="dock" title="Dock" icon-name="preferences-desktop-display-symbolic">
  <g-os-details-toggle [m]="m()" />

  <AdwPreferencesGroup title="Apparence du Dock" description="Choisissez son emplacement, la taille des icônes et son fond.">
    <g-os-launcher-icon [m]="m()" target="dock" title="Icône des applications du Dock" />
    <GosSwitchRow key="show-dock" title="Afficher le Dock" />
    <GosSwitchRow key="dock-show-border" title="Afficher la bordure du Dock" />
    <g-os-color-row title="Couleur de la bordure du Dock" initial="#ffffff24"
      subtitle="Transparence incluse. Un filet blanc discret par défaut."
      [(value)]="m().s['dock-border-color']" [sensitive]="m().enabled('dock-border-color')" />
    <GosSpinRow key="dock-border-width" title="Épaisseur de la bordure du Dock (px)" range="1 6 1" />
    <GosSwitchRow key="dock-show-shadow" title="Afficher l’ombre du Dock" />
    <GosSwitchRow key="dock-icons-shadow" title="Ombre sous les icônes du Dock" />
    <GosSwitchRow key="dock-blur" title="Flouter l’arrière-plan du Dock" />
    <GosComboRow key="dock-position" title="Position du Dock" choices="En bas|À gauche|À droite" />
    <GosSpinRow key="icon-size" title="Taille des icônes (px)" range="24 64 1"
      subtitle="Réduite automatiquement quand le Dock n’a plus la place de tout afficher." />
    <GosComboRow key="dock-background-mode" title="Fond du Dock" choices="Thème|Transparent|Personnalisé" />
    <g-os-color-row title="Couleur du fond du Dock"
      subtitle="Pour le fond Personnalisé. Transparence incluse."
      [(value)]="m().s['dock-background-color']" [sensitive]="m().enabled('dock-background-color')" />
    <GosExpanderRow title="Réglages avancés — Apparence du Dock" subtitle="Espacements, arrondis et intensité du flou."
      [expanded]="true" [visible]="m().details.get() || m().s['dock-blur']">
      <GosSpinRow key="dock-blur-radius" title="Intensité du flou du Dock" range="4 24 1"
        subtitle="Le flou dynamique peut solliciter le processeur graphique." [visible]="m().details.get() || m().s['dock-blur']" />
      <GosSpinRow key="dock-icon-padding" title="Marge des icônes (px)" range="0 12 1" [visible]="m().details.get()" />
      <GosSpinRow key="dock-border-radius" title="Rayon des coins du Dock (px)" range="0 48 1" [visible]="m().details.get()" />
      <GosSpinRow key="dock-edge-margin" title="Distance au bord de l’écran (px)" range="0 48 1" [visible]="m().details.get()" />
      <GosSpinRow key="dock-window-margin" title="Distance entre le Dock et les fenêtres (px)" range="0 48 1" [visible]="m().details.get()" />
      <GosSpinRow key="dock-item-spacing" title="Espacement des éléments (px)" range="0 20 1" [visible]="m().details.get()" />
      <GosSpinRow key="dock-padding-horizontal" title="Marge intérieure gauche et droite (px)" range="0 48 1" [visible]="m().details.get()" />
      <GosSpinRow key="dock-padding-top" title="Marge intérieure haute du Dock (px)" range="0 48 1" [visible]="m().details.get()" />
      <GosSpinRow key="dock-padding-bottom" title="Marge intérieure basse du Dock (px)" range="0 48 1" [visible]="m().details.get()" />
    </GosExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Visibilité du Dock" description="Décidez quand le Dock reste visible et comment les fenêtres partagent son espace.">
    <GosSwitchRow key="reserve-dock-space" title="Empêcher les fenêtres de passer sous le Dock" />
    <GosSwitchRow key="dock-autohide" title="Masquer automatiquement le Dock" />
    <GosSwitchRow key="dock-hide-when-covered" title="Masquer le Dock sous les fenêtres" />
    <GosSwitchRow key="dock-maximize-slide" title="Coller le Dock au bord quand une fenêtre est maximisée ou accolée à ce bord" />
    <GosExpanderRow title="Réglages avancés — Visibilité du Dock" subtitle="Délais et transitions de masquage."
      [expanded]="true" [visible]="m().details.get() || sliding()">
      <GosComboRow key="dock-slide-curve" title="Progression du glissement" choices="Automatique|Linéaire|Progressive|Vive"
        [visible]="m().details.get() || sliding()" />
      <GosSpinRow key="dock-slide-duration" title="Durée du masquage et de l’apparition (ms)" range="0 1000 20"
        [visible]="m().details.get() || sliding()" />
      <GosSpinRow key="dock-hide-delay" title="Délai de masquage (ms)" range="100 2000 50" [visible]="m().details.get() || m().s['dock-autohide']" />
      <GosSpinRow key="dock-maximize-slide-duration" title="Durée du glissement au bord (ms)" range="100 800 20"
        [visible]="m().details.get() || m().s['dock-maximize-slide']" />
    </GosExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Applications dans le Dock"
    description="Les favoris se gèrent depuis le menu des applications ; les options ci-dessous concernent les applications ouvertes.">
    <GosSwitchRow key="show-running-apps" title="Afficher les applications ouvertes" />
    <GosSwitchRow key="dock-current-workspace" title="Limiter les applications ouvertes à l’espace courant" />
    <g-os-color-row title="Couleur des indicateurs d’applications ouvertes" initial="#ffffff"
      subtitle="Le point sous les applications et les groupes. Celle du thème par défaut."
      [(value)]="m().s['dock-running-dot-color']" [sensitive]="m().enabled('dock-running-dot-color')" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Fenêtres des applications" description="Choisissez les actions au clic et au survol des applications du Dock.">
    <GosSwitchRow key="dock-window-previews" title="Aperçus des fenêtres au survol" />
    <GosSwitchRow key="dock-cycle-windows" title="Parcourir les fenêtres de l’application active au clic" />
    <GosExpanderRow title="Réglages avancés — Fenêtres des applications" subtitle="Délai avant les aperçus."
      [expanded]="true" [visible]="m().details.get() || m().s['dock-window-previews']">
      <GosSpinRow key="dock-window-preview-delay" title="Délai des aperçus de fenêtres (ms)" range="100 3000 50" />
    </GosExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Style au survol">
    <GosSwitchRow key="dock-hover-highlight" title="Fond arrondi au survol" subtitle="Un fond translucide sous l’icône survolée, comme dans GNOME." />
    <GosSpinRow key="dock-hover-highlight-opacity" title="Opacité du fond (%)" range="0 100 5"
      [visible]="m().details.get() || m().s['dock-hover-highlight'] === true" />
    <GosSpinRow key="dock-hover-highlight-radius" title="Rayon du fond (px)" range="0 24 1"
      [visible]="m().details.get() || m().s['dock-hover-highlight'] === true" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Animations au survol">
    <GosComboRow key="dock-hover-animation" title="Animation au survol" choices="Aucune|Agrandir|Soulever|Rebond|Magnification" />
    <GosExpanderRow title="Réglages avancés — Animations au survol" subtitle="Durée, intensité et étendue de l’agrandissement."
      [expanded]="true" [visible]="m().details.get() || m().s['dock-hover-animation'] !== 0">
      <GosSpinRow key="dock-magnify-icons" title="Icônes agrandies de chaque côté" range="1 8 1"
        [visible]="m().details.get() || m().s['dock-hover-animation'] === 4" />
      <GosSpinRow key="dock-magnify-max" title="Agrandissement maximal (%)" range="100 400 10"
        [visible]="m().details.get() || m().s['dock-hover-animation'] === 4" />
      <GosSpinRow key="dock-hover-duration" title="Durée du survol (ms)" range="50 1000 10" />
      <GosSpinRow key="dock-hover-strength" title="Intensité du survol (%)" range="25 100 5" />
    </GosExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Lancement des applications">
    <GosSwitchRow key="dock-launch-animation" title="Animer le lancement des applications" />
    <GosComboRow key="dock-launch-mode" title="Animation au lancement" subtitle="Automatique : choisie selon le survol de l’application." choices="Automatique|Rebond|Animation GNOME"
      [visible]="m().details.get() || m().s['dock-launch-animation']" />
    <GosExpanderRow title="Réglages avancés — Lancement des applications" subtitle="Durée et intensité du rebond."
      [expanded]="true" [visible]="m().details.get() || m().s['dock-launch-animation']">
      <GosSpinRow key="dock-launch-duration" title="Durée du rebond au lancement (ms)" range="100 2000 20" />
      <GosSpinRow key="dock-launch-strength" title="Intensité du rebond au lancement (%)" range="25 100 5" />
    </GosExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Raccourcis du Dock">
    <GosSwitchRow key="show-dock-shortcuts" title="Afficher les raccourcis du Dock" />
    <GosSwitchRow key="shortcut-overview" title="Fenêtres et espaces de travail" />
    <GosSwitchRow key="shortcut-desktop" title="Bureau" />
    <GosSwitchRow key="shortcut-files" title="Fichiers" />
    <GosSwitchRow key="shortcut-downloads" title="Téléchargements" />
    <GosSwitchRow key="shortcut-trash" title="Corbeille" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Emplacements du Dock">
    <GosSwitchRow key="dock-icons-show-home" title="Dossier personnel" />
    <GosSwitchRow key="dock-icons-show-removable" title="Périphériques USB et amovibles" />
    <GosSwitchRow key="dock-icons-show-network" title="Partages réseau" />
  </AdwPreferencesGroup>
</AdwPreferencesPage>
