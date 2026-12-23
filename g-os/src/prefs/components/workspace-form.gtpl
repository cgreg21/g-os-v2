<AdwPreferencesGroup>
  <AdwEntryRow title="Nom" [text]="name.get()" (textChange)="name.set($event)" />
  <g-os-icon-row title="Icône" [names]="iconNames.get()" [value]="icon.get()" [icon]="icon.get()" [browsable]="false" [custom]="icon.get() !== defaultIcon"
    (pick)="icon.set($event)" (reset)="icon.set(defaultIcon)" />
  <AdwActionRow title="Fond d’écran" [useMarkup]="false" [subtitle]="pictureName()" [subtitleLines]="1" [activatable]="true" (activated)="choosePicture.emit()">
    @if (preview.get(); as texture) {
      <GosPreviewPicture slot="prefix" [paintable]="texture" />
    }
    <GtkImage icon-name="folder-open-symbolic" />
    <GosButton icon-name="edit-undo-symbolic" tooltip-text="Remettre le fond d’écran ordinaire" [visible]="picture.get() !== ''" (clicked)="picture.set('')" />
  </AdwActionRow>
  <AdwSwitchRow title="Mode concentration" subtitle="Quand vous êtes dans cet espace. Vous pouvez toujours le quitter à la main."
    [active]="concentration.get()" (activeChange)="concentration.set($event)" />
  <AdwSwitchRow title="Applications du Dock propres à cet espace"
    subtitle="Au départ, celles du Dock ordinaire. Dans cet espace, épinglez et retirez ensuite ce que vous voulez : les autres espaces ne changent pas."
    [active]="ownApps.get()" (activeChange)="ownApps.set($event)" />
</AdwPreferencesGroup>
