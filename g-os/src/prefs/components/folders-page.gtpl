<AdwPreferencesPage name="folders" title="Dossiers" icon-name="folder-symbolic">
  <g-os-details-toggle [m]="m()" />

  <AdwPreferencesGroup title="Dossiers du Dock" description="Glissez des dossiers ou des fichiers .desktop sur cette page pour les ajouter.">
    <GosComboRow key="dock-folder-view" title="Ouverture par défaut des dossiers" choices="Pile|Grille" />
    @for (folder of folders(); track folder.uri) {
      <GosChoiceRow [title]="folder.name" [subtitle]="folder.uri" choices="Par défaut|Pile|Grille" [selected]="folder.view"
        [sensitive]="m().writable('dock-folder-views') && m().s['show-dock']" (selectedChange)="setView(folder.uri, $event)">
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Retirer ce dossier du Dock" (clicked)="removeFolder(folder.uri)" />
        <GosButton icon-name="preferences-system-symbolic" tooltip-text="Options de la pile et de la grille"
          (clicked)="options('folder:' + folder.uri, folder.name, true, [])" />
      </GosChoiceRow>
    }
    <AdwActionRow title="Ajouter un dossier">
      <GosButton icon-name="list-add-symbolic" tooltip-text="Ajouter un dossier au Dock" (clicked)="addFolder()" />
    </AdwActionRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Piles intelligentes" description="Les fichiers restent locaux : aucun accès réseau ni recherche externe.">
    @for (stack of stacks; track stack.key) {
      <AdwSwitchRow [title]="stack.title" [subtitle]="stack.subtitle" [(active)]="m().s[stack.key]" [sensitive]="m().enabled(stack.key)" />
      <AdwActionRow [title]="stack.title + ' — ouverture'">
        <GosDropDown choices="Par défaut|Pile|Grille" [selected]="viewOf(stack.view)"
          [sensitive]="stackEditable(stack.key, 'dock-folder-views')" (selectedChange)="setView(stack.view, $event)" />
        <GosButton icon-name="preferences-system-symbolic" tooltip-text="Options de la pile et de la grille"
          [sensitive]="stackEditable(stack.key, 'dock-view-options')" (clicked)="options('folder:' + stack.view, stack.title, true, ['sort-order'])" />
      </AdwActionRow>
    }
    <GosSpinRow key="dock-smart-days" title="Période (jours)" range="1 365 1"
      subtitle="Utilisée par les deux piles ; les fichiers les plus récents apparaissent en premier."
      [visible]="m().details.get() || m().s['dock-smart-recent'] || m().s['dock-smart-downloads']" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Dossiers d’applications" [sensitive]="m().writable('dock-app-folders')">
    @for (folder of appFolders(); track folder.id) {
      <AdwActionRow [title]="folder.name" [subtitle]="folder.apps.length + (folder.apps.length === 1 ? ' application' : ' applications')">
        <GosButton icon-name="document-edit-symbolic" tooltip-text="Modifier ce dossier" (clicked)="editAppFolder(folder.id)" />
        <GosButton icon-name="list-remove-symbolic" tooltip-text="Dissoudre ce dossier" (clicked)="dissolve(folder.id)" />
        <GosButton icon-name="preferences-system-symbolic" tooltip-text="Options de la pile et de la grille"
          (clicked)="options('app-folder:' + folder.id, folder.name, false, [])" />
      </AdwActionRow>
    }
    <AdwActionRow title="Nouveau dossier d’applications">
      <GosButton icon-name="folder-new-symbolic" tooltip-text="Créer un dossier d’applications" (clicked)="editAppFolder(null)" />
    </AdwActionRow>
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Options par défaut des vues"
    description="Réglages avancés communs aux piles et aux grilles. Chaque dossier peut les remplacer avec son bouton de configuration."
    [visible]="m().details.get()" [sensitive]="m().writable('dock-view-options') && m().s['show-dock']">
    <AdwExpanderRow title="Pile">
      <g-os-view-options view="pile" files="mark" [values]="defaults('pile')" [changed]="saveDefault('pile')" />
    </AdwExpanderRow>
    <AdwExpanderRow title="Grille">
      <g-os-view-options view="grille" files="mark" [values]="defaults('grille')" [changed]="saveDefault('grille')" />
    </AdwExpanderRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
