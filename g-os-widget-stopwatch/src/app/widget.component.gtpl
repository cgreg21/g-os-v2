<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true">
  <Flex class="g-os-utility-header">
    <GefIcon iconName="preferences-system-time-symbolic" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [text]="'Chronomètre'" />
  </Flex>
  <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true" [yExpand]="true" [yAlign]="2">
    <Flex [direction]="'column'" [xAlign]="2" [ref]="refs.ring" />
    <Flex gap="6" [xAlign]="2">
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="toggle()">
        <GefIcon [iconName]="playIcon()" [size]="16" />
      </StButton>
      <GefButton styleClass="button flat g-os-widget-button g-os-widget-plus" accessibleName="Enregistrer un tour"
        label="+" [disabled]="!running()" [opacity]="running() ? 255 : 128" (clicked)="lap()" />
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Réinitialiser le chronomètre" [reactive]="time() > 0" [opacity]="time() === 0 ? 128 : 255" [canFocus]="true" [trackHover]="true" (clicked)="reset()">
        <GefIcon iconName="view-refresh-symbolic" [size]="16" />
      </StButton>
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
</Flex>
