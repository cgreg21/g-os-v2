<AdwActionRow [title]="title()" [subtitle]="subtitle()" [sensitive]="sensitive()">
  <GosIconPicker [model]="model.get()" [selected]="index()" [gicon]="preview()" (selectedChange)="choose($event)" />
  <GosButton icon-name="folder-open-symbolic" tooltip-text="Choisir une image" [visible]="browsable()" (clicked)="browse.emit()" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir à l’icône par défaut" [sensitive]="custom()" (clicked)="reset.emit()" />
</AdwActionRow>
