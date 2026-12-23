<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true">
  <Flex class="g-os-utility-header">
    <GefIcon iconName="view-list-bullet-symbolic" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [text]="'Tâches'" />
  </Flex>
  <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
    <GefLabel styleClass="g-os-utility-value" [text]="summary()" />
    <Flex gap="6" [xExpand]="true">
      <StEntry class="entry g-os-widget-entry" hintText="Nouvelle tâche" [xExpand]="true" [canFocus]="true" [reactive]="true"
        [text]="draft.get()" (textChange)="draft.set($event)" [ref]="refs.entry" />
      <GefButton styleClass="button flat g-os-widget-button g-os-widget-plus" accessibleName="Ajouter la tâche" label="+" [yAlign]="2"
        (clicked)="add()" />
    </Flex>
    <Flex [direction]="'column'" [xExpand]="true">
      @for (row of rows(); track row.index) {
        <Flex class="g-os-task-row" [xExpand]="true">
          <StButton class="icon-button flat g-os-widget-button" [accessibleName]="row.toggleName" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="toggle(row.index)">
            <GefIcon [iconName]="row.toggleIcon" [size]="16" />
          </StButton>
          <GefLabel [styleClass]="row.textClass" [yAlign]="2" [text]="row.text" [expand]="true" />
          <StButton class="icon-button flat g-os-widget-button" accessibleName="Retirer la tâche"
            [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="remove(row.index)">
            <GefIcon iconName="user-trash-symbolic" [size]="16" />
          </StButton>
        </Flex>
      }
    </Flex>
    <Flex gap="6" [xAlign]="2">
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Page précédente"
        [visible]="pages() !== ''" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="turnPage(-1)">
        <GefIcon iconName="go-previous-symbolic" [size]="16" />
      </StButton>
      <GefLabel styleClass="g-os-task-pages" [yAlign]="2" [text]="pages()" />
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Page suivante"
        [visible]="pages() !== ''" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="turnPage(1)">
        <GefIcon iconName="go-next-symbolic" [size]="16" />
      </StButton>
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Retirer les tâches terminées"
        [visible]="hasDone()" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="clearDone()">
        <GefIcon iconName="edit-clear-symbolic" [size]="16" />
      </StButton>
    </Flex>
  </Flex>
</Flex>
