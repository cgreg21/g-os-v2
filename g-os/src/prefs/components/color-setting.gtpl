<AdwActionRow [title]="title()" [subtitle]="subtitle()" [sensitive]="active() && m().writable(key())">
  <GosColorButton [rgba]="color()" (rgbaChange)="setColor($event)" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir au thème" [sensitive]="isCustom()" (clicked)="reset()" />
</AdwActionRow>
