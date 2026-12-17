<AdwPreferencesGroup title="Applications en arrière-plan"
  description="Sélectionnez une icône symbolique du thème en cours pour chaque application détectée." [visible]="m().details.get()">
  @for (app of apps(); track app.id) {
    <AdwActionRow [title]="app.name" [subtitle]="app.id">
      <GosIconPicker kind="background" [model]="app.model" [selected]="app.selected"
        [tooltipText]="app.override || 'Icône automatique'" [sensitive]="writable()" (selectedChange)="pick(app, $event)" />
      <GosImage [iconName]="app.override || fallback" />
      <GosButton icon-name="edit-undo-symbolic" [tooltipText]="'Rétablir l’icône automatique de ' + app.name"
        [sensitive]="app.override !== '' && writable()" (clicked)="reset(app.id)" />
    </AdwActionRow>
  } @empty {
    <AdwActionRow title="Aucune application en arrière-plan détectée" subtitle="Elle apparaîtra ici dès que GNOME la signalera."
      [sensitive]="false" />
  }
</AdwPreferencesGroup>
