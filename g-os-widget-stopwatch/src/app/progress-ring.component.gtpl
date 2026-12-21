<StWidget class="g-os-widget-progress-ring" [width]="size()" [height]="size()" [ref]="refs.stack">
  <StDrawingArea class="g-os-widget-ring-drawing" [reactive]="false" [width]="size()" [height]="size()" [ref]="refs.area" />
  <GefLabel styleClass="g-os-widget-ring-label" [xAlign]="2" [yAlign]="2" [text]="label()" />
</StWidget>
