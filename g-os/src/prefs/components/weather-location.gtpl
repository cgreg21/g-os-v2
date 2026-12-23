<AdwEntryRow title="Ville" [showApplyButton]="true" [text]="m().s['panel-weather-location']"
  [sensitive]="m().enabled('panel-weather-location')" [class.error]="failed.get()"
  [tooltipText]="failed.get() ? 'Impossible d’enregistrer la ville météo.' : ''"
  (textChange)="draft = $event" (apply)="save()" />
<AdwActionRow title="Source : Open-Meteo" [subtitle]="use()" />
