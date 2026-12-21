<AdwPreferencesPage name="desktop" title="Bureau" icon-name="preferences-desktop-wallpaper-symbolic">
  <g-os-details-toggle [m]="m()" />
  <AdwPreferencesGroup title="Icônes du bureau">
    <GosSwitchRow key="desktop-icons-show-folder" title="Contenu du dossier Bureau du système" />
    <GosSwitchRow key="desktop-icons-show-home" title="Dossier personnel" />
    <GosSwitchRow key="desktop-icons-show-removable" title="Périphériques USB et amovibles" />
    <GosSwitchRow key="desktop-icons-show-network" title="Partages réseau" />
    <GosSpinRow key="desktop-icons-size" title="Taille des icônes (px)" range="24 96 4" />
    <GosSwitchRow key="desktop-icons-shadow" title="Ombre sous les icônes" />
    <GosSwitchRow key="desktop-icons-label-shadow" title="Ombre sous les textes des icônes" />
    <GosComboRow key="desktop-icons-alignment" title="Alignement automatique" choices="Gauche, depuis le haut|Droite, depuis le haut|Libre" />
    <GosComboRow key="desktop-icons-label-position" title="Position des libellés" choices="À gauche|À droite|En bas" />
    <GosExpanderRow title="Réglages avancés — Icônes du bureau" subtitle="Espacement de la grille des icônes."
      [expanded]="true" [visible]="m().details.get()">
      <GosSpinRow key="desktop-icons-grid-size" title="Largeur minimale des cellules d’icônes (px)" range="64 256 8"
        subtitle="Alignées sur la grille des widgets, sans recouvrir les widgets." />
    </GosExpanderRow>
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="Organiser le bureau">
    <AdwActionRow title="Déplacer les icônes et les widgets"
      subtitle="Activez « Modifier la disposition » dans le menu du bureau, Applications ou le lanceur du Dock. Le mode est commun aux écrans et respecte les widgets verrouillés." />
  </AdwPreferencesGroup>
</AdwPreferencesPage>
