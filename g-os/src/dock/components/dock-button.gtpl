<StButton [class]="'g-os-dock-item' + (styleClass() ? ' ' + styleClass() : '')" [accessibleName]="name()" [canFocus]="true"
  [reactive]="true" [trackHover]="true" [style]="'padding(): ' + padding() + 'px;'">
  <StIcon [gicon]="gicon()" [fallbackGicon]="fallbackGicon()" [iconSize]="iconSize()" />
</StButton>
