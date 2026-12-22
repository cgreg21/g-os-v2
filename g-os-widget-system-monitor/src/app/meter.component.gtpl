<Flex [direction]="stacked() ? 'column' : 'row'" [gap]="sizes().gap" align="center">
  @if (!stacked()) {
    <GefIcon styleClass="system-monitor-icon" [gicon]="icon()" [size]="sizes().icon" />
  }
  <Flex class="system-monitor-track" direction="column" justify="end" align="center" [width]="sizes().barWidth" [height]="sizes().barHeight">
    <StWidget class="system-monitor-level" [width]="sizes().barWidth" [height]="filled()" />
  </Flex>
  @if (stacked()) {
    <GefIcon styleClass="system-monitor-icon" [gicon]="icon()" [size]="sizes().icon" />
  }
</Flex>
