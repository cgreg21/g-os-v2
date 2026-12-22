<AdwPreferencesGroup title="Applications en arrière-plan"
  description="Choisissez l’icône de chaque application détectée.">
  @for (app of apps(); track app.id) {
    <g-os-icon-row [title]="app.name" [subtitle]="app.id" [names]="app.names" [value]="app.override || automatic" [icon]="app.override || fallback"
      [browsable]="false" [custom]="app.override !== ''" [sensitive]="writable()" (pick)="pick(app.id, $event)" (reset)="reset(app.id)" />
  } @empty {
    <AdwActionRow title="Aucune application en arrière-plan détectée" subtitle="Elle apparaîtra ici dès que GNOME la signalera."
      [sensitive]="false" />
  }
</AdwPreferencesGroup>
