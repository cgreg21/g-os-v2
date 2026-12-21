<Flex direction="column" gap="4" class="g-os-battery">
  <GefLabel styleClass="g-os-battery-level" [cssStyle]="levelStyle()" [text]="level.get()" />
  @if (showState()) {
    <GefLabel styleClass="g-os-battery-state" [cssStyle]="textStyle()" [text]="state.get()" />
  }
  @if (showTime()) {
    <GefLabel styleClass="g-os-battery-time" [cssStyle]="textStyle()" [text]="remaining.get()" />
  }
</Flex>
