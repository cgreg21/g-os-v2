<AdwActionRow [title]="title()" [subtitle]="subtitle()" [sensitive]="sensitive()">
  <GosFontPicker [family]="value()" (familyChange)="value.set($event)" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir à la police par défaut" [sensitive]="value() !== fallback()" (clicked)="reset()" />
</AdwActionRow>
