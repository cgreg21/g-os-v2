<AdwPreferencesGroup title="Icônes repliables"
  description="La flèche de la barre replie tout ce qui est placé avant elle. Un élément activé ici passe avant la flèche. Dans la barre, « Modifier la disposition » permet de faire glisser la flèche.">
  @for (item of items(); track item.id) {
    <AdwSwitchRow [title]="item.title" [active]="item.selected" [sensitive]="m().writable(key)" (activeChange)="toggle(item.id, $event)" />
  }
</AdwPreferencesGroup>
