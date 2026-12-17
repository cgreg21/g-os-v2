<StBoxLayout class="g-os-dock-folder-grid" [orientation]="1" [style]="'spacing: ' + rowSpacing() + 'px;'">
  @for (row of rows(); track row.key) {
    <StBoxLayout class="g-os-dock-folder-grid-row" [style]="'spacing: ' + columnSpacing() + 'px;'">
      @for (item of row.items; track item.key) {
        <GosActor [actor]="item.actor" />
      }
    </StBoxLayout>
  }
</StBoxLayout>
