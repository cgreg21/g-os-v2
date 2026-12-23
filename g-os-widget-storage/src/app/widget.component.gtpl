<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-topbar-text" [text]="view.get().topText" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'drive-harddisk'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="'Stockage'" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true" [yExpand]="true">
      @if (isDesktop()) {
        <Flex class="storage-widget-summary" [xExpand]="true" [yExpand]="true" [yAlign]="2">
          <Flex [direction]="'column'" [ref]="refs.ring" />
          <Flex class="storage-widget-details" [direction]="'column'" [yAlign]="2">
            <GefLabel styleClass="g-os-utility-value" [text]="view.get().valueText" />
            <GefLabel [text]="view.get().totalText" />
            <GefLabel [styleClass]="view.get().full ? 'storage-widget-path storage-widget-full' : 'storage-widget-path'" [text]="view.get().pathText" />
          </Flex>
        </Flex>
      } @else if (isSquareDock()) {
        <GefIcon [iconName]="'drive-harddisk'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      } @else {
        <GefLabel styleClass="g-os-utility-value" [text]="view.get().ringLabel" />
      }
    </Flex>
  }
</Flex>
