<AdwActionRow [title]="title()" [subtitle]="subtitle()" [sensitive]="m().writable(key())">
  <GosFontButton [fontDesc]="fontDesc()" (fontDescChange)="setFamily($event)" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir à la police du thème" [sensitive]="family() !== ''" (clicked)="reset()" />
</AdwActionRow>
<GtkLabel [label]="sample" [attributes]="previewAttributes()" [xalign]="0" [marginStart]="12" [marginEnd]="12" [marginBottom]="6"
  [sensitive]="m().writable(key())" />
