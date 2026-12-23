<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-topbar-text" [text]="topText.get()" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'utilities-system-monitor'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="'Système'" [expand]="true" />
      <GefLabel [styleClass]="heat.get().hot ? 'system-dashboard-heat system-dashboard-hot' : 'system-dashboard-heat'" [text]="heat.get().text" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'utilities-system-monitor'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      }
      @if (isDock() && !isSquareDock()) {
        <GefLabel styleClass="g-os-utility-value" [text]="dockText.get()" />
      }
      @if (isDesktop()) {
        <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
          <Flex [direction]="'row'">
            <g-os-dashboard-gauge [gauge]="processor.get()" [width]="sizes().column" [createRing]="createRing" />
            <g-os-dashboard-gauge [gauge]="memory.get()" [width]="sizes().column" [createRing]="createRing" />
            <g-os-dashboard-gauge [gauge]="disk.get()" [width]="sizes().column" [createRing]="createRing" />
          </Flex>
          <Flex [direction]="'column'" [visible]="sizes().curveHeight > 0" [ref]="refs.curve" />
        </Flex>
      }
    </Flex>
  }
</Flex>
