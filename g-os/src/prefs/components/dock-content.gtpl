<AdwPreferencesPage name="dock-content" title="Contenu">
  <AdwPreferencesGroup title="Applications" description="Les favoris se gèrent depuis le menu des applications.">
    <g-os-launcher-icon [m]="m()" target="dock" title="Icône du lanceur d’applications" />
    <GosSwitchRow key="show-running-apps" title="Applications ouvertes" subtitle="En plus des favoris." />
    <GosSwitchRow key="dock-file-progress" title="Progression des copies" [subtitle]="progressHelp" />
    <GosSwitchRow key="dock-current-workspace" title="Limiter à l’espace de travail courant" />
    <g-os-color-row title="Couleur des indicateurs" initial="#ffffff" subtitle="Le point sous les applications ouvertes."
      [(value)]="m().s['dock-running-dot-color']" [sensitive]="m().enabled('dock-running-dot-color')" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Raccourcis et emplacements">
    <GosFeatureRow key="show-dock-shortcuts" title="Raccourcis" subtitle="Choisissez ceux à afficher.">
      <GosSwitchRow key="shortcut-overview" title="Fenêtres et espaces de travail" />
      <GosSwitchRow key="shortcut-desktop" title="Bureau" />
      <GosSwitchRow key="shortcut-files" title="Fichiers" />
      <GosSwitchRow key="shortcut-downloads" title="Téléchargements" />
      <GosSwitchRow key="shortcut-trash" title="Corbeille" />
    </GosFeatureRow>
    <GosSwitchRow key="dock-icons-show-home" title="Dossier personnel" />
    <GosSwitchRow key="dock-icons-show-removable" title="Périphériques USB et amovibles" />
    <GosSwitchRow key="dock-icons-show-network" title="Partages réseau" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Widgets">
    <AdwActionRow title="Widgets du Dock" subtitle="Horloge, météo, lecteur média…" [activatable]="true" (activated)="m().showWidgets('dock')">
      <GtkImage icon-name="go-next-symbolic" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
