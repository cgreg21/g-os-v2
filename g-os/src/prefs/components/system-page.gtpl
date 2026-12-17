<AdwPreferencesPage name="system" title="Système" icon-name="preferences-system-symbolic">
  <g-os-details-toggle [m]="m()" />
  <AdwPreferencesGroup title="Fenêtres">
    <GosSwitchRow key="window-buttons-left" title="Boutons de fenêtre à gauche"
      subtitle="Fermer, réduire, agrandir. Les applications avec leurs propres décorations peuvent ignorer ce réglage." />
    <GosSwitchRow key="window-blur" title="Flouter les fenêtres translucides (expérimental)"
      subtitle="Opacité inchangée. Suspendu pendant certaines animations, sur les écrans pivotés ou à une échelle autre que 100 % ou 125 %. Le flou natif peut se superposer." />
    <GosSpinRow key="window-blur-radius" title="Intensité du flou des fenêtres" range="4 24 1"
      subtitle="Peut augmenter la charge graphique ; sans effet visible sur les fenêtres opaques." />
    <GosSwitchRow key="window-native-blur-customize" title="Personnaliser le flou natif des fenêtres"
      subtitle="GNOME 51 : agit uniquement sur les applications Wayland qui demandent le flou. Ne rend pas les fenêtres transparentes." />
    <GosSpinRow key="window-native-blur-radius" title="Intensité du flou natif des fenêtres" range="4 48 1"
      subtitle="Réglage global du compositeur ; indisponible sur GNOME 50." />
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
  <AdwPreferencesGroup title="Maintenance">
    <AdwActionRow title="Réglages de l’extension">
      <GosButton icon-name="edit-undo-symbolic" tooltip-text="Rétablir les réglages par défaut" (clicked)="confirmReset()" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
