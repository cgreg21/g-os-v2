<AdwActionRow [title]="title()" [subtitle]="subtitle()" [activatable]="true" [sensitive]="m().enabled(setting())" (activated)="change()">
  <AdwShortcutLabel [accelerator]="value()[0] ?? ''" disabled-text="Aucun" [valign]="3" />
  <GosButton icon-name="edit-undo-symbolic" tooltip-text="Revenir au raccourci par défaut" [sensitive]="isCustom()" (clicked)="reset()" />
</AdwActionRow>
