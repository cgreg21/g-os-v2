<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true">
  <Flex class="g-os-utility-header" [ref]="refs.header">
    <GefIcon iconName="document-edit-symbolic" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [yAlign]="2" [text]="title()" [expand]="true" />
    <StButton class="icon-button flat g-os-widget-button" [accessibleName]="copied.get() ? 'Note copiée' : 'Copier la note'" [visible]="text() !== ''" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="copy()">
      <GefIcon [iconName]="copied.get() ? 'object-select-symbolic' : 'edit-copy-symbolic'" [size]="16" />
    </StButton>
    <StButton class="icon-button flat g-os-widget-button" [accessibleName]="canRestore() ? 'Rétablir la note effacée' : 'Effacer la note'" [visible]="text() !== '' || canRestore()" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="eraseOrRestore()">
      <GefIcon [iconName]="canRestore() ? 'edit-undo-symbolic' : 'edit-clear-symbolic'" [size]="16" />
    </StButton>
  </Flex>
  <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
    <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [reactive]="true"
      [height]="height()" [ref]="refs.scroll">
      <StBoxLayout [orientation]="1" [xExpand]="true">
        <StEntry class="entry g-os-widget-entry" hintText="Écrivez votre note" [xExpand]="true" [canFocus]="true"
          [reactive]="true" [ref]="refs.entry" />
      </StBoxLayout>
    </StScrollView>
  </Flex>
</Flex>
