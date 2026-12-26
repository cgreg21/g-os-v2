<AdwPreferencesPage name="dock-look" title="Apparence">
  <AdwPreferencesGroup>
    <GosSwitchRow key="show-dock" title="Afficher le Dock" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Taille et position">
    <GosComboRow key="dock-position" title="Position" choices="En bas|À gauche|À droite" />
    <GosSpinRow key="icon-size" title="Taille des icônes (px)" range="24 64 1"
      subtitle="Réduite automatiquement quand le Dock n’a plus la place de tout afficher." />
    <AdwExpanderRow title="Marges et espacements" subtitle="Distance aux bords et entre les icônes.">
      <GosSpinRow key="dock-edge-margin" title="Distance au bord de l’écran (px)" range="0 48 1" />
      <GosSpinRow key="dock-window-margin" title="Distance aux fenêtres (px)" range="0 48 1"
        subtitle="Avec « Réserver la place du Dock »." />
      <GosSpinRow key="dock-item-spacing" title="Espace entre les icônes (px)" range="0 20 1" />
      <GosSpinRow key="dock-icon-padding" title="Marge autour de chaque icône (px)" range="0 12 1" />
      <GosSpinRow key="dock-padding-horizontal" title="Marge intérieure gauche et droite (px)" range="0 48 1" />
      <GosSpinRow key="dock-padding-top" title="Marge intérieure haute (px)" range="0 48 1" />
      <GosSpinRow key="dock-padding-bottom" title="Marge intérieure basse (px)" range="0 48 1" />
    </AdwExpanderRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Style">
    <GosComboRow key="dock-background-mode" title="Fond" choices="Thème|Transparent|Personnalisé" />
    @if (m().s['dock-background-mode'] === 2) {
      <g-os-color-row title="Couleur du fond" subtitle="Transparence incluse."
        [(value)]="m().s['dock-background-color']" [sensitive]="m().enabled('dock-background-color')" />
    }
    <GosSpinRow key="dock-border-radius" title="Arrondi des coins (px)" range="0 48 1" />
    <GosFeatureRow key="dock-show-border" title="Bordure" subtitle="Couleur et épaisseur.">
      <g-os-color-row title="Couleur de la bordure" initial="#ffffff24" subtitle="Un filet blanc discret par défaut."
        [(value)]="m().s['dock-border-color']" [sensitive]="m().enabled('dock-border-color')" />
      <GosSpinRow key="dock-border-width" title="Épaisseur de la bordure (px)" range="1 6 1" />
    </GosFeatureRow>
    <GosFeatureRow key="dock-blur" title="Flou de l’arrière-plan" subtitle="Peut solliciter le processeur graphique.">
      <GosSpinRow key="dock-blur-radius" title="Intensité du flou" range="4 24 1" />
    </GosFeatureRow>
    <GosFeatureRow key="dock-fade-blur" title="Flou progressif" subtitle="Derrière le Dock, le fond d’écran devient flou en allant vers le bord.">
      <GosSpinRow key="dock-fade-blur-radius" title="Intensité au bord de l’écran" range="6 60 2" />
      <GosSpinRow key="dock-fade-blur-reach" title="Étendue au-delà du Dock (px)" range="0 300 10" />
    </GosFeatureRow>
    <GosSwitchRow key="dock-show-shadow" title="Ombre du Dock" />
    <GosSwitchRow key="dock-icons-shadow" title="Ombre sous les icônes" />
    <GosSwitchRow key="dock-text-shadow" title="Ombre sous les textes" subtitle="Les noms dans les piles." />
  </AdwPreferencesGroup>
</AdwPreferencesPage>
