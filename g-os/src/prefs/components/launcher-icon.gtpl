<AdwActionRow [title]="title()" [subtitle]="file() ? 'Image : ' + file() : ''" [sensitive]="writable()">
  @if (target() === 'dock') {
    <GosIconPicker kind="grid" [model]="names.get()" [selected]="selectedIndex()" [tooltipText]="name()"
      (selectedChange)="pick($event)" />
  } @else {
    <GosIconPicker kind="launcher" [model]="names.get()" [selected]="selectedIndex()" [tooltipText]="name()"
      (selectedChange)="pick($event)" />
  }
  <GosImage [gicon]="preview()" />
  <GosButton icon-name="folder-open-symbolic" [tooltipText]="'Parcourir une image pour ' + title().toLowerCase()"
    [sensitive]="m().writable(fileKey())" (clicked)="browse()" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Rétablir le logo GNOME" (clicked)="reset()" />
</AdwActionRow>
