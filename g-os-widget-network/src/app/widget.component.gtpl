<Flex direction="column" gap="4" class="g-os-network">
  @if (isTopbar()) {
    <Flex direction="row" gap="10" class="g-os-network-topbar">
      <GefLabel styleClass="g-os-network-down" [cssStyle]="rateStyle()" [text]="down.get()" />
      <GefLabel styleClass="g-os-network-up" [cssStyle]="rateStyle()" [text]="up.get()" />
    </Flex>
  } @else {
    <GefLabel styleClass="g-os-network-down" [cssStyle]="rateStyle()" [text]="down.get()" />
    @if (showUpload()) {
      <GefLabel styleClass="g-os-network-up" [cssStyle]="rateStyle()" [text]="up.get()" />
    }
  }
</Flex>
