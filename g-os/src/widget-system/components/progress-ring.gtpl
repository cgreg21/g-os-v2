<GosOverlay class="g-os-widget-progress-ring" [width]="size()" [height]="size()">
  <StDrawingArea class="g-os-widget-ring-drawing" [reactive]="false" [width]="size()" [height]="size()" [ref]="refs.area" />
  <StLabel class="g-os-widget-ring-label" [text]="round(value.get()) + '%'" [ref]="refs.label" />
</GosOverlay>
