<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-notes-topbar" [text]="topLine()" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()" [ref]="refs.header">
      <GefIcon [iconName]="'accessories-text-editor'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="title()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isDock()) {
        @if (isSquare()) {
          <GefIcon [iconName]="'accessories-text-editor'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
        } @else {
          <GefLabel [text]="topLine()" />
        }
      } @else {
        <StEntry class="entry g-os-widget-entry" hintText="Écrivez votre note" [height]="136" [canFocus]="true"
          [reactive]="true" [ref]="refs.entry" />
        <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Effacer la note" iconName="edit-clear"
          (clicked)="clear()" />
      }
    </Flex>
  }
</Flex>
