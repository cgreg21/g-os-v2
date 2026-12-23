<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause"
      [iconName]="playIcon()" (clicked)="toggle()" />
    <GefLabel [styleClass]="valueClass()" [yAlign]="2" [text]="view.get().text" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'preferences-system-time'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="title.get()" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'preferences-system-time'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      }
      @if (isDock() && !isSquareDock()) {
        <GefLabel [styleClass]="valueClass()" [text]="view.get().text" />
      }
      @if (!isDock()) {
        <Flex [direction]="'column'" [xAlign]="2" [ref]="refs.ring" />
        <Flex gap="6" [xAlign]="2">
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause"
            [iconName]="playIcon()" (clicked)="toggle()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Réinitialiser le minuteur"
            iconName="view-refresh" (clicked)="reset()" />
          @for (minutes of presets; track minutes) {
            <GefButton styleClass="button flat g-os-widget-button timer-widget-preset" [accessibleName]="'Lancer ' + minutes + ' minutes'"
              [label]="minutes + '′'" [width]="28" (clicked)="start(minutes)" />
          }
        </Flex>
      }
    </Flex>
  }
</Flex>
