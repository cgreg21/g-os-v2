<AdwPreferencesPage name="panel-look" title="Apparence">
  <AdwPreferencesGroup title="Taille et position" description="Les mêmes réglages s’appliquent à la barre de chaque écran.">
    <GosSpinRow key="panel-height" title="Hauteur (px)" range="24 48 1" />
    <GosFeatureRow key="panel-floating" title="Barre flottante" subtitle="Détache la barre des bords de l’écran, comme le Dock.">
      <GosSpinRow key="panel-edge-margin" title="Distance aux bords (px)" range="0 48 1" />
    </GosFeatureRow>
    <AdwExpanderRow title="Marges et espacements" subtitle="À l’intérieur de la barre et entre les boutons.">
      <GosSpinRow key="panel-item-spacing" title="Espace entre les éléments (px)" range="0 24 1" />
      <GosSpinRow key="panel-icon-padding" title="Marge intérieure des boutons (px)" range="0 24 1" />
      <GosSpinRow key="panel-padding-horizontal" title="Marge intérieure horizontale (px)" range="0 32 1" />
      <GosSpinRow key="panel-padding-vertical" title="Marge intérieure verticale (px)" range="0 12 1" />
    </AdwExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Style">
    <GosComboRow key="panel-background-mode" title="Fond" choices="Thème|Transparent|Personnalisé" />
    @if (m().s['panel-background-mode'] === 2) {
      <g-os-color-row title="Couleur du fond" subtitle="Transparence incluse."
        [(value)]="m().s['panel-background-color']" [sensitive]="m().enabled('panel-background-color')" />
    }
    <GosSpinRow key="panel-border-radius" title="Arrondi des coins (px)" range="0 48 1" />
    <GosFeatureRow key="panel-show-border" title="Bordure" subtitle="Couleur et épaisseur.">
      <g-os-color-row title="Couleur de la bordure" initial="#ffffff24" subtitle="Un filet blanc discret par défaut."
        [(value)]="m().s['panel-border-color']" [sensitive]="m().enabled('panel-border-color')" />
      <GosSpinRow key="panel-border-width" title="Épaisseur de la bordure (px)" range="1 6 1" />
    </GosFeatureRow>
    <GosFeatureRow key="panel-blur" title="Flou de l’arrière-plan" subtitle="Peut solliciter le processeur graphique.">
      <GosSpinRow key="panel-blur-radius" title="Intensité du flou" range="4 24 1" />
    </GosFeatureRow>
    <GosFeatureRow key="panel-fade-blur" title="Flou progressif" subtitle="Derrière la barre, le fond d’écran devient flou en allant vers le bord.">
      <GosSpinRow key="panel-fade-blur-radius" title="Intensité au bord de l’écran" range="6 60 2" />
      <GosSpinRow key="panel-fade-blur-reach" title="Étendue au-delà de la barre (px)" range="0 300 10" />
    </GosFeatureRow>
    <GosFeatureRow key="menu-blur" title="Flou des menus" subtitle="Peut solliciter le processeur graphique.">
      <GosSpinRow key="menu-blur-radius" title="Intensité du flou des menus" range="4 24 1" />
    </GosFeatureRow>
    <GosSwitchRow key="panel-shadow" title="Ombre sous la barre" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Textes et icônes">
    <g-os-font-row title="Police" subtitle="Celle du thème si aucune n’est choisie."
      [(value)]="m().s['panel-font']" [sensitive]="m().enabled('panel-font')" />
    <GosSpinRow key="panel-text-scale" title="Taille du texte (%)" range="50 100 5"
      subtitle="100 % suit la hauteur de la barre." />
    <GosSwitchRow key="panel-text-shadow" title="Ombre sous les textes" />
    <GosSwitchRow key="panel-icons-shadow" title="Ombre sous les icônes" />
  </AdwPreferencesGroup>
</AdwPreferencesPage>
