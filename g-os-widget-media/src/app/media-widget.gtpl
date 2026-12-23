<Flex [class]="isTopbar() ? 'g-os-media-topbar' : rootClass()" [direction]="isTopbar() ? 'row' : (vertical() ? 'column' : 'row')"
  [xExpand]="!isTopbar()" [yExpand]="isConstrained()" [yAlign]="isTopbar() ? 2 : 0" [visible]="!isTopbar() || state().player !== null"
  [justify]="isConstrained() ? 'center' : 'start'">
  @if (isTopbar()) {
    <GefButton styleClass="button g-os-media-control g-os-media-control-primary" accessibleName="Lecture ou pause"
      [disabled]="!state().canPlay" [iconName]="playIcon()" [iconSize]="metrics().controlIcon" (clicked)="run('playPause')" />
    <GefScrollingLabel styleClass="g-os-media-title" [text]="topbarTitle()" />
  } @else {
    @if (isSquare()) {
      <GefIcon styleClass="g-os-media-artwork" iconName="audio-x-generic" fallbackIconName="audio-x-generic"
        [size]="iconPixels()" [gicon]="cover()" />
    } @else {
      <Flex class="g-os-media-header" [direction]="'row'" [xExpand]="!verticalDock()" [xAlign]="verticalDock() ? 2 : 0" [yAlign]="2">
        <GefButton styleClass="button g-os-media-cover" accessibleName="Ouvrir le lecteur" [yAlign]="2"
          [disabled]="state().player === null" [opacity]="state().player !== null ? 255 : 128"
          iconName="audio-x-generic" fallbackIconName="audio-x-generic" iconStyleClass="g-os-media-artwork"
          [iconSize]="metrics().cover" [gicon]="cover()" (clicked)="run('raise')" />
        <Flex class="g-os-media-info" [direction]="'column'" [xExpand]="true" [yAlign]="2" [visible]="infoShown()">
          <GefScrollingLabel styleClass="g-os-media-title" [text]="state().title" [visible]="!verticalDock()" />
          <GefScrollingLabel styleClass="g-os-media-artist" [text]="state().artist" [visible]="!verticalDock() && metrics().showArtist" />
          <GefScrollingLabel styleClass="g-os-media-identity" [text]="state().identity" [visible]="!verticalDock() && metrics().showIdentity" />
        </Flex>
      </Flex>
      @if (isPanel()) {
        <Flex [direction]="'column'" [xExpand]="true" [ref]="refs.progress" />
      }
      <Flex class="g-os-media-controls" [direction]="verticalDock() ? 'column' : 'row'" [xAlign]="2" [yAlign]="2" [visible]="controlsShown()">
        @for (control of controls(); track control.action) {
          <GefButton [styleClass]="control.style" [accessibleName]="control.name"
            [disabled]="!control.enabled" [opacity]="control.enabled ? 255 : 128" [visible]="control.visible"
            [width]="metrics().control" [height]="metrics().control" [iconName]="control.icon" [iconSize]="metrics().controlIcon"
            (clicked)="run(control.action)" />
        }
      </Flex>
    }
  }
</Flex>
