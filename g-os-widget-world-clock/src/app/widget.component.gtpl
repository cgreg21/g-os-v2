<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true" [justify]="isDesktop() ? 'center' : 'start'">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-world-clock-topbar" [text]="topbarText()" />
  } @else {
    <Flex class="g-os-utility-header" [xAlign]="2" [visible]="isDesktop()">
      <GefIcon [iconName]="'globe'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="title()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isDock() && isSquare()) {
        <GefIcon [iconName]="'globe'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      } @else {
        <GefLabel styleClass="g-os-utility-value" [text]="valueText()" />
      }
      @if (!isDock()) {
        <GefLabel styleClass="g-os-world-clock-date" [text]="date.get()" />
      }
    </Flex>
  }
</Flex>
