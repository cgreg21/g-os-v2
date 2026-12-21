<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-topbar-text" [text]="view.get().topText" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'drive-harddisk'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="'Stockage'" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isDesktop()) {
        <Flex class="storage-widget-summary">
          <g-os-progress-ring [size]="84" [value]="view.get().ring" [label]="view.get().ringLabel" />
          <Flex class="storage-widget-details" [direction]="'column'">
            <GefLabel styleClass="g-os-utility-value" [text]="view.get().valueText" />
            <GefLabel [text]="view.get().freeText" />
            <GefLabel styleClass="storage-widget-path" [text]="view.get().pathText" />
          </Flex>
        </Flex>
        <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Actualiser le stockage"
          iconName="view-refresh" (clicked)="update()" />
      } @else if (isSquareDock()) {
        <GefIcon [iconName]="'drive-harddisk'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      } @else {
        <GefLabel styleClass="g-os-utility-value" [text]="view.get().valueText" />
      }
    </Flex>
  }
</Flex>
