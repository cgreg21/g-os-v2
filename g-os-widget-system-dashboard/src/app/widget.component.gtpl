<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true">
  <Flex class="g-os-utility-header">
    <GefIcon [gicon]="cpuIcon" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [text]="'Système'" [expand]="true" />
    <GefLabel [styleClass]="heat.get().hot ? 'system-dashboard-heat system-dashboard-hot' : 'system-dashboard-heat'" [text]="heat.get().text" />
  </Flex>
  <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
    <Flex [direction]="'row'">
      <g-os-dashboard-gauge [gauge]="processor.get()" [width]="sizes().column" [createRing]="createRing" />
      <g-os-dashboard-gauge [gauge]="memory.get()" [width]="sizes().column" [createRing]="createRing" />
      <g-os-dashboard-gauge [gauge]="disk.get()" [width]="sizes().column" [createRing]="createRing" />
    </Flex>
    <Flex [direction]="'column'" [visible]="sizes().curveHeight > 0" [ref]="refs.curve" />
  </Flex>
</Flex>
