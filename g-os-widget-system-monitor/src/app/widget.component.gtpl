<Flex [class]="rootClass()" direction="row" justify="center">
  <Flex direction="row" align="center" [gap]="sizes().spacing">
    <g-os-monitor-meter [icon]="cpuIcon" [level]="levels.get().cpu" [sizes]="sizes()" [stacked]="isStacked()" />
    <g-os-monitor-meter [icon]="ramIcon" [level]="levels.get().ram" [sizes]="sizes()" [stacked]="isStacked()" />
  </Flex>
</Flex>
