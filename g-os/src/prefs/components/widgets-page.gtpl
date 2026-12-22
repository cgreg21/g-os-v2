<AdwPreferencesPage name="widgets-page" title="Widgets">
  <AdwPreferencesGroup title="Mes widgets" description="Ajoutez, configurez ou retirez des widgets.">
    <AdwActionRow title="Widgets du bureau" subtitle="Choisis écran par écran." [activatable]="true" (activated)="m().openWidgetManager('desktop')">
      <GtkImage icon-name="go-next-symbolic" />
    </AdwActionRow>
    <AdwActionRow title="Widgets du Dock" [activatable]="true" (activated)="m().openWidgetManager('dock')">
      <GtkImage icon-name="go-next-symbolic" />
    </AdwActionRow>
    <AdwActionRow title="Widgets de la barre supérieure" subtitle="Choisis écran par écran." [activatable]="true" (activated)="m().openWidgetManager('topbar')">
      <GtkImage icon-name="go-next-symbolic" />
    </AdwActionRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Flou de l’arrière-plan" description="Peut solliciter le processeur graphique.">
    <GosFeatureRow key="desktop-widget-blur" title="Flou des widgets du bureau" subtitle="Les fonds opaques restent opaques.">
      <GosSpinRow key="desktop-widget-blur-radius" title="Intensité du flou des widgets" range="4 24 1" />
    </GosFeatureRow>
    <GosFeatureRow key="gallery-blur" title="Flou de la galerie de widgets">
      <GosSpinRow key="gallery-blur-radius" title="Intensité du flou de la galerie" range="4 48 1" />
    </GosFeatureRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
