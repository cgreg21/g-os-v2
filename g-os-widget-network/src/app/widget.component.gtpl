<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" justify="center">
  @if (isTopbar()) {
    <Flex direction="row" class="g-os-network-topbar">
      <GefLabel styleClass="g-os-network-rate" [cssStyle]="rateStyle()" [text]="down.get()" />
      @if (up.get() !== '') {
        <GefLabel styleClass="g-os-network-rate" [cssStyle]="rateStyle()" [text]="up.get()" />
      }
    </Flex>
  }
  @if (isSquareDock()) {
    <GefIcon [iconName]="'network-transmit-receive'" [size]="iconSize()" />
  }
  @if (isDock() && !isSquareDock()) {
    <Flex direction="column">
      <GefLabel [cssStyle]="rateStyle()" [xAlign]="2" [text]="down.get()" />
      @if (up.get() !== '') {
        <GefLabel [cssStyle]="rateStyle()" [xAlign]="2" [text]="up.get()" />
      }
    </Flex>
  }
  @if (isDesktop() && !sizes()) {
    <Flex direction="column" gap="4">
      <GefLabel [cssStyle]="rateStyle()" [text]="down.get()" />
      @if (showUpload() && up.get() !== '') {
        <GefLabel [cssStyle]="rateStyle()" [text]="up.get()" />
      }
    </Flex>
  }
  @if (isDesktop() && sizes()) {
    <Flex direction="row" gap="16">
      <Flex direction="column" gap="4" [width]="columnWidth()">
        <GefLabel styleClass="g-os-network-name" [text]="'Réception'" />
        <GefLabel [cssStyle]="rateStyle()" [text]="down.get()" />
        <Flex direction="column" [style]="colorStyle()" [ref]="refs.down" />
      </Flex>
      @if (showUpload()) {
        <Flex direction="column" gap="4" [width]="columnWidth()">
          <GefLabel styleClass="g-os-network-name" [text]="'Envoi'" />
          <GefLabel [cssStyle]="rateStyle()" [text]="up.get()" />
          <Flex direction="column" [style]="colorStyle()" [ref]="refs.up" />
        </Flex>
      }
    </Flex>
  }
</Flex>
