<Flex class="g-os-media-dock" [direction]="'row'" [xExpand]="true" [yExpand]="true" [reactive]="true" [trackHover]="true" [ref]="refs.root">
  <StWidget class="g-os-media-cover" [yAlign]="2" [style]="coverStyle()" [ref]="refs.cover">
    <StBoxLayout [x]="centred(sizes().play)" [y]="centred(sizes().play)" [visible]="buttonShown()">
      <GefButton styleClass="button g-os-media-control g-os-media-over" [accessibleName]="play().name"
        [width]="sizes().play" [height]="sizes().play" [iconName]="play().icon" [iconSize]="sizes().playIcon" (clicked)="run()('playPause')" />
    </StBoxLayout>
    <StBoxLayout [x]="centred(sizes().empty)" [y]="centred(sizes().empty)" [visible]="state().cover === '' && !buttonShown()">
      <GefIcon iconName="audio-x-generic-symbolic" [size]="sizes().empty" />
    </StBoxLayout>
    <StDrawingArea class="g-os-media-line" [x]="7" [y]="sizes().cover - 8" [width]="sizes().cover - 14" [height]="3"
      [visible]="square() && position() !== null" [draw]="line()" />
  </StWidget>
  <Flex class="g-os-media-dock-side" [direction]="'column'" [xExpand]="true" [yAlign]="2" [visible]="!square()">
    <GefScrollingLabel styleClass="g-os-media-title" [text]="state().title" [visible]="!controlsShown()" />
    <GefScrollingLabel styleClass="g-os-media-artist" [text]="state().artist" [visible]="!controlsShown()" />
    <Flex class="g-os-media-controls" [direction]="'row'" [xAlign]="2" [visible]="controlsShown()">
      @for (control of controls(); track control.action) {
        <GefButton [styleClass]="control.style" [accessibleName]="control.name"
          [disabled]="!control.enabled" [opacity]="control.enabled ? 255 : 128" [visible]="control.visible"
          [width]="sizes().control" [height]="sizes().control" [iconName]="control.icon" [iconSize]="sizes().controlIcon"
          (clicked)="run()(control.action)" />
      }
    </Flex>
    <StDrawingArea class="g-os-media-line g-os-media-dock-line" [xExpand]="true" [height]="3" [visible]="position() !== null" [draw]="line()" />
  </Flex>
</Flex>
