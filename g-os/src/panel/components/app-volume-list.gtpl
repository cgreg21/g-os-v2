<StBoxLayout [orientation]="1" [xExpand]="true">
  @for (app of owner().entries.get(); track app.key) {
    <StBoxLayout class="g-os-app-volume" [xExpand]="true">
      <StButton class="icon-button flat" [reactive]="true" [canFocus]="true" [trackHover]="true" [yAlign]="2"
        [accessibleName]="(app.muted.get() ? 'Rétablir le son de ' : 'Couper le son de ') + app.name" (clicked)="app.toggleMute()">
        <StIcon [gicon]="app.icon" [iconSize]="24" [opacity]="app.muted.get() ? 90 : 255" />
      </StButton>
      <StBoxLayout [orientation]="1" [xExpand]="true" [yAlign]="2">
        <StBoxLayout [xExpand]="true">
          <StLabel [text]="app.name" [xExpand]="true" ellipsize="end" />
          <StLabel class="device-subtitle" [text]="app.percentage.get()" />
        </StBoxLayout>
        <GosActor [actor]="app.slider" />
      </StBoxLayout>
    </StBoxLayout>
  }
</StBoxLayout>
