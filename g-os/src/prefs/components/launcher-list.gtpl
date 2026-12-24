<AdwExpanderRow [title]="title()" [subtitle]="subtitle()" [expanded]="true">
  @for (item of items(); track $index) {
    <AdwActionRow [useMarkup]="false" [title]="item.name" [subtitle]="item.detail" [titleLines]="1" [subtitleLines]="1">
      <GosImage slot="prefix" [gicon]="item.icon" />
      <GosButton icon-name="go-up-symbolic" tooltip-text="Placer avant" [sensitive]="$index > 0" (clicked)="raise($index)" />
      <GosButton icon-name="document-edit-symbolic" tooltip-text="Modifier ce raccourci" (clicked)="edit($index)" />
      <GosButton icon-name="user-trash-symbolic" tooltip-text="Supprimer ce raccourci" (clicked)="remove($index)" />
    </AdwActionRow>
  }
  <AdwActionRow title="Ajouter" [sensitive]="!isFull()">
    <GosButton label="Application" (clicked)="add('app')" />
    <GosButton label="Dossier" (clicked)="add('folder')" />
    <GosButton label="Site" (clicked)="add('site')" />
    <GosButton label="Commande" (clicked)="add('command')" />
  </AdwActionRow>
</AdwExpanderRow>
