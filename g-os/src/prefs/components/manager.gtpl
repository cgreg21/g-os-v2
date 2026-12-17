<AdwPreferencesPage>
  @if (target() === 'desktop') {
    <AdwPreferencesGroup title="Ecran et disposition">
      <GosChoiceRow title="Ecran" [model]="monitorLabels()" [selected]="monitorIndex()" (selectedChange)="selectMonitor($event)" />
      <GosSpinRow key="widget-grid-size" title="Pas de la grille (px)" range="8 128 8" />
      <GosSwitchRow key="widget-show-grid" title="Afficher la grille du bureau" />
    </AdwPreferencesGroup>
  }

  <AdwPreferencesGroup [title]="target() === 'desktop' ? 'Widgets sur cet ecran' : 'Widgets du Dock'">
    @for (item of instances(); track item.id) {
      <AdwActionRow [title]="name(item)" [subtitle]="placement(item)" [sensitive]="writable()">
        <GosSwitch [active]="item.enabled" (activeChange)="setEnabled(item, $event)" />
        <GosButton [iconName]="item.locked ? 'changes-prevent-symbolic' : 'changes-allow-symbolic'"
          [tooltipText]="item.locked ? 'Deverrouiller' : 'Verrouiller'" (clicked)="toggleLock(item)" />
        @if (target() === 'desktop') {
          <GosButton icon-name="window-maximize-symbolic" [tooltipText]="item.foreground ? 'Retirer du premier plan' : 'Mettre au premier plan'"
            (clicked)="toggleForeground(item)" />
        } @else {
          <GosButton icon-name="go-up-symbolic" tooltip-text="Deplacer avant" (clicked)="reorder(item, -1)" />
          <GosButton icon-name="go-down-symbolic" tooltip-text="Deplacer apres" (clicked)="reorder(item, 1)" />
        }
        <GosButton icon-name="document-properties-symbolic" tooltip-text="Configurer ce widget" (clicked)="edit(item)" />
        <GosButton icon-name="edit-copy-symbolic" tooltip-text="Dupliquer ce widget" (clicked)="duplicate(item)" />
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Retirer ce widget" (clicked)="remove(item)" />
      </AdwActionRow>
    }
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Catalogue">
    @for (entry of catalog(); track entry.manifest.id) {
      <AdwActionRow [title]="entry.manifest.name" [subtitle]="description(entry)">
        @if (entry.manifest.preview) {
          <GosPreviewPicture [file]="previewFile(entry)" />
        } @else {
          <GosPreviewIcon [iconName]="previewIcon(entry)" />
        }
        <GosButton icon-name="list-add-symbolic" [tooltipText]="'Ajouter ' + entry.manifest.name" [sensitive]="canAdd()" (clicked)="add(entry)" />
        @if (entry.origin === 'user') {
          <GosButton icon-name="user-trash-symbolic" tooltip-text="Desinstaller ce paquet" (clicked)="uninstall(entry)" />
        }
      </AdwActionRow>
    }
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Erreurs" [visible]="errors().length > 0">
    @for (error of errors(); track error[0]) {
      <AdwActionRow [title]="error[0]" [subtitle]="error[1]" />
    }
  </AdwPreferencesGroup>
</AdwPreferencesPage>
