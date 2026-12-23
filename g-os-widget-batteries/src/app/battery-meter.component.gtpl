<Flex [style]="placeStyle()" [direction]="stacked() ? 'column' : 'row'" [gap]="sizes().gap" align="center">
  @if (!stacked()) {
    <GefIcon styleClass="g-os-batteries-meter-icon" [iconName]="icon()" [size]="sizes().icon" [cssStyle]="iconStyle()" />
  }
  <Flex class="g-os-batteries-track" direction="column" justify="end" align="center" [style]="trackStyle()">
    <StWidget class="g-os-batteries-level" [style]="levelStyle()" [width]="sizes().barWidth" [height]="filled()" />
  </Flex>
  @if (stacked()) {
    <GefIcon styleClass="g-os-batteries-meter-icon" [iconName]="icon()" [size]="sizes().icon" [cssStyle]="iconStyle()" />
  }
  @if (text()) {
    <GefLabel styleClass="g-os-batteries-percent" [cssStyle]="textStyle()" [text]="text()" />
  }
</Flex>
