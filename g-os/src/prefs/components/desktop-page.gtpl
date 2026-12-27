<AdwPreferencesPage name="desktop-page" title="Bureau">
  <AdwPreferencesGroup title="Icônes affichées">
    <GosSwitchRow key="desktop-icons-show-folder" title="Contenu du dossier Bureau" />
    <GosSwitchRow key="desktop-icons-show-home" title="Dossier personnel" />
    <GosSwitchRow key="desktop-icons-show-removable" title="Périphériques USB et amovibles" />
    <GosSwitchRow key="desktop-icons-show-network" title="Partages réseau" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Apparence des icônes">
    <GosSpinRow key="desktop-icons-size" title="Taille des icônes (px)" range="24 96 4" />
    <GosComboRow key="desktop-icons-label-position" title="Position du nom" choices="À gauche|À droite|En bas" />
    <GosSwitchRow key="desktop-icons-shadow" title="Ombre sous les icônes" />
    <GosSwitchRow key="desktop-icons-label-shadow" title="Ombre sous les noms" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Disposition"
    description="Pour déplacer les icônes et les widgets, activez « Modifier la disposition » dans le menu du bureau.">
    <GosComboRow key="desktop-icons-alignment" title="Alignement" choices="Gauche, depuis le haut|Droite, depuis le haut|Libre" />
    <GosSpinRow key="desktop-icons-grid-size" title="Largeur d’une case (px)" range="64 256 8"
      subtitle="Les cases suivent la grille des widgets, sans les recouvrir." />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Style et couleurs">
    <GosFeatureRow key="theme-auto" title="Changer de style selon l’heure"
      subtitle="Clair le jour, sombre la nuit. Un style choisi à la main reste jusqu’au prochain changement.">
      <GosComboRow key="theme-auto-mode" title="Passer au sombre" choices="Avec le soleil|À heures fixes" />
      @if (m().s['theme-auto-mode'] === 0) {
        <g-os-weather-location [m]="m()" use="La ville, celle de la météo, est envoyée une seule fois pour trouver où elle est. Le soleil est ensuite calculé ici." />
      } @else {
        <g-os-time-row [m]="m()" setting="theme-dark-from" title="Sombre à partir de" />
        <g-os-time-row [m]="m()" setting="theme-dark-to" title="Clair à partir de" />
      }
      <GosSwitchRow key="theme-auto-themes" title="Changer aussi les thèmes" subtitle="Prend la version claire ou sombre de vos thèmes GTK et GNOME Shell, si elle est installée." />
    </GosFeatureRow>
    @for (picture of pictures; track picture.key) {
      <AdwActionRow [title]="picture.title" [subtitle]="pictureName(picture.key)" [activatable]="true" [sensitive]="!m().s['wallpaper-enabled']"
        (activated)="choosePicture(picture.key)">
        @if (preview(picture.key); as texture) {
          <GosPreviewPicture slot="prefix" [paintable]="texture" />
        }
        <GtkImage icon-name="folder-open-symbolic" />
      </AdwActionRow>
    }
    <GosSwitchRow key="accent-auto" title="Couleur d’accent selon le fond d’écran"
      subtitle="Prend la plus proche des neuf couleurs de GNOME. La vôtre revient quand l’option est coupée." />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Fond d’écran animé">
    <GosFeatureRow key="wallpaper-live" title="Donner vie au fond d’écran"
      subtitle="Les parties vives de votre image ondulent, le reste ne bouge pas. En pause derrière une fenêtre agrandie, dans la vue d’ensemble, pendant un jeu et en économie d’énergie.">
      <GosSpinRow key="wallpaper-live-strength" title="Ampleur du mouvement (%)" range="10 100 5" />
      <GosSpinRow key="wallpaper-live-speed" title="Vitesse" subtitle="50 : vitesse normale." range="10 100 5" />
      <GosSwitchRow key="wallpaper-live-embers" title="Braises" subtitle="De petits points lumineux montent, de la couleur principale de l’image." />
      <GosComboRow key="wallpaper-live-rate" title="Fluidité" subtitle="Plus d’images demandent plus au processeur graphique." choices="Économe (15 images par seconde)|Équilibrée (20)|Fluide (30)" />
      <GosSwitchRow key="wallpaper-live-battery" title="Continuer sur batterie" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Fonds d’écran tournants">
    <GosFeatureRow key="wallpaper-enabled" title="Changer de fond d’écran régulièrement"
      subtitle="Prend les images d’un dossier. Votre fond actuel revient quand l’option est coupée.">
      <AdwActionRow title="Dossier des images" [subtitle]="folderName()" [activatable]="true" [sensitive]="m().enabled('wallpaper-folder')" (activated)="chooseFolder()">
        <GtkImage icon-name="folder-open-symbolic" />
      </AdwActionRow>
      <GosComboRow key="wallpaper-interval" title="Changer" choices="Tous les quarts d’heure|Toutes les heures|Chaque jour|Chaque semaine" />
      <GosSwitchRow key="wallpaper-shuffled" title="Dans le désordre" subtitle="Sinon, dans l’ordre des noms de fichier." />
      <AdwActionRow title="Passer à l’image suivante" [activatable]="true" [sensitive]="m().enabled('wallpaper-period') && m().s['wallpaper-folder'] !== ''"
        (activated)="nextWallpaper()">
        <GtkImage icon-name="media-skip-forward-symbolic" />
      </AdwActionRow>
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Widgets">
    <AdwActionRow title="Widgets du bureau" subtitle="Les ajouter, les configurer ou les supprimer." [activatable]="true" (activated)="m().showWidgets('desktop')">
      <GtkImage icon-name="go-next-symbolic" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
