<Flex direction="column" gap="18">
  <AdwPreferencesGroup title="Pendant qu’elle sert">
    <GosChoiceRow title="Quand elle est" [model]="moments" [selected]="value.get().moment" (selectedChange)="set('moment', $event)" />
    <AdwSwitchRow title="Mode concentration" subtitle="Vous pouvez toujours le quitter à la main."
      [active]="value.get().concentration" (activeChange)="set('concentration', $event)" />
    <AdwSwitchRow title="Empêcher la mise en veille" subtitle="L’écran reste allumé." [active]="value.get().awake" (activeChange)="set('awake', $event)" />
  </AdwPreferencesGroup>
  <AdwPreferencesGroup title="À l’ouverture">
    <GosChoiceRow title="Espace de travail" [model]="workspaces()" [selected]="value.get().workspace" (selectedChange)="set('workspace', $event)" />
    <GosChoiceRow title="Volume" [model]="volumes" [selected]="volumeIndex()" (selectedChange)="setVolume($event)" />
  </AdwPreferencesGroup>
</Flex>
