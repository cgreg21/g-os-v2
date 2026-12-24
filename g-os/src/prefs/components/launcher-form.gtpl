<AdwPreferencesGroup>
  @if (launcher().kind === 'site') {
    <AdwEntryRow title="Adresse" [text]="target.get()" (textChange)="target.set($event)" />
  }
  @if (launcher().kind === 'command') {
    <AdwEntryRow title="Commande" [text]="target.get()" (textChange)="target.set($event)" />
  }
  <AdwEntryRow title="Nom (facultatif)" [text]="name.get()" (textChange)="name.set($event)" />
  <g-os-icon-row title="Icône" [names]="iconNames.get()" [value]="icon.get()" [icon]="icon.get() || look().icon" [custom]="icon.get() !== ''"
    (pick)="icon.set($event)" (browse)="chooseIcon()" (reset)="icon.set('')" />
</AdwPreferencesGroup>
