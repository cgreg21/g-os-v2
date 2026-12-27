<StButton class="g-os-dock-arc-item" [accessibleName]="name()" [canFocus]="true" [reactive]="true" [trackHover]="true" (clicked)="open()()">
  <StBin class="popup-menu-content g-os-dock-pile-surface" [style]="'border-radius: ' + size() / 2 + 'px;'" [width]="size()" [height]="size()" #surface>
    <GosOverlay [xAlign]="2" [yAlign]="2" #picture>
      <StIcon [gicon]="gicon()" [iconSize]="iconSize()" #icon />
    </GosOverlay>
  </StBin>
</StButton>
