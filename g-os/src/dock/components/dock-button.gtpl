<StButton [class]="'g-os-dock-item overview-tile' + (styleClass() ? ' ' + styleClass() : '')" [accessibleName]="name()" [canFocus]="true"
  [reactive]="true" [trackHover]="true" [style]="'padding: ' + padding() + 'px;'">
  <StIcon [gicon]="icon()" [fallbackGicon]="fallbackIcon()" [iconSize]="iconSize()" />
</StButton>
