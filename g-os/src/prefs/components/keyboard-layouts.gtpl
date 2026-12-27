<AdwPreferencesGroup title="Claviers" [description]="help()">
  <GosSwitchRow key="keyboard-auto" title="Une disposition par clavier" subtitle="Reconnaît le clavier utilisé et applique sa disposition." />
  @for (row of rows(); track row.id) {
    <GosChoiceRow [useMarkup]="false" [title]="row.title" [subtitle]="row.subtitle" [model]="row.pointer ? pointerChoices : choices" [selected]="row.selected"
      [sensitive]="m().s['keyboard-auto'] && m().writable('keyboard-layouts')" (selectedChange)="choose(row.id, $event)" />
  }
</AdwPreferencesGroup>
