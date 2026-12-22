<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <Flex [direction]="'row'" gap="6">
      <GefIcon [iconName]="icon()" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-topbar-text" [text]="topbarText()" />
    </Flex>
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'weather-overcast'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="title()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      <Flex [direction]="'row'" gap="6">
        <GefIcon [iconName]="icon()" [size]="isSquareDock() ? iconSize() : 24" cssStyle="-st-icon-style: regular;" />
        @if (!isSquareDock()) {
          <GefLabel styleClass="g-os-utility-value" [text]="valueText()" />
        }
      </Flex>
      @if (isDesktop()) {
        <GefLabel [text]="statusText()" />
        <Flex [direction]="'column'">
          @for (line of forecast(); track line.key) {
            <GefLabel [text]="line.text" />
          }
        </Flex>
      }
    </Flex>
  }
</Flex>
