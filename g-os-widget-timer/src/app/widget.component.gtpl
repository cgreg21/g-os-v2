<Flex [class]="rootClass()" [direction]="'column'" [xExpand]="true">
  <Flex class="g-os-utility-header">
    <GefIcon iconName="alarm-symbolic" [size]="16" />
    <GefLabel styleClass="g-os-utility-title" [text]="title()" />
  </Flex>
  <Flex class="g-os-utility-body" [direction]="'column'" [xExpand]="true" [yExpand]="true" [yAlign]="2">
    <Flex [direction]="'column'" [xAlign]="2" [ref]="refs.ring" />
    <Flex gap="6" [xAlign]="2">
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Démarrer ou mettre en pause" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="toggle()">
        <GefIcon [iconName]="playIcon()" [size]="16" />
      </StButton>
      <StButton class="icon-button flat g-os-widget-button" accessibleName="Réinitialiser le minuteur" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="reset()">
        <GefIcon iconName="view-refresh-symbolic" [size]="16" />
      </StButton>
      @for (minutes of presets; track minutes) {
        <GefButton styleClass="button flat g-os-widget-button timer-widget-preset" [accessibleName]="'Lancer ' + minutes + ' minutes'"
          [label]="minutes + '′'" [width]="28" (clicked)="start(minutes)" />
      }
    </Flex>
  </Flex>
</Flex>
