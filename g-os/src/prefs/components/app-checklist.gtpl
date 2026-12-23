<Flex direction="column" gap="12">
  <GtkSearchEntry placeholder-text="Rechercher une application" (textChange)="query.set($event.toLocaleLowerCase())" />
  <GosScrolledList>
    <Flex direction="column" gap="6">
      @for (app of apps; track app.id) {
        <Flex gap="10" [visible]="app.search.includes(query.get())">
          <GosImage [gicon]="app.icon" />
          <GtkCheckButton [valign]="3" [label]="app.name" [active]="selected().has(app.id)" (activeChange)="toggle(app.id, $event)" />
        </Flex>
      }
    </Flex>
  </GosScrolledList>
</Flex>
