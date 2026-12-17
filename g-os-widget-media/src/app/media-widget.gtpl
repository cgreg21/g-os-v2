<StBoxLayout [class]="rootClass()" [orientation]="vertical() ? 1 : 0" [xExpand]="true" [yExpand]="isConstrained()"
  [ref]="refs.root">
  @if (isSquare()) {
    <StIcon class="g-os-media-artwork" icon-name="audio-x-generic" fallback-icon-name="audio-x-generic"
      style="-st-icon-style: regular;" [iconSize]="iconPixels()" [gicon]="cover()" />
  } @else {
    <StBoxLayout class="g-os-media-header" [orientation]="0" [xExpand]="!verticalDock()" [xAlign]="verticalDock() ? 2 : 0" [yAlign]="2">
      <StButton class="button g-os-media-cover" accessible-name="Ouvrir le lecteur" [trackHover]="true" [yAlign]="2"
        [reactive]="state().player !== null" [canFocus]="state().player !== null" [opacity]="state().player !== null ? 255 : 128"
        (clicked)="run('raise')">
        <StIcon class="g-os-media-artwork" icon-name="audio-x-generic" fallback-icon-name="audio-x-generic"
          style="-st-icon-style: regular;" [iconSize]="metrics().cover" [gicon]="cover()" />
      </StButton>
      <StBoxLayout class="g-os-media-info" [orientation]="1" [xExpand]="true" [yAlign]="2" [visible]="infoShown()" [ref]="refs.info">
        <g-os-scrolling-label styleClass="g-os-media-title" [text]="state().title" [visible]="!verticalDock()" />
        <g-os-scrolling-label styleClass="g-os-media-artist" [text]="state().artist" [visible]="!verticalDock() && metrics().showArtist" />
        <g-os-scrolling-label styleClass="g-os-media-identity" [text]="state().identity" [visible]="!verticalDock() && metrics().showIdentity" />
      </StBoxLayout>
    </StBoxLayout>
    <StBoxLayout class="g-os-media-controls" [orientation]="verticalDock() ? 1 : 0" [xAlign]="2" [yAlign]="2" [visible]="controlsShown()">
      @for (control of controls(); track control.action) {
        <StButton [class]="control.style" [accessibleName]="control.name" [trackHover]="true"
          [reactive]="control.enabled" [canFocus]="control.enabled" [opacity]="control.enabled ? 255 : 128" [visible]="control.visible"
          [width]="metrics().control" [height]="metrics().control" (clicked)="run(control.action)">
          <StIcon style="-st-icon-style: regular;" [iconName]="control.icon" [iconSize]="metrics().controlIcon" />
        </StButton>
      }
    </StBoxLayout>
  }
</StBoxLayout>
