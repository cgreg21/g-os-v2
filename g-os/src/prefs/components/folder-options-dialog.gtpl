<GosScrolledList>
  <Flex direction="column" gap="12">
    <AdwPreferencesGroup title="Pile">
      <g-os-view-options view="pile" [files]="files()" [excluded]="excluded()" [values]="values('pile')" [changed]="edit('pile')" />
    </AdwPreferencesGroup>
    <AdwPreferencesGroup title="Grille">
      <g-os-view-options view="grille" [files]="files()" [excluded]="excluded()" [values]="values('grille')" [changed]="edit('grille')" />
    </AdwPreferencesGroup>
  </Flex>
</GosScrolledList>
