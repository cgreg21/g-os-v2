<AdwPreferencesPage name="tools-page" title="Outils">
  <AdwPreferencesGroup title="Terminal">
    <GosFeatureRow key="drop-terminal-enabled" [title]="titled('drop-terminal')"
      subtitle="Descend du haut de l’écran ; le même raccourci le range sans rien arrêter.">
      <g-os-shortcut-row [m]="m()" setting="drop-terminal" />
      <AdwActionRow title="Thème du terminal" [sensitive]="m().enabled('drop-terminal-theme')">
        <g-os-terminal-theme-picker [(theme)]="m().s['drop-terminal-theme']" />
      </AdwActionRow>
      <GosSwitchRow key="drop-terminal-autohide" title="Ranger le terminal quand il perd le focus"
        subtitle="Au clic ailleurs, ou quand une autre fenêtre prend le clavier." />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Presse-papiers">
    <GosFeatureRow key="clipboard-enabled" [title]="titled('clipboard-history')"
      subtitle="Garde les textes et les images copiés, en mémoire jusqu’à la fin de la session.">
      <g-os-shortcut-row [m]="m()" setting="clipboard-history" />
      <GosSwitchRow key="clipboard-paste" title="Coller directement la copie choisie"
        subtitle="Sinon, elle est seulement remise dans le presse-papiers." />
      <GosSpinRow key="clipboard-size" title="Nombre de copies gardées" subtitle="Les copies épinglées s’y ajoutent." range="10 100 5" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Textes prêts à coller" [sensitive]="m().enabled('clipboard-snippets')"
    description="Adresse, signature, réponses types… Dans l’onglet « Textes » du presse-papiers.">
    <GosButton slot="header-suffix" icon-name="list-add-symbolic" tooltip-text="Écrire un texte" (clicked)="edit(null)" />
    @for (snippet of snippets(); track $index) {
      <AdwActionRow [useMarkup]="false" [title]="snippet.title || firstLine(snippet)" [subtitle]="snippet.title ? firstLine(snippet) : ''"
        [titleLines]="1" [subtitleLines]="1">
        <GosButton icon-name="document-edit-symbolic" tooltip-text="Modifier ce texte" (clicked)="edit($index)" />
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Supprimer ce texte" (clicked)="remove($index)" />
      </AdwActionRow>
    } @empty {
      <AdwActionRow title="Aucun texte" subtitle="Ajoutez-en un avec le bouton +, ou gardez une copie avec Ctrl+G dans le presse-papiers." />
    }
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Fenêtre sous la main" description="Une application à portée d’un raccourci, où que vous soyez : messagerie, musique, notes.">
    <AdwActionRow title="Application" [useMarkup]="false" [subtitle]="handy()?.name ?? 'Aucune'" [sensitive]="m().enabled('handy-window-app')">
      @if (handy(); as app) {
        <GosImage slot="prefix" [gicon]="app.icon" />
      }
      <GosButton label="Choisir…" (clicked)="chooseHandy()" />
      <GosButton icon-name="edit-clear-symbolic" tooltip-text="Ne plus utiliser" [sensitive]="handy() !== null" (clicked)="clearHandy()" />
    </AdwActionRow>
    <g-os-shortcut-row [m]="m()" setting="handy-window" subtitle="L’affiche au-dessus des autres fenêtres, ou lance l’application. Le même raccourci la range." />
    <GosSwitchRow key="handy-window-autohide" title="Ranger la fenêtre quand elle perd le focus"
      subtitle="Au clic ailleurs, ou quand une autre fenêtre prend le clavier." />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Étagère">
    <GosFeatureRow key="shelf-enabled" [title]="titled('shelf')"
      subtitle="Glissez un fichier, une image ou un texte contre le bord de l’écran, puis reprenez-le dans une autre fenêtre ou un autre espace.">
      <g-os-shortcut-row [m]="m()" setting="shelf" subtitle="L’ouvre et la range sans rien glisser." />
      <GosComboRow key="shelf-side" title="Bord de l’écran" choices="Droit|Gauche" />
    </GosFeatureRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Compagnon Android">
    <GosSwitchRow key="companion-enabled" title="Accepter les appareils associés"
      subtitle="Télécommande, deck, pavé tactile, fichiers et notifications depuis un téléphone ou une tablette du même réseau. La connexion est chiffrée ; elle se coupe quand l’écran est verrouillé." />
    <AdwActionRow title="Associer un appareil" subtitle="Affiche un code à scanner dans l’application G-OS Compagnon." [sensitive]="m().writable('companion-pairing')">
      <GosButton label="Afficher le code…" (clicked)="pairDevice()" />
    </AdwActionRow>
    @for (device of devices(); track device.id) {
      <AdwActionRow [useMarkup]="false" [title]="device.name" subtitle="Peut contrôler cet ordinateur">
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Ne plus accepter cet appareil" (clicked)="removeDevice(device.id)" />
      </AdwActionRow>
    }
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Mini-fenêtre" description="Garde une fenêtre en petit et en direct dans un coin : une vidéo, un appel, une compilation.">
    <g-os-shortcut-row [m]="m()" setting="mini-window" title="Réduire en mini-fenêtre"
      subtitle="Un clic dessus y revient. Glissez-la vers un autre coin, changez sa taille avec la molette." />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Rappels">
    <g-os-shortcut-row [m]="m()" setting="reminders-new" title="Écrire un rappel"
      subtitle="Une phrase suffit : « garage demain à 15 h », « poubelles tous les mardis à 20 h ». Aussi dans le menu du lanceur." />
    <g-os-reminders-cloud [m]="m()" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Prendre à l’écran">
    <g-os-shortcut-row [m]="m()" setting="color-picker" title="Copier une couleur"
      subtitle="Copie le code du pixel choisi. Les dernières couleurs restent dans l’onglet « Couleurs » du presse-papiers." />
    <g-os-shortcut-row [m]="m()" setting="screen-text" title="Copier un texte" [subtitle]="textHelp" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Règles par application" description="Ce que g-os fait de lui-même quand vous ouvrez ou utilisez une application.">
    <GosButton slot="header-suffix" icon-name="list-add-symbolic" tooltip-text="Ajouter une règle" (clicked)="addRule()" />
    @for (rule of rules(); track rule.app) {
      <AdwActionRow [useMarkup]="false" [title]="rule.name" [subtitle]="rule.text">
        <GosImage slot="prefix" [gicon]="rule.icon" />
        <GosButton icon-name="document-edit-symbolic" tooltip-text="Modifier cette règle" (clicked)="editRule(rule.app)" />
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Supprimer cette règle" (clicked)="removeRule(rule.app)" />
      </AdwActionRow>
    } @empty {
      <AdwActionRow title="Aucune règle" subtitle="Par exemple : pas de veille pendant une visioconférence, ou la concentration pendant un jeu en plein écran." />
    }
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Concentration" description="Coupe les notifications, masque les pastilles du Dock et replie la barre supérieure.">
    <GosSwitchRow key="concentration-active" title="Mode concentration" subtitle="Aussi dans le menu du lanceur de la barre supérieure." />
    <g-os-shortcut-row [m]="m()" setting="concentration-toggle" />
    <GosFeatureRow key="concentration-scheduled" title="À heures fixes" subtitle="Activez ou coupez le mode à tout moment : l’horaire reprend la fois suivante.">
      <g-os-time-row [m]="m()" setting="concentration-from" title="Début" />
      <g-os-time-row [m]="m()" setting="concentration-to" title="Fin" />
      <GosSwitchRow key="concentration-weekdays" title="Du lundi au vendredi" />
    </GosFeatureRow>
    <GosSwitchRow key="concentration-pomodoro" title="Pendant le travail du Pomodoro" subtitle="Le mode s’arrête avec la pause." />
  </AdwPreferencesGroup>
</AdwPreferencesPage>
