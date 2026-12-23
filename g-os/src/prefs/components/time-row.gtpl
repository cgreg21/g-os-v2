<AdwEntryRow [title]="failed.get() ? title() + ' : une heure, comme 7:30' : title()" [showApplyButton]="true" [text]="text()"
  [sensitive]="m().enabled(setting())" [class.error]="failed.get()" (textChange)="write($event)" (apply)="save()" />
