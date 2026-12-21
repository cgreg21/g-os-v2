<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-tasks-topbar" [text]="topText()" />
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
        <Flex>
          <GefInput styleClass="entry g-os-widget-entry" placeholder="Nouvelle tache" [value]="draft.get()"
            (valueChange)="draft.set($event)" (activated)="add()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Ajouter la tache" iconName="list-add"
            (clicked)="add()" />
        </Flex>
        <Flex [direction]="'column'">
          @for (row of rows(); track row.index) {
            <Flex class="g-os-task-row">
              <GefButton styleClass="icon-button flat g-os-widget-button" [accessibleName]="row.toggleName"
                [iconName]="row.toggleIcon" (clicked)="toggle(row.index)" />
              <GefLabel [styleClass]="row.textClass" [text]="row.text" [expand]="true" />
              <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Retirer la tache" iconName="user-trash"
                (clicked)="remove(row.index)" />
            </Flex>
          } @empty {
            <GefLabel [text]="'Aucune tache'" />
          }
        </Flex>
        <Flex>
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Page precedente" iconName="go-previous"
            (clicked)="previousPage()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Page suivante" iconName="go-next"
            (clicked)="nextPage()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Retirer les taches terminees" iconName="edit-clear"
            (clicked)="clearDone()" />
        </Flex>
      }
    </Flex>
  }
</Flex>
