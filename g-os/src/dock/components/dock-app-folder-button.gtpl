<StButton class="g-os-dock-item overview-tile g-os-dock-app-folder" [accessibleName]="name()" [canFocus]="true" [reactive]="true"
  [trackHover]="true" [style]="'padding: ' + padding() + 'px;'">
  <StWidget [class]="previewClass()" [width]="layout().width" [height]="layout().height" [ref]="refs.preview" />
</StButton>
