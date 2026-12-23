<AdwPreferencesPage name="system-page" title="Système">
  <AdwPreferencesGroup title="Raccourcis clavier">
    <GosFeatureRow key="shortcuts-help-enabled" [title]="titled('shortcuts-help')" subtitle="Tous les raccourcis de g-os et de GNOME, sur un seul écran.">
      <g-os-shortcut-row [m]="m()" setting="shortcuts-help" />
      <GosSwitchRow key="shortcuts-help-hold" title="Afficher aussi en maintenant Super"
        subtitle="L’aide-mémoire disparaît dès que la touche est relâchée." />
    </GosFeatureRow>
    <GosFeatureRow key="coverflow-enabled" title="Sélecteur de fenêtres — Alt+Tab" subtitle="Présente les fenêtres ouvertes en Cover Flow.">
      <GosSwitchRow key="coverflow-current-workspace-only" title="Limiter à l’espace de travail courant" />
      <GosSpinRow key="coverflow-animation-duration" title="Durée de la transition (ms)" range="0 500 20" />
    </GosFeatureRow>
    <GosFeatureRow key="drop-terminal-enabled" [title]="titled('drop-terminal')"
      subtitle="Descend du haut de l’écran ; le même raccourci le range sans rien arrêter.">
      <g-os-shortcut-row [m]="m()" setting="drop-terminal" />
      <AdwActionRow title="Thème du terminal" [sensitive]="m().enabled('drop-terminal-theme')">
        <g-os-terminal-theme-picker [(theme)]="m().s['drop-terminal-theme']" />
      </AdwActionRow>
      <GosSwitchRow key="drop-terminal-autohide" title="Ranger le terminal quand il perd le focus"
        subtitle="Au clic ailleurs, ou quand une autre fenêtre prend le clavier." />
    </GosFeatureRow>
    <GosFeatureRow key="clipboard-enabled" [title]="titled('clipboard-history')"
      subtitle="Garde les textes et les images copiés, en mémoire jusqu’à la fin de la session.">
      <g-os-shortcut-row [m]="m()" setting="clipboard-history" />
      <GosSwitchRow key="clipboard-paste" title="Coller directement la copie choisie"
        subtitle="Sinon, elle est seulement remise dans le presse-papiers." />
      <GosSpinRow key="clipboard-size" title="Nombre de copies gardées" subtitle="Les copies épinglées s’y ajoutent." range="10 100 5" />
    </GosFeatureRow>
    <GosFeatureRow key="enable-spotlight" [title]="titled('spotlight-search')" subtitle="Ouvre la recherche de GNOME.">
      <g-os-shortcut-row [m]="m()" setting="spotlight-search"
        subtitle="Si GNOME l’utilise déjà, par exemple pour changer de clavier, Ctrl+Alt+Espace le remplace." />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Fenêtres">
    <GosFeatureRow key="tiling-enabled" title="Ranger les fenêtres par zones"
      subtitle="Glissez une fenêtre vers un côté, un coin, le haut ou le bas de l’écran. Tirez ensuite un bord commun pour agrandir l’une et réduire l’autre.">
      <GosSwitchRow key="tiling-assist" title="Compléter l’espace libre" subtitle="Propose les autres fenêtres une fois la première rangée." />
      <GosSpinRow key="tiling-gap" title="Espace entre les fenêtres (px)" range="0 32 1" />
      <g-os-shortcut-row [m]="m()" setting="tiling-left" title="Vers la gauche" subtitle="Plusieurs fois : moitié, tiers, deux tiers." />
      <g-os-shortcut-row [m]="m()" setting="tiling-right" title="Vers la droite" subtitle="Plusieurs fois : moitié, tiers, deux tiers." />
      <g-os-shortcut-row [m]="m()" setting="tiling-up" title="Vers le haut" subtitle="Quart du haut, puis plein écran." />
      <g-os-shortcut-row [m]="m()" setting="tiling-down" title="Vers le bas" subtitle="Quart du bas, puis taille d’origine." />
      <g-os-shortcut-row [m]="m()" setting="tiling-layouts" title="Dispositions enregistrées"
        subtitle="Enregistre les fenêtres, puis les rouvre et les replace, à la demande, au démarrage ou quand vous branchez un écran." />
    </GosFeatureRow>
    <GosSwitchRow key="window-buttons-left" title="Boutons de fenêtre à gauche"
      subtitle="Certaines applications dessinent leurs propres boutons et ignorent ce réglage." />
    <GosFeatureRow key="window-native-blur-customize" title="Régler le flou des fenêtres"
      subtitle="Pour les applications Wayland qui demandent un flou. Ne rend pas les fenêtres transparentes.">
      <GosSpinRow key="window-native-blur-radius" title="Intensité du flou des fenêtres" range="4 48 1" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Notifications">
    <GosComboRow key="notification-position" title="Position à l’écran"
      choices="Haut centre|Haut gauche|Haut droite|Milieu gauche|Centre|Milieu droite|Bas gauche|Bas centre|Bas droite" />
    <GosFeatureRow key="notification-blur" title="Flou des notifications" subtitle="Peut solliciter le processeur graphique.">
      <GosSpinRow key="notification-blur-radius" title="Intensité du flou des notifications" range="4 24 1" />
    </GosFeatureRow>
    <GosFeatureRow key="accessory-battery-alert" title="Batterie faible des accessoires"
      subtitle="Souris, clavier, casque… Prévient une fois, avant l’alerte de GNOME à 20 %.">
      <GosSpinRow key="accessory-battery-level" title="Prévenir à partir de (%)" range="25 60 5" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Réinitialisation">
    <AdwActionRow title="Rétablir les réglages par défaut" subtitle="Tous vos choix seront remplacés.">
      <GosButton label="Rétablir…" (clicked)="confirmReset()" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
