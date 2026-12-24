<StButton class="g-os-dock-pile-row" [accessibleName]="name()" [canFocus]="active()" [reactive]="active()" [trackHover]="active()"
  [height]="height()" [xExpand]="true" [xAlign]="3" (clicked)="open()?.()">
  <StBoxLayout>
    <StBin class="popup-menu-content g-os-dock-pile-surface" [yAlign]="2" #surface>
      <StLabel [class]="textClass()" [style]="textStyle()" [text]="name()" [yAlign]="2" ellipsize="end" />
    </StBin>
    <GosOverlay [style]="'margin-left: ' + gap() + 'px;'" [yAlign]="2" #picture>
      <StIcon [gicon]="gicon()" [iconSize]="iconSize()" [opacity]="icon() ? 255 : 0" #icon />
    </GosOverlay>
    <StBin [width]="dotSpace()" [yAlign]="2">
      <StWidget class="app-grid-running-dot g-os-dock-pile-dot" [visible]="running()" [xAlign]="2" [yAlign]="2" #dot />
    </StBin>
  </StBoxLayout>
</StButton>
