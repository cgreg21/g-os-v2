<GosSections>
  <AdwPreferencesPage title="Mes widgets">
    <AdwPreferencesGroup title="Erreurs" [visible]="errors().length > 0">
      @for (error of errors(); track error[0]) {
        <AdwActionRow [title]="error[0]" [subtitle]="error[1]" />
      }
    </AdwPreferencesGroup>

    <AdwPreferencesGroup [visible]="target() !== 'dock' && monitors().length > 1">
      <GosChoiceRow title="Écran" [model]="monitorLabels()" [selected]="monitorIndex()" (selectedChange)="selectMonitor($event)" />
    </AdwPreferencesGroup>

    <AdwPreferencesGroup [title]="listTitle()">
      @for (item of instances(); track item.id) {
        <AdwActionRow [title]="name(item)" [subtitle]="placement(item)" [sensitive]="writable()">
          @if (preview(item); as file) {
            <g-os-widget-picture slot="prefix" [file]="file" />
          }
          <GtkSwitch [valign]="3" [active]="item.enabled" tooltip-text="Afficher ce widget" (activeChange)="setEnabled(item, $event)" />
          <GosButton label="Configurer…" tooltip-text="Configurer ce widget" (clicked)="edit(item)" />
          <GosRowMenu [name]="rowKey(item)" />
        </AdwActionRow>
      } @empty {
        <AdwActionRow title="Aucun widget" subtitle="Ajoutez-en depuis l’onglet Catalogue." />
      }
    </AdwPreferencesGroup>

    @if (target() === 'desktop') {
      <AdwPreferencesGroup title="Grille" description="Commune à tous les écrans.">
        <GosSpinRow key="widget-grid-size" title="Taille d’une case (px)" range="8 128 8" />
        <GosSwitchRow key="widget-show-grid" title="Afficher la grille sur le bureau" />
      </AdwPreferencesGroup>
    }
  </AdwPreferencesPage>

  <AdwPreferencesPage title="Catalogue">
    @for (group of catalog(); track group.title) {
      <AdwPreferencesGroup [title]="group.title">
        @for (entry of group.entries; track entry.manifest.id) {
          <AdwActionRow [title]="entry.manifest.name" [subtitle]="description(entry)">
            @if (entry.manifest.preview) {
              <g-os-widget-picture slot="prefix" [file]="previewFile(entry)" />
            } @else {
              <GtkImage slot="prefix" [pixelSize]="32" [widthRequest]="96" [heightRequest]="64" [iconName]="previewIcon(entry)" />
            }
            <GosButton label="Ajouter" [tooltipText]="'Ajouter ' + entry.manifest.name" [sensitive]="canAdd()" (clicked)="add(entry)" />
            @if (entry.origin === 'user') {
              <GosButton icon-name="user-trash-symbolic" tooltip-text="Désinstaller ce paquet" (clicked)="uninstall(entry)" />
            }
          </AdwActionRow>
        }
      </AdwPreferencesGroup>
    }
  </AdwPreferencesPage>
</GosSections>
