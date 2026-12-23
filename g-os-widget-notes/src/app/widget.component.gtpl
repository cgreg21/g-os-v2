<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-topbar-text" [text]="topLine()" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()" [ref]="refs.header">
      <GefIcon [iconName]="'accessories-text-editor'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [yAlign]="2" [text]="title()" [expand]="true" />
      <GefButton styleClass="icon-button flat g-os-widget-button" [accessibleName]="copied.get() ? 'Note copiée' : 'Copier la note'"
        [iconName]="copied.get() ? 'object-select' : 'edit-copy'" [visible]="text() !== ''" (clicked)="copy()" />
      <GefButton styleClass="icon-button flat g-os-widget-button" [accessibleName]="canRestore() ? 'Rétablir la note effacée' : 'Effacer la note'"
        [iconName]="canRestore() ? 'edit-undo' : 'edit-clear'" [visible]="text() !== '' || canRestore()" (clicked)="eraseOrRestore()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'accessories-text-editor'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      }
      @if (isDock() && !isSquareDock()) {
        <GefLabel [text]="firstLine()" />
      }
      @if (isDesktop()) {
        <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [reactive]="true"
          [height]="height()" [ref]="refs.scroll">
          <StBoxLayout [orientation]="1" [xExpand]="true">
            <StEntry class="entry g-os-widget-entry" hintText="Écrivez votre note" [xExpand]="true" [canFocus]="true"
              [reactive]="true" [ref]="refs.entry" />
          </StBoxLayout>
        </StScrollView>
      }
    </Flex>
  }
</Flex>
