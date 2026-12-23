<Flex direction="column" justify="center" [class]="rootClass()">
  @if (isBars()) {
    <Flex direction="row" justify="center" align="center">
      @for (battery of shown(); track battery.key) {
        <g-os-battery-meter [icon]="battery.icon" [level]="battery.percentage" [sizes]="sizes()" [stacked]="isStacked()" [index]="$index"
          [levelStyle]="levelStyle(battery)" [text]="barText(battery)" [textStyle]="textStyle(sizes().text)" />
      }
    </Flex>
  } @else if (isTopbar()) {
    <GefLabel styleClass="g-os-batteries-topbar" [cssStyle]="textStyle(topbarText)" [text]="summary()" />
  } @else if (isRings()) {
    <Flex direction="row" justify="center" align="center">
      @for (battery of devices.get(); track battery.key) {
        <Flex direction="column" gap="4" [style]="ringStyle($index)">
          <g-os-battery-ring [value]="battery.percentage" [size]="rings().ring" [tint]="tintOf(battery)" [track]="context().config.color" />
          <GefLabel styleClass="g-os-batteries-percent" [xAlign]="2" [cssStyle]="textStyle(rings().text)" [text]="percentOf(battery)" />
          <GefLabel styleClass="g-os-batteries-name" [xAlign]="2" [cssStyle]="textStyle(rings().text)" [text]="battery.name" />
        </Flex>
      }
    </Flex>
  } @else {
    @for (battery of devices.get(); track battery.key) {
      <Flex direction="row" justify="space-between" align="center" [style]="rowStyle()">
        <Flex direction="row" gap="10" align="center">
          <GefIcon styleClass="g-os-batteries-icon" [iconName]="battery.icon" [size]="rows().icon" />
          <GefLabel styleClass="g-os-batteries-name" [yAlign]="2" [cssStyle]="textStyle(rows().text)" [text]="battery.name" />
        </Flex>
        <GefLabel styleClass="g-os-batteries-percent" [yAlign]="2" [cssStyle]="textStyle(rows().text)" [text]="percentOf(battery)" />
      </Flex>
    }
  }
</Flex>
