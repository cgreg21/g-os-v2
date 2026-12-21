<AdwPreferencesPage name="widgets" title="Widgets" icon-name="view-grid-symbolic">
  <g-os-details-toggle [m]="m()" />
  <AdwPreferencesGroup title="Widgets du bureau"
    description="Ajoutez et configurez vos widgets par écran dans le gestionnaire. Leur déplacement nécessite le mode « Modifier la disposition ».">
    <AdwActionRow title="Configuration des widgets du bureau" [subtitle]="managerNote">
      <GosButton label="Configurer…" tooltip-text="Configuration des widgets du bureau" (clicked)="m().openWidgetManager('desktop')" />
    </AdwActionRow>
    <GosSwitchRow key="desktop-widget-blur" title="Flouter l’arrière-plan des widgets du bureau" />
    <GosExpanderRow title="Réglages avancés — Widgets du bureau" subtitle="Intensité du flou."
      [expanded]="true" [visible]="m().details.get() || m().s['desktop-widget-blur']">
      <GosSpinRow key="desktop-widget-blur-radius" title="Intensité du flou des widgets du bureau" range="4 24 1"
        subtitle="Les fonds opaques des widgets restent opaques." />
    </GosExpanderRow>
    <GosSwitchRow key="gallery-blur" title="Flouter l’arrière-plan de la galerie de widgets" />
    <GosSpinRow key="gallery-blur-radius" title="Intensité du flou de la galerie" range="4 48 1" />
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="Widgets du Dock">
    <AdwActionRow title="Gestion des widgets du Dock" [subtitle]="managerNote">
      <GosButton label="Configurer…" tooltip-text="Gestion des widgets du Dock" (clicked)="m().openWidgetManager('dock')" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
