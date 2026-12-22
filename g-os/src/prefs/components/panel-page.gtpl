<AdwPreferencesPage name="panel" title="Barre" icon-name="view-more-symbolic">
  <g-os-details-toggle [m]="m()" />

  <AdwPreferencesGroup title="Apparence de la barre" description="La même configuration est appliquée à la barre supérieure de chaque écran.">
    <GosComboRow key="panel-background-mode" title="Fond de la barre" choices="Thème|Transparent|Personnalisé" />
    <g-os-color-row title="Couleur du fond de la barre"
      subtitle="Pour le fond Personnalisé. Transparence incluse."
      [(value)]="m().s['panel-background-color']" [sensitive]="m().enabled('panel-background-color')" />
    <GosSwitchRow key="panel-blur" title="Flouter l’arrière-plan de la barre supérieure" />
    <GosSwitchRow key="menu-blur" title="Flouter l’arrière-plan des menus" />
    <GosSpinRow key="panel-height" title="Hauteur de la barre (px)" range="24 48 1" />
    <GosSpinRow key="panel-text-scale" title="Taille du texte de la barre (%)" range="50 100 5"
      subtitle="100 % suit la hauteur de la barre ; les icônes restent inchangées." />
    <g-os-font-row title="Police de la barre" subtitle="Police du thème si aucune n’est choisie. La taille reste réglée ci-dessus."
      [(value)]="m().s['panel-font']" [sensitive]="m().enabled('panel-font')" />
    <GosSwitchRow key="panel-icons-shadow" title="Ombre sous les icônes de la barre" />
    <GosSwitchRow key="panel-text-shadow" title="Ombre sous les textes de la barre" />
    <GosSwitchRow key="panel-show-border" title="Afficher la bordure de la barre" />
    <g-os-color-row title="Couleur de la bordure de la barre" initial="#ffffff24"
      subtitle="Transparence incluse. Un filet blanc discret par défaut."
      [(value)]="m().s['panel-border-color']" [sensitive]="m().enabled('panel-border-color')" />
    <GosSpinRow key="panel-border-width" title="Épaisseur de la bordure de la barre (px)" range="1 6 1" />
    <GosSwitchRow key="panel-shadow" title="Ombre sous la barre supérieure" />
    <GosSwitchRow key="panel-floating" title="Barre flottante" subtitle="Détache la barre des bords de l’écran, comme le Dock." />
    <GosSpinRow key="panel-edge-margin" title="Distance de la barre aux bords (px)" range="0 48 1" />
    <GosSpinRow key="panel-border-radius" title="Rayon des coins de la barre (px)" range="0 48 1" />
    <AdwExpanderRow title="Réglages avancés — Apparence de la barre" subtitle="Marges, espacement des boutons et intensité du flou."
      [expanded]="true" [visible]="m().details.get() || m().s['panel-blur'] || m().s['menu-blur']">
      <GosSpinRow key="panel-blur-radius" title="Intensité du flou de la barre supérieure" range="4 24 1" [subtitle]="blurNote"
        [visible]="m().details.get() || m().s['panel-blur']" />
      <GosSpinRow key="menu-blur-radius" title="Intensité du flou des menus" range="4 24 1" [subtitle]="blurNote"
        [visible]="m().details.get() || m().s['menu-blur']" />
      <GosSpinRow key="panel-padding-horizontal" title="Marge intérieure horizontale (px)" range="0 32 1" [visible]="m().details.get()" />
      <GosSpinRow key="panel-padding-vertical" title="Marge intérieure verticale (px)" range="0 12 1" [visible]="m().details.get()" />
      <GosSpinRow key="panel-icon-padding" title="Marge intérieure des boutons (px)" range="0 24 1" [visible]="m().details.get()" />
      <GosSpinRow key="panel-item-spacing" title="Espacement entre les éléments (px)" range="0 24 1" [visible]="m().details.get()" />
    </AdwExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Date et heure" description="Choisissez un format prêt à utiliser ou créez le vôtre avec un aperçu.">
    <GosSwitchRow key="panel-show-clock" title="Afficher l’horloge" />
    <g-os-clock-format [m]="m()" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Applications et recherche">
    <g-os-launcher-icon [m]="m()" target="panel" title="Icône de la topbar" />
    <GosSwitchRow key="show-active-app" title="Afficher le nom de l’application active" />
    <GosSwitchRow key="panel-show-search" title="Afficher le bouton de recherche" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Menu global" description="Affiche les menus des applications compatibles dans la barre supérieure.">
    <GosSwitchRow key="global-menu-enabled" title="Afficher le menu global des applications compatibles" />
    <AdwExpanderRow title="Réglages avancés — Menu global" subtitle="Compatibilité avec les applications X11 et XWayland."
      [expanded]="true" [visible]="m().details.get()">
      <GosSwitchRow key="global-menu-dbus-enabled" title="DBusMenu pour les applications X11 / XWayland" />
    </AdwExpanderRow>
  </AdwPreferencesGroup>

  @for (group of groups; track group.title) {
    <AdwPreferencesGroup [title]="group.title" [description]="group.description">
      @for (row of group.switches; track row.key) {
        <AdwSwitchRow [title]="row.title" [(active)]="m().s[row.key]" [sensitive]="m().enabled(row.key)" />
      }
      @for (indicator of indicators(group.id); track indicator.id) {
        <AdwSwitchRow [title]="indicator.title" [(active)]="m().s['panel-show-' + indicator.id]"
          [sensitive]="m().enabled('panel-show-' + indicator.id)" />
      }
      @if (group.id === 'notifications') {
        <GosComboRow key="notification-position" title="Position des notifications GNOME"
          choices="Haut centre|Haut gauche|Haut droite|Milieu gauche|Centre|Milieu droite|Bas gauche|Bas centre|Bas droite" />
        <AdwExpanderRow title="Réglages avancés — Notifications" subtitle="Intensité du flou des bannières."
          [expanded]="true" [visible]="m().details.get() || m().s['notification-blur']">
          <GosSpinRow key="notification-blur-radius" title="Intensité du flou des notifications" range="4 24 1" [subtitle]="blurNote" />
        </AdwExpanderRow>
      }
      @if (group.id === 'tools') {
        <AdwActionRow title="Un même minuteur, plusieurs vues"
          subtitle="Le minuteur de la barre est partagé par défaut avec les widgets. Choisissez une source indépendante dans la configuration du widget si nécessaire." />
      }
      @if (group.id === 'weather') {
        <g-os-weather-location [m]="m()" />
      }
    </AdwPreferencesGroup>
  }

  <g-os-panel-collapse [m]="m()" />
  <g-os-background-apps [m]="m()" />
</AdwPreferencesPage>
