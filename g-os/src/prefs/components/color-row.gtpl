<AdwActionRow [title]="title()" [subtitle]="subtitle()" [sensitive]="sensitive()">
  <g-os-color-picker [rgba]="color()" (rgbaChange)="setColor($event)" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir à la couleur par défaut" [sensitive]="isCustom()" (clicked)="reset()" />
</AdwActionRow>
