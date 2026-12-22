<AdwPreferencesGroup title="Icônes repliables"
  description="Les éléments activés ici se cachent derrière le chevron de la barre.">
  @for (item of items(); track item.id) {
    <AdwSwitchRow [title]="item.title" [active]="item.selected" [sensitive]="m().writable(key)" (activeChange)="toggle(item.id, $event)" />
  }
</AdwPreferencesGroup>
