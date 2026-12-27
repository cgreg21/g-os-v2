<StButton class="g-os-dock-widget overview-tile" style="padding: 0;" [accessibleName]="accessibleName()" [width]="width()" [height]="height()"
  [reactive]="true" [canFocus]="true" [trackHover]="true" #button>
  <StWidget [width]="width()" [height]="height()" #viewport>
    <StWidget [width]="width()" [height]="height()" #highlight />
  </StWidget>
</StButton>
