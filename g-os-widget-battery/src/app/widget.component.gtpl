<Flex justify="center" direction="column" gap="4" class="g-os-battery">
  <GefLabel styleClass="g-os-battery-level" [cssStyle]="levelStyle()" [xAlign]="2" [text]="level.get()" />
  @if (showState()) {
    <GefLabel styleClass="g-os-battery-state" [cssStyle]="textStyle()" [xAlign]="2" [text]="state.get()" />
  }
  @if (showTime()) {
    <GefLabel styleClass="g-os-battery-time" [cssStyle]="textStyle()" [xAlign]="2" [text]="remaining.get()" />
  }
</Flex>
