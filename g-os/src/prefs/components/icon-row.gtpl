<AdwActionRow [title]="title()" [subtitle]="subtitle()" [sensitive]="sensitive()">
  <g-os-icon-picker [names]="names()" [value]="value()" [icon]="preview()" (pick)="pick.emit($event)" />
  <GosButton icon-name="folder-open-symbolic" tooltip-text="Choisir une image" [visible]="browsable()" (clicked)="browse.emit()" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir à l’icône par défaut" [sensitive]="custom()" (clicked)="reset.emit()" />
</AdwActionRow>
