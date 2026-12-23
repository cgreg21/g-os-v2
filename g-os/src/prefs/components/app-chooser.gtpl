<Flex direction="column" gap="12">
  <GtkSearchEntry placeholder-text="Rechercher une application" (textChange)="query.set($event.toLocaleLowerCase())" />
  <GosScrolledList>
    <Flex direction="column" gap="2">
      @for (app of apps; track app.id) {
        <GtkButton class="flat" [visible]="app.search.includes(query.get())" [tooltipText]="app.name" (clicked)="pick.emit(app.id)">
          <Flex gap="10">
            <GosImage [gicon]="app.icon" />
            <GtkLabel [label]="app.name" [xalign]="0" />
          </Flex>
        </GtkButton>
      }
    </Flex>
  </GosScrolledList>
</Flex>
