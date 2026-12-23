<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true" justify="center">
  <Flex class="g-os-utility-header" [xAlign]="2">
    <GefIcon [iconName]="skyIcon()" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [text]="title()" />
  </Flex>
  <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
    <GefLabel styleClass="g-os-utility-value" [xAlign]="2" [text]="valueText()" />
    <GefLabel styleClass="g-os-world-clock-date" [xAlign]="2" [text]="date.get()" />
  </Flex>
</Flex>
