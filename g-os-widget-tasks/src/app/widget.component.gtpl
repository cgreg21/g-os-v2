<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-tasks-topbar" [text]="summary()" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'view-list-details'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="title()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'view-list-details'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      } @else {
        <GefLabel styleClass="g-os-utility-value" [text]="summary()" />
      }
      @if (isDesktop()) {
        <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
          <Flex gap="6" [xExpand]="true">
            <StEntry class="entry g-os-widget-entry" hintText="Nouvelle tâche" [xExpand]="true" [canFocus]="true" [reactive]="true"
              [text]="draft.get()" (textChange)="draft.set($event)" [ref]="refs.entry" />
            <GefButton styleClass="button flat g-os-widget-button g-os-widget-plus" accessibleName="Ajouter la tâche" label="+" [yAlign]="2"
              (clicked)="add()" />
          </Flex>
          <Flex [direction]="'column'" [xExpand]="true">
            @for (row of rows(); track row.index) {
              <Flex class="g-os-task-row" [xExpand]="true">
                <GefButton styleClass="icon-button flat g-os-widget-button" [accessibleName]="row.toggleName"
                  [iconName]="row.toggleIcon" (clicked)="toggle(row.index)" />
                <GefLabel [styleClass]="row.textClass" [yAlign]="2" [text]="row.text" [expand]="true" />
                <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Retirer la tâche" iconName="user-trash"
                  (clicked)="remove(row.index)" />
              </Flex>
            }
          </Flex>
          <Flex gap="6" [xAlign]="2">
            <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Page précédente" iconName="go-previous"
              [visible]="pages() !== ''" (clicked)="turnPage(-1)" />
            <GefLabel styleClass="g-os-task-pages" [yAlign]="2" [text]="pages()" />
            <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Page suivante" iconName="go-next"
              [visible]="pages() !== ''" (clicked)="turnPage(1)" />
            <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Retirer les tâches terminées" iconName="edit-clear"
              [visible]="hasDone()" (clicked)="clearDone()" />
          </Flex>
        </Flex>
      }
    </Flex>
  }
</Flex>
