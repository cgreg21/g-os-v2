<StButton class="g-os-dock-item g-os-dock-app-folder" [accessibleName]="name()" [canFocus]="true" [reactive]="true"
  [trackHover]="true" [style]="'padding(): ' + padding() + 'px;'">
  <StBoxLayout class="g-os-dock-app-folder-preview" [orientation]="1" [width]="iconSize()" [height]="iconSize()">
    @for (row of rows(); track row.key) {
      <StBoxLayout>
        @for (cell of row.cells; track cell.key) {
          <StIcon [gicon]="cell.gicon" [fallbackGicon]="fallbackGicon" [iconSize]="cellSize()" style="margin: 2px;" />
        }
      </StBoxLayout>
    }
  </StBoxLayout>
</StButton>
