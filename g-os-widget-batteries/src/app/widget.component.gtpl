<Flex direction="column" gap="6" class="g-os-batteries">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-batteries-topbar" [cssStyle]="textStyle()" [text]="devices.get().length === 0 ? status.get() : summary()" />
  } @else if (devices.get().length === 0) {
    <GefLabel styleClass="g-os-batteries-status" [cssStyle]="textStyle()" [text]="status.get()" />
  } @else if (isRings()) {
    <Flex direction="row" gap="12" class="g-os-batteries-rings">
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
