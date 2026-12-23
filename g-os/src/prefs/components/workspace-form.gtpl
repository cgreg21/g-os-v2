<AdwPreferencesGroup>
  <AdwEntryRow title="Nom" [text]="name.get()" (textChange)="name.set($event)" />
  <g-os-icon-row title="Icône" [names]="iconNames.get()" [value]="icon.get()" [icon]="icon.get()" [browsable]="false" [custom]="icon.get() !== defaultIcon"
    (pick)="icon.set($event)" (reset)="icon.set(defaultIcon)" />
  <AdwSwitchRow title="Mode concentration" subtitle="Quand vous êtes dans cet espace. Vous pouvez toujours le quitter à la main."
    [active]="concentration.get()" (activeChange)="concentration.set($event)" />
  <AdwSwitchRow title="Applications du Dock propres à cet espace"
    subtitle="Au départ, celles du Dock ordinaire. Dans cet espace, épinglez et retirez ensuite ce que vous voulez : les autres espaces ne changent pas."
    [active]="ownApps.get()" (activeChange)="ownApps.set($event)" />
</AdwPreferencesGroup>
