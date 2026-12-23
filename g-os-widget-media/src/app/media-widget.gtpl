<Flex class="g-os-media-view" [direction]="'column'" [xExpand]="true" [yExpand]="isConstrained()">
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
      <StButton [class]="control.style" [accessibleName]="control.name"
        [reactive]="control.enabled" [opacity]="control.enabled ? 255 : 128" [visible]="control.visible"
        [width]="metrics().control" [height]="metrics().control"
        [canFocus]="true" [trackHover]="true" (clicked)="run(control.action)">
        <GefIcon [iconName]="control.icon" [size]="metrics().controlIcon" />
      </StButton>
    }
  </Flex>
</Flex>
