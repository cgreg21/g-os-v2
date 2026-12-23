<Flex direction="column" gap="12">
  <AdwPreferencesGroup>
    <AdwEntryRow title="Nom (facultatif)" [text]="title.get()" (textChange)="title.set($event)" />
  </AdwPreferencesGroup>
  <GosScrolledList class="card">
    <GtkTextView [text]="text.get()" (textChange)="text.set($event)" [wrapMode]="3" [acceptsTab]="false"
      [topMargin]="12" [bottomMargin]="12" [leftMargin]="12" [rightMargin]="12" />
  </GosScrolledList>
</Flex>
