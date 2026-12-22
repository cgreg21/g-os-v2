<AdwPreferencesGroup title="Icônes repliables"
  description="Cochez les éléments à cacher. Le chevron de la topbar les affiche ou les masque à leur place, sans changer leur ordre. Le choix et l’état sont conservés sur tous les écrans.">
  @for (item of items(); track item.id) {
    <AdwActionRow [title]="item.title">
      <GtkCheckButton [valign]="3" [active]="item.selected" [sensitive]="m().writable(key)" (activeChange)="toggle(item.id, $event)" />
    </AdwActionRow>
  }
</AdwPreferencesGroup>
