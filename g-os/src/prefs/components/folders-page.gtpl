<AdwPreferencesPage name="folders-page" title="Dossiers">
  <AdwPreferencesGroup title="Dossiers du Dock" description="Glissez un dossier sur le Dock, ou ici. Des applications (.desktop) glissées ici sont regroupées.">
    <GosButton slot="header-suffix" icon-name="list-add-symbolic" tooltip-text="Ajouter un dossier au Dock" (clicked)="addFolder()" />
    @for (folder of folders(); track folder.uri) {
      <GosChoiceRow [title]="folder.name" [subtitle]="folder.uri" [model]="views" [selected]="folder.view"
        [sensitive]="m().writable('dock-folder-views') && m().s['show-dock']" (selectedChange)="setView(folder.uri, $event)">
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Retirer ce dossier du Dock" (clicked)="removeFolder(folder.uri)" />
        <GosButton icon-name="preferences-system-symbolic" tooltip-text="Options d’affichage"
          (clicked)="options('folder:' + folder.uri, folder.name, true, [])" />
      </GosChoiceRow>
    } @empty {
      <AdwActionRow title="Aucun dossier" subtitle="Ajoutez-en un avec le bouton +." />
    }
    <GosSwitchRow key="dock-files-menu" title="« Ajouter au Dock » dans Fichiers" [subtitle]="menuHelp" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Dossiers d’applications" [sensitive]="m().writable('dock-app-folders')">
    <GosButton slot="header-suffix" icon-name="list-add-symbolic" tooltip-text="Créer un dossier d’applications" (clicked)="editAppFolder(null)" />
    @for (folder of appFolders(); track folder.id) {
      <AdwActionRow [title]="folder.name" [subtitle]="folder.apps.length + (folder.apps.length === 1 ? ' application' : ' applications')">
        <GosButton icon-name="document-edit-symbolic" tooltip-text="Modifier ce dossier" (clicked)="editAppFolder(folder.id)" />
        <GosButton icon-name="list-remove-symbolic" tooltip-text="Dissoudre ce dossier" (clicked)="dissolve(folder.id)" />
        <GosButton icon-name="preferences-system-symbolic" tooltip-text="Options d’affichage"
          (clicked)="options('app-folder:' + folder.id, folder.name, false, [])" />
      </AdwActionRow>
    } @empty {
      <AdwActionRow title="Aucun dossier d’applications" subtitle="Créez-en un avec le bouton +." />
    }
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Piles automatiques" description="Remplies avec vos fichiers les plus récents, sans accès au réseau.">
    @for (stack of stacks; track stack.key) {
      <AdwExpanderRow [title]="stack.title" [subtitle]="stack.subtitle" [showEnableSwitch]="true"
        [(enableExpansion)]="m().s[stack.key]" [expanded]="false" [sensitive]="m().enabled(stack.key)">
        <AdwActionRow [title]="stack.viewTitle">
          <GosDropDown [model]="views" [selected]="viewOf(stack.view)"
            [sensitive]="stackEditable(stack.key, 'dock-folder-views')" (selectedChange)="setView(stack.view, $event)" />
          <GosButton icon-name="preferences-system-symbolic" tooltip-text="Options d’affichage"
            [sensitive]="stackEditable(stack.key, 'dock-view-options')" (clicked)="options('folder:' + stack.view, stack.title, true, ['sort-order'])" />
        </AdwActionRow>
      </AdwExpanderRow>
    }
    <GosSpinRow key="dock-smart-days" title="Période (jours)" range="1 365 1" subtitle="Commune aux deux piles." />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Affichage des dossiers" description="Chaque dossier peut avoir ses propres options."
    [sensitive]="m().writable('dock-view-options') && m().s['show-dock']">
    <GosChoiceRow title="Affichage par défaut" [model]="allViews" [selected]="m().s['dock-folder-view']"
      [sensitive]="m().enabled('dock-folder-view')" (selectedChange)="m().s['dock-folder-view'] = $event"
      subtitle="Éventail et Arc : pour un Dock en bas de l’écran. Automatique : pile ou grille, selon le nombre d’éléments. Coverflow : les images du dossier." />
    @for (view of viewList; track view.key) {
      <AdwExpanderRow [title]="'Options : ' + view.title">
        <g-os-view-options [view]="view.key" files="mark" [values]="defaults(view.key)" [changed]="saveDefault(view.key)" />
      </AdwExpanderRow>
    }
  </AdwPreferencesGroup>
</AdwPreferencesPage>
