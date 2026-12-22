<AdwActionRow [title]="title()" [subtitle]="subtitle()" [sensitive]="sensitive()">
  <g-os-font-picker [(family)]="value" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir à la police par défaut" [sensitive]="value() !== fallback()" (clicked)="reset()" />
</AdwActionRow>
