<Flex direction="column" gap="12">
  <AdwPreferencesGroup>
    <GosEntryRow title="Nom du dossier" [text]="name.get()" (textChange)="name.set($event)" />
    <GosChoiceRow title="Ouverture" choices="Par défaut|Pile|Grille" [selected]="view.get()" (selectedChange)="view.set($event)" />
    <AdwActionRow [title]="icon.get() ? 'Icône personnalisée' : 'Aperçu 2x2'">
      <GosButton icon-name="folder()-pictures-symbolic" tooltip-text="Choisir une image pour ce dossier" (clicked)="chooseIcon()" />
      <GosButton icon-name="view-grid-symbolic" tooltip-text="Utiliser les quatre premières icônes en aperçu 2x2" (clicked)="icon.set('')" />
    </AdwActionRow>
  </AdwPreferencesGroup>
  <GtkSearchEntry placeholder-text="Rechercher une application" (textChange)="query.set($event.toLocaleLowerCase())" />
  <GosScrolledList>
    <Flex direction="column" gap="6">
      @for (app of apps; track app.id) {
        <Flex gap="10" [visible]="app.search.includes(query.get())">
          <GosImage [gicon]="app.icon" />
          <GosCheckButton [label]="app.name" [active]="selected.has(app.id)" (activeChange)="toggle(app.id, $event)" />
        </Flex>
      }
    </Flex>
  </GosScrolledList>
</Flex>
