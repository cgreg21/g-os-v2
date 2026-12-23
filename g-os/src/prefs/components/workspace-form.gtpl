<AdwPreferencesGroup>
  <AdwEntryRow title="Nom" [text]="name.get()" (textChange)="name.set($event)" />
  <g-os-icon-row title="Icône" [names]="iconNames.get()" [value]="icon.get()" [icon]="icon.get()" [browsable]="false" [custom]="icon.get() !== defaultIcon"
    (pick)="icon.set($event)" (reset)="icon.set(defaultIcon)" />
</AdwPreferencesGroup>
