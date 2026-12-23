<Flex [class]="rootClass()" [direction]="isDesktop() ? 'column' : 'row'" [xExpand]="!isTopbar()" [yExpand]="isConstrained()"
  [yAlign]="isTopbar() ? 2 : 0" [visible]="!isTopbar() || state().player !== null"
  [accessibleName]="trackName()">
  @if (isTopbar()) {
    <GefButton styleClass="button g-os-media-control g-os-media-control-primary" accessibleName="Lecture ou pause"
      [disabled]="!state().canPlay" [iconName]="playIcon()" [iconSize]="metrics().controlIcon" (clicked)="run('playPause')" />
    <GefScrollingLabel styleClass="g-os-media-title" [text]="trackName()" />
  } @else if (isDesktop()) {
    <Flex class="g-os-media-header" [direction]="'row'" [xExpand]="true" [yExpand]="isConstrained()" [yAlign]="1">
      <StButton class="g-os-media-cover" accessibleName="Ouvrir le lecteur" [yAlign]="2" [style]="coverStyle()" [canFocus]="true"
        [reactive]="state().player !== null" [opacity]="state().player !== null ? 255 : 128" (clicked)="run('raise')">
        @if (state().cover === '') {
          <GefIcon iconName="audio-x-generic-symbolic" [size]="metrics().cover / 2" />
        }
      </StButton>
      <Flex class="g-os-media-info" [direction]="'column'" [xExpand]="true" [yAlign]="2">
        <GefScrollingLabel styleClass="g-os-media-title" [text]="state().title" />
        <GefScrollingLabel styleClass="g-os-media-artist" [text]="state().artist" [visible]="metrics().showArtist" />
        <GefScrollingLabel styleClass="g-os-media-identity" [text]="state().identity" [visible]="metrics().showIdentity" />
      </Flex>
    </Flex>
    @if (isPanel()) {
      <Flex [direction]="'column'" [xExpand]="true" [ref]="refs.progress" />
    }
    <Flex class="g-os-media-controls" [direction]="'row'" [xAlign]="2" [yAlign]="2">
      @for (control of controls(); track control.action) {
        <GefButton [styleClass]="control.style" [accessibleName]="control.name"
          [disabled]="!control.enabled" [opacity]="control.enabled ? 255 : 128" [visible]="control.visible"
          [width]="metrics().control" [height]="metrics().control" [iconName]="control.icon" [iconSize]="metrics().controlIcon"
          (clicked)="run(control.action)" />
      }
    </Flex>
  } @else {
    <g-os-media-dock [state]="state()" [position]="position.get()" [iconSize]="iconPixels()" [square]="isSquare()" [angle]="dockAngle()" [run]="run" />
  }
</Flex>
