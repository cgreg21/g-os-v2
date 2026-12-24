<StBoxLayout class="g-os-menu-tiles" [orientation]="1" [xExpand]="true">
  @for (row of rows(); track row.key) {
    <GosGridRow class="g-os-menu-tile-row" [xExpand]="true">
      @for (tile of row.tiles; track tile.key) {
        <StButton [class]="tileClass(tile)" [checked]="tile.active === true" [reactive]="tile.sensitive !== false" [canFocus]="tile.sensitive !== false"
          [trackHover]="true" [xExpand]="true" [accessibleName]="tile.accessibleName ?? tile.label" (clicked)="tile.activate()">
          <StBoxLayout [orientation]="1" [xAlign]="2" [yAlign]="2">
            @if (tile.picture) {
              <StDrawingArea class="g-os-menu-tile-picture" [reactive]="false" [width]="72" [height]="42" [draw]="tile.picture" [xAlign]="2" />
            }
            <StIcon [iconName]="tile.iconName ?? ''" [iconSize]="20" [visible]="Boolean(tile.iconName)" [xAlign]="2" />
            <StLabel class="g-os-menu-tile-label" [text]="tile.label" [visible]="!tile.iconOnly" [xAlign]="2" ellipsize="end" />
          </StBoxLayout>
        </StButton>
      }
    </GosGridRow>
  }
</StBoxLayout>
