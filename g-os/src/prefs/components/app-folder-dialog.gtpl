<Flex direction="column" gap="12">
  <AdwPreferencesGroup>
    <AdwEntryRow title="Nom du dossier" [text]="name.get()" (textChange)="name.set($event)" />
    <GosChoiceRow title="Ouverture" choices="Par défaut|Pile|Grille" [selected]="view.get()" (selectedChange)="view.set($event)" />
    <g-os-icon-row title="Icône du dossier" [subtitle]="icon.get() ? '' : 'Aperçu de ses applications'" [names]="iconNames.get()" [value]="icon.get()"
      [icon]="icon.get() || previewIcon" [custom]="icon.get() !== ''" (pick)="icon.set($event)" (browse)="chooseIcon()" (reset)="icon.set('')" />
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="Présentation de l’icône" description="Ces réglages ne changent que l’icône de ce dossier dans le Dock.">
    <GosChoiceRow title="Applications dans l’aperçu" choices="1|4|6|9" [selected]="countIndex()" (selectedChange)="setChoice('count', $event)" />
    <GosChoiceRow title="Disposition" choices="Grille|Pile décalée|Mosaïque" [selected]="presentation.get().layout" (selectedChange)="setChoice('layout', $event)" />
    <GosChoiceRow title="Fond" choices="Aucun|Tuile|Cadre" [selected]="presentation.get().background" (selectedChange)="setChoice('background', $event)" />
    <GosChoiceRow title="Taille des icônes de l’aperçu" choices="Automatique|Petite|Moyenne|Grande" [selected]="cellSizeIndex()" (selectedChange)="setChoice('cellSize', $event)" />
    <AdwSwitchRow title="Ombre sous les icônes de l’aperçu" [active]="presentation.get().shadow" (activeChange)="setFlag('shadow', $event)" />
    <AdwSwitchRow title="Nombre d’applications dans un coin" [active]="presentation.get().badge" (activeChange)="setFlag('badge', $event)" />
    <GosChoiceRow title="Points d’activité" choices="Aucun|Un point si une application tourne|Un point par application ouverte" [selected]="presentation.get().activity" (selectedChange)="setChoice('activity', $event)" />
    <GosChoiceRow title="Animation au survol" choices="Aucune|Agrandir|Écarter les icônes" [selected]="presentation.get().hover" (selectedChange)="setChoice('hover', $event)" />
  </AdwPreferencesGroup>
  <GtkSearchEntry placeholder-text="Rechercher une application" (textChange)="query.set($event.toLocaleLowerCase())" />
  <GosScrolledList>
    <Flex direction="column" gap="6">
      @for (app of apps; track app.id) {
        <Flex gap="10" [visible]="app.search.includes(query.get())">
          <GosImage [gicon]="app.icon" />
          <GtkCheckButton [valign]="3" [label]="app.name" [active]="selected.has(app.id)" (activeChange)="toggle(app.id, $event)" />
        </Flex>
      }
    </Flex>
  </GosScrolledList>
</Flex>
