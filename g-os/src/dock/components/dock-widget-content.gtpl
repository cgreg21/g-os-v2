<StBoxLayout [class]="styleClass()" [orientation]="1" [width]="width()" [height]="height()" #content>
  <StBoxLayout [orientation]="1" [yExpand]="true" [yAlign]="2">
    <StLabel class="g-os-dock-widget-primary" #primary />
    <StLabel class="g-os-dock-widget-secondary" #secondary />
  </StBoxLayout>
</StBoxLayout>
