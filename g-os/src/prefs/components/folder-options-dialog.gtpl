<GosScrolledList>
  <Flex direction="column" gap="12">
    <AdwPreferencesGroup>
      <GosChoiceRow title="Options de la vue" [model]="titles" [selected]="index()" (selectedChange)="choose($event)" />
    </AdwPreferencesGroup>
    <AdwPreferencesGroup>
      @for (view of [shown()]; track view) {
        <g-os-view-options [view]="view" [files]="files()" [excluded]="excluded()" [values]="values(view)" [changed]="edit(view)" />
      }
    </AdwPreferencesGroup>
  </Flex>
</GosScrolledList>
