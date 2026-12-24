<GosOverlay [width]="size()" [height]="size()">
  <StDrawingArea [class]="'g-os-menu-gauge g-os-menu-gauge-' + tone()" [reactive]="false" [width]="size()" [height]="size()" [draw]="draw()" />
  <StIcon [gicon]="gicon()" [iconSize]="Math.round(size() * 0.42)" [xAlign]="2" [yAlign]="2" />
</GosOverlay>
