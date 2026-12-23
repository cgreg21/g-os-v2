<Flex direction="column" gap="6" justify="center" [class]="rootClass()">
  @if (devices.get().length === 0) {
    @if (isDock()) {
      <GefIcon styleClass="g-os-batteries-empty" iconName="battery-missing-symbolic" [size]="sizes().icon" />
    } @else {
      <GefLabel [styleClass]="isTopbar() ? 'g-os-batteries-topbar' : 'g-os-batteries-status'" [cssStyle]="textStyle()" [text]="status.get()" />
    }
  } @else if (isBars()) {
    <Flex direction="row" justify="center" align="center">
      @for (battery of shown(); track battery.key) {
        <g-os-battery-meter [icon]="battery.icon" [level]="battery.percentage" [sizes]="sizes()" [stacked]="!isTopbar()"
          [levelStyle]="levelStyle(battery)" [text]="barText(battery)" [textStyle]="textStyle()" />
      }
    </Flex>
  } @else if (isTopbar()) {
    <GefLabel styleClass="g-os-batteries-topbar" [cssStyle]="textStyle()" [text]="summary()" />
  } @else if (isRings()) {
    <Flex direction="row" justify="center" class="g-os-batteries-rings">
      @for (battery of devices.get(); track battery.key) {
        <Flex direction="column" gap="4" class="g-os-batteries-item">
          <g-os-battery-ring [value]="battery.percentage" [size]="ringSize()" [tint]="tintOf(battery)" [track]="context().config.color" />
          <GefLabel styleClass="g-os-batteries-percent" [xAlign]="2" [cssStyle]="textStyle()" [text]="percentOf(battery)" />
          <GefLabel styleClass="g-os-batteries-name" [xAlign]="2" [cssStyle]="textStyle()" [text]="battery.name" />
        </Flex>
      }
    </Flex>
  } @else {
    @for (battery of devices.get(); track battery.key) {
      <Flex direction="row" gap="8" class="g-os-batteries-row">
        <GefIcon styleClass="g-os-batteries-icon" [iconName]="battery.icon" />
        <GefLabel styleClass="g-os-batteries-name" [cssStyle]="textStyle()" [text]="battery.name" />
        <GefLabel styleClass="g-os-batteries-percent" [cssStyle]="textStyle()" [text]="percentOf(battery)" />
      </Flex>
    }
  }
</Flex>
