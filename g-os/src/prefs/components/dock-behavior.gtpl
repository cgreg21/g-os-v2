<AdwPreferencesPage name="dock-behavior" title="Comportement">
  <AdwPreferencesGroup title="Fenêtres et masquage">
    <GosSwitchRow key="reserve-dock-space" title="Réserver la place du Dock"
      subtitle="Les fenêtres ne passent plus sous le Dock." />
    <GosFeatureRow key="dock-maximize-slide" title="Coller le Dock au bord"
      subtitle="Quand une fenêtre agrandie le touche. Avec « Réserver la place du Dock ».">
      <GosSpinRow key="dock-maximize-slide-duration" title="Durée du glissement au bord (ms)" range="100 800 20" />
    </GosFeatureRow>
    <GosFeatureRow key="dock-autohide" title="Masquer automatiquement" subtitle="Le Dock revient quand le pointeur touche le bord.">
      <GosSpinRow key="dock-hide-delay" title="Délai avant masquage (ms)" range="100 2000 50" />
    </GosFeatureRow>
    <GosSwitchRow key="dock-hide-when-covered" title="Masquer sous les fenêtres"
      subtitle="Seulement quand une fenêtre recouvre le Dock." />
    <AdwExpanderRow title="Animation de masquage" subtitle="Vitesse et progression du glissement.">
      <GosSpinRow key="dock-slide-duration" title="Durée du masquage et de l’apparition (ms)" range="0 1000 20" />
      <GosComboRow key="dock-slide-curve" title="Progression du glissement" choices="Automatique|Linéaire|Progressive|Vive" />
    </AdwExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Au survol d’une icône">
    <GosFeatureRow key="dock-window-previews" title="Aperçu des fenêtres" subtitle="Après un court délai, réglable.">
      <GosSpinRow key="dock-window-preview-delay" title="Délai avant l’aperçu (ms)" range="100 3000 50" />
    </GosFeatureRow>
    <GosFeatureRow key="dock-hover-highlight" title="Fond arrondi" subtitle="Un fond translucide sous l’icône, comme dans GNOME.">
      <GosSpinRow key="dock-hover-highlight-opacity" title="Opacité du fond (%)" range="0 100 5" />
      <GosSpinRow key="dock-hover-highlight-radius" title="Arrondi du fond (px)" range="0 24 1" />
    </GosFeatureRow>
    <GosComboRow key="dock-hover-animation" title="Animation" choices="Aucune|Agrandir|Soulever|Rebond|Magnification" />
    <AdwExpanderRow title="Réglages de l’animation" subtitle="Durée et ampleur." [visible]="m().s['dock-hover-animation'] !== 0">
      <GosSpinRow key="dock-hover-duration" title="Durée de l’animation (ms)" range="50 1000 10" />
      <GosSpinRow key="dock-hover-strength" title="Intensité de l’animation (%)" range="25 100 5"
        [visible]="m().s['dock-hover-animation'] !== 4" />
      <GosSpinRow key="dock-magnify-max" title="Agrandissement maximal (%)" range="100 400 10"
        [visible]="m().s['dock-hover-animation'] === 4" />
      <GosSpinRow key="dock-magnify-icons" title="Icônes agrandies de chaque côté" range="1 8 1"
        [visible]="m().s['dock-hover-animation'] === 4" />
    </AdwExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Au clic">
    <GosSwitchRow key="dock-cycle-windows" title="Parcourir les fenêtres de l’application active" />
    <GosFeatureRow key="dock-launch-animation" title="Animation de lancement" subtitle="Type, durée et intensité.">
      <GosComboRow key="dock-launch-mode" title="Type d’animation" subtitle="Automatique : selon l’animation au survol."
        choices="Automatique|Rebond|Animation GNOME" />
      <GosSpinRow key="dock-launch-duration" title="Durée du rebond (ms)" range="100 2000 20" />
      <GosSpinRow key="dock-launch-strength" title="Intensité du rebond (%)" range="25 100 5" />
    </GosFeatureRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
