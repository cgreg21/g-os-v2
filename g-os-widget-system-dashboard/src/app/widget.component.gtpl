<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefLabel styleClass="g-os-topbar-text" [text]="view.get().top" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'utilities-system-monitor'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="'Tableau de bord système'" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'utilities-system-monitor'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      } @else {
        <GefLabel styleClass="g-os-utility-value" [text]="view.get().value" />
      }
      @if (isDesktop()) {
        <GefLabel [text]="view.get().memory" />
        <GefLabel [text]="view.get().disk" />
        <GefLabel [text]="view.get().temperature" />
      }
    </Flex>
  }
</Flex>
