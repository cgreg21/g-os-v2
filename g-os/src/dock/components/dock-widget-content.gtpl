<StBoxLayout [class]="styleClass()" [orientation]="1" [width]="width()" [height]="height()" [ref]="refs.content">
  <StBoxLayout [orientation]="1" [yExpand]="true" [yAlign]="2">
    <StLabel class="g-os-dock-widget-primary" [ref]="refs.primary" />
    <StLabel class="g-os-dock-widget-secondary" [ref]="refs.secondary" />
  </StBoxLayout>
</StBoxLayout>
