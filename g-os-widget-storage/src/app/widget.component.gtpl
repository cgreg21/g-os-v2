<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true">
  <Flex class="g-os-utility-header">
    <GefIcon iconName="drive-harddisk-symbolic" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [text]="'Stockage'" />
  </Flex>
  <Flex class="storage-widget-summary" [xExpand]="true" [yExpand]="true" [yAlign]="2">
    <Flex [direction]="'column'" [ref]="refs.ring" />
    <Flex class="storage-widget-details" [direction]="'column'" [yAlign]="2">
      <GefLabel styleClass="g-os-utility-value" [text]="view.get().valueText" />
      <GefLabel [text]="view.get().totalText" />
      <GefLabel [styleClass]="view.get().full ? 'storage-widget-path storage-widget-full' : 'storage-widget-path'" [text]="view.get().pathText" />
    </Flex>
  </Flex>
</Flex>
