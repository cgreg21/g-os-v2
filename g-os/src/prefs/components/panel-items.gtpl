<AdwPreferencesPage name="panel-items" title="Éléments">
  <AdwPreferencesGroup title="Applications">
    <g-os-launcher-icon [m]="m()" target="panel" title="Icône du lanceur d’applications" />
    <GosSwitchRow key="show-active-app" title="Nom de l’application active" />
    <GosFeatureRow key="global-menu-enabled" title="Menu global" subtitle="Les menus de l’application active, dans la barre.">
      <GosSwitchRow key="global-menu-dbus-enabled" title="Applications Qt, Electron et LibreOffice" subtitle="Elles envoient elles-mêmes leur menu." />
      <GosSwitchRow key="global-menu-read-windows" title="Lire les menus des fenêtres" subtitle="Pour les applications GTK 3 et wxWidgets, par l’accessibilité." />
      <GosSwitchRow key="global-menu-hide-in-window" title="Masquer le menu dans la fenêtre" subtitle="Quand il est dans la barre. Applications GTK 3, Qt et LibreOffice." />
      <GosSwitchRow key="global-menu-composed" title="Composer un menu pour les autres" subtitle="Fichier, Édition, Affichage et Fenêtre, avec les raccourcis habituels." />
    </GosFeatureRow>
    <GosSwitchRow key="panel-show-search" title="Recherche" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Date et heure">
    <GosSwitchRow key="panel-show-clock" title="Horloge" />
    <g-os-clock-format [m]="m()" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Réseau et périphériques" description="Les indicateurs liés à une activité, comme le VPN, restent masqués au repos.">
    <GosSwitchRow key="panel-show-wifi" title="Wi-Fi" />
    <GosSwitchRow key="panel-show-bluetooth" title="Bluetooth" />
    <GosSwitchRow key="panel-show-vpn" title="VPN" />
    <GosSwitchRow key="panel-show-drives" title="Périphériques amovibles" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Son et médias">
    <GosSwitchRow key="panel-show-sound" title="Son" subtitle="La molette règle le volume." />
    <GosSwitchRow key="panel-show-microphone" title="Microphone" />
    <GosSwitchRow key="panel-show-media" title="Lecteur média" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Écran et énergie">
    <GosFeatureRow key="panel-show-battery" title="Batterie" subtitle="Avec ou sans pourcentage.">
      <GosSwitchRow key="panel-show-battery-level" title="Pourcentage de batterie" />
    </GosFeatureRow>
    <GosSwitchRow key="panel-show-power-profile" title="Profil énergétique" />
    <GosSwitchRow key="panel-show-caffeine" title="Anti-veille" />
    <GosSwitchRow key="panel-show-brightness" title="Luminosité" subtitle="La molette règle celle de l’écran où se trouve la souris." />
    <GosSwitchRow key="panel-show-scale" title="Taille et orientation de l’écran" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Notifications et outils">
    <GosSwitchRow key="panel-show-notifications" title="Notifications" />
    <GosSwitchRow key="panel-show-dnd" title="Ne pas déranger" />
    <GosSwitchRow key="panel-show-timer" title="Minuteur et Pomodoro" subtitle="Partagé avec les widgets, sauf s’ils choisissent leur propre source." />
    <GosSwitchRow key="panel-show-workspaces" title="Espaces de travail" />
    <GosSwitchRow key="panel-show-lock-keys" title="Verr. Maj et Verr. Num" />
    <GosSwitchRow key="panel-show-system" title="Moniteur système" />
    <GosFeatureRow key="panel-show-weather" title="Météo" subtitle="Ville et source des prévisions.">
      <g-os-weather-location [m]="m()" />
    </GosFeatureRow>
    <GosSwitchRow key="panel-show-preferences" title="Préférences de g-os" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Widgets">
    <AdwActionRow title="Widgets de la barre supérieure" subtitle="Horloges, batterie, réseau…" [activatable]="true" (activated)="m().showWidgets('topbar')">
      <GtkImage icon-name="go-next-symbolic" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
