<AdwPreferencesPage>
  @if (target() === 'desktop') {
    <AdwPreferencesGroup title="Écran et disposition">
      <GosChoiceRow title="Écran" [model]="monitorLabels()" [selected]="monitorIndex()" (selectedChange)="selectMonitor($event)" />
      <GosSpinRow key="widget-grid-size" title="Pas de la grille (px)" range="8 128 8" />
      <GosSwitchRow key="widget-show-grid" title="Afficher la grille du bureau" />
    </AdwPreferencesGroup>
  }

  <AdwPreferencesGroup [title]="target() === 'desktop' ? 'Widgets sur cet écran' : 'Widgets du Dock'">
    @for (item of instances(); track item.id) {
      <AdwActionRow [title]="name(item)" [subtitle]="placement(item)" [sensitive]="writable()">
        <GosSwitch [active]="item.enabled" (activeChange)="setEnabled(item, $event)" />
        <GosButton label="Configurer…" tooltip-text="Configurer ce widget" (clicked)="edit(item)" />
        <GosRowMenu [name]="rowKey(item)" />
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
        <GosButton label="Ajouter" [tooltipText]="'Ajouter ' + entry.manifest.name" [sensitive]="canAdd()" (clicked)="add(entry)" />
        @if (entry.origin === 'user') {
          <GosButton icon-name="user-trash-symbolic" tooltip-text="Désinstaller ce paquet" (clicked)="uninstall(entry)" />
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
