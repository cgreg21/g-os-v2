<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause"
      [iconName]="playIcon()" (clicked)="toggle()" />
    <GefLabel [styleClass]="valueClass()" [yAlign]="2" [text]="view.get().text" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'preferences-system-time'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="'Minuteur'" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'preferences-system-time'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      } @else {
        <GefLabel [styleClass]="valueClass()" [text]="view.get().text" />
      }
      @if (!isDock()) {
        <GefProgressRing [size]="68" [value]="view.get().ring" [label]="view.get().ringLabel" />
        <Flex gap="6">
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause"
            [iconName]="playIcon()" (clicked)="toggle()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Réinitialiser le minuteur"
            iconName="view-refresh" (clicked)="reset()" />
        </Flex>
      }
    </Flex>
  }
</Flex>
