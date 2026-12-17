<GosEntryRow title="Ville météo" [showApplyButton]="true" [text]="m().s['panel-weather-location']"
  [sensitive]="m().enabled('panel-weather-location')" [class.error]="failed.get()"
  [tooltipText]="failed.get() ? 'Impossible d’enregistrer la ville météo.' : ''"
  (textChange)="draft = $event" (apply)="save()" />
<AdwActionRow title="Source météo : Open-Meteo"
  subtitle="Désactivée par défaut. Une fois activée, la ville est envoyée au géocodage Open-Meteo puis ses coordonnées à la météo, toutes les 15 minutes. Aucune géolocalisation automatique." />
