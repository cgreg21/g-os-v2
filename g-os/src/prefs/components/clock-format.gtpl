<GosChoiceRow title="Format de la date et de l’heure" choices="24 h|12 h|Date et heure|Avec secondes|Personnalisé" [selected]="selected()" [sensitive]="editable()"
  (selectedChange)="choose($event)" />
<AdwEntryRow title="Format personnalisé (GLib / strftime)" [showApplyButton]="true" [visible]="selected() === custom"
  [text]="m().s[formatKey]" [sensitive]="editable()" [class.error]="error.get() !== ''"
  (textChange)="edit($event)" (apply)="apply()" />
<AdwActionRow title="Aperçu" [subtitle]="preview()" />
