<AdwPreferencesPage>
  @for (group of groups(); track group.title) {
    <AdwPreferencesGroup [title]="group.title">
      @for (entry of group.entries; track entry.manifest.id) {
        <AdwActionRow [title]="entry.manifest.name" [subtitle]="description(entry)">
          @if (entry.manifest.preview) {
            <g-os-widget-picture slot="prefix" [file]="previewFile(entry)" />
          } @else {
            <GtkImage slot="prefix" [pixelSize]="32" [widthRequest]="96" [heightRequest]="64" [iconName]="icon(entry)" />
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
