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
      } @else {
        <GefLabel styleClass="g-os-utility-value" [text]="timeText()" />
      }
      @if (!isDock()) {
        <GefProgressRing [size]="60" [value]="ringValue()" [label]="timeText()" />
        <Flex gap="6">
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause"
            [iconName]="playIcon()" (clicked)="toggle()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Enregistrer un tour"
            iconName="list-add" (clicked)="lap()" />
          <GefButton styleClass="icon-button flat g-os-widget-button" accessibleName="Réinitialiser le chronomètre"
            iconName="view-refresh" (clicked)="reset()" />
        </Flex>
        <Flex [direction]="'column'">
          @for (lap of laps(); track lap.key) {
            <GefLabel styleClass="g-os-stopwatch-lap" [text]="lap.text" />
          }
        </Flex>
      }
    </Flex>
  }
</Flex>
