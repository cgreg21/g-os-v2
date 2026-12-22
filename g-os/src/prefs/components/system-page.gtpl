<AdwPreferencesPage name="system" title="Système" icon-name="preferences-system-symbolic">
  <g-os-details-toggle [m]="m()" />
  <AdwPreferencesGroup title="Fenêtres">
    <GosSwitchRow key="window-buttons-left" title="Boutons de fenêtre à gauche"
      subtitle="Fermer, réduire, agrandir. Les applications avec leurs propres décorations peuvent ignorer ce réglage." />
    <GosSwitchRow key="window-native-blur-customize" title="Personnaliser le flou natif des fenêtres"
      subtitle="Agit uniquement sur les applications Wayland qui demandent le flou. Ne rend pas les fenêtres transparentes." />
    <GosSpinRow key="window-native-blur-radius" title="Intensité du flou natif des fenêtres" range="4 48 1"
      subtitle="Réglage global du compositeur." />
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="Sélecteur de fenêtres" description="Remplace Alt+Tab par une présentation Cover Flow des fenêtres ouvertes.">
    <GosSwitchRow key="coverflow-enabled" title="Cover Flow des fenêtres avec Alt+Tab" />
    <GosSwitchRow key="coverflow-current-workspace-only" title="Cover Flow limité à l’espace courant" />
    <GosExpanderRow title="Réglages avancés — Sélecteur de fenêtres" subtitle="Durée de transition du sélecteur."
      [expanded]="true" [visible]="m().details.get() || m().s['coverflow-enabled']">
      <GosSpinRow key="coverflow-animation-duration" title="Durée de transition du Cover Flow (ms)" range="0 500 20" />
    </GosExpanderRow>
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="Recherche">
    <GosSwitchRow key="enable-spotlight" title="Recherche avec Super+Espace"
      subtitle="Peut entrer en conflit avec le changement de disposition clavier de GNOME." />
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="Terminal">
    <GosSwitchRow key="drop-terminal-enabled" title="Terminal déroulant avec Super+T"
      subtitle="Descend du haut de l’écran ; le même raccourci le range sans arrêter ce qui y tourne." />
    <GosSwitchRow key="drop-terminal-autohide" title="Ranger le terminal au clic ailleurs"
      subtitle="Aussi quand une autre fenêtre prend le clavier, par exemple avec Alt+Tab." />
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="Maintenance">
    <AdwActionRow title="Réglages de l’extension">
      <GosButton icon-name="edit-undo-symbolic" tooltip-text="Rétablir les réglages par défaut" (clicked)="confirmReset()" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
