<Flex [class]="rootClass()" [direction]="isTopbar() ? 'row' : 'column'" [xExpand]="true">
  @if (isTopbar()) {
    <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause"
      [iconName]="playIcon()" (clicked)="toggle()" />
    <GefLabel styleClass="g-os-stopwatch-topbar" [yAlign]="2" [text]="timeText()" />
  } @else {
    <Flex class="g-os-utility-header" [visible]="isDesktop()">
      <GefIcon [iconName]="'appointment-soon'" [size]="16" cssStyle="-st-icon-style: regular;" />
      <GefLabel styleClass="g-os-utility-title" [text]="'Chronomètre'" />
    </Flex>
    <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
      @if (isSquareDock()) {
        <GefIcon [iconName]="'appointment-soon'" [size]="iconSize()" cssStyle="-st-icon-style: regular;" />
      }
      @if (isDock() && !isSquareDock()) {
        <GefLabel styleClass="g-os-utility-value" [text]="timeText()" />
      }
      @if (!isDock()) {
        <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true">
          <Flex [direction]="'column'" [xAlign]="2" [ref]="refs.ring" />
          <Flex gap="6" [xAlign]="2">
            <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause"
              [iconName]="playIcon()" (clicked)="toggle()" />
            <GefButton styleClass="button flat g-os-widget-button g-os-widget-plus" accessibleName="Enregistrer un tour"
              label="+" [disabled]="!running()" [opacity]="running() ? 255 : 128" (clicked)="lap()" />
            <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Réinitialiser le chronomètre"
              iconName="view-refresh" [disabled]="time() === 0" [opacity]="time() === 0 ? 128 : 255" (clicked)="reset()" />
          </Flex>
          <Flex [direction]="'column'" [xExpand]="true">
            @for (lap of laps(); track lap.key) {
              <Flex class="g-os-stopwatch-row" [xExpand]="true">
                <GefLabel styleClass="g-os-stopwatch-lap" [text]="lap.name" [expand]="true" />
                <GefLabel styleClass="g-os-stopwatch-time" [text]="lap.time" />
                <GefLabel styleClass="g-os-stopwatch-lap" [text]="lap.total" />
              </Flex>
            }
          </Flex>
        </Flex>
      }
    </Flex>
  }
</Flex>
