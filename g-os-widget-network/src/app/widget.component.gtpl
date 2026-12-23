<Flex [class]="rootClass()" direction="column" justify="center">
  @if (!sizes()) {
    <Flex direction="column" gap="4">
      <GefLabel [cssStyle]="rateStyle()" [text]="down.get()" />
      @if (showUpload() && up.get() !== '') {
        <GefLabel [cssStyle]="rateStyle()" [text]="up.get()" />
      }
    </Flex>
  }
  @if (sizes()) {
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
