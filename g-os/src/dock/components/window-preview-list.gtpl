<StBoxLayout class="g-os-window-preview-list" [orientation]="horizontal() ? 0 : 1">
  @for (row of rows(); track row.id) {
    <StBoxLayout class="g-os-window-preview" [orientation]="1" [width]="width()">
      <StBoxLayout class="g-os-window-preview-header">
        <StLabel [text]="row.title" [xExpand]="true" [yAlign]="2" [style]="titleStyle()" [ref]="refs.title" />
        <StButton class="button g-os-window-preview-close" accessible-name="Fermer cette fenêtre" [canFocus]="true"
          [trackHover]="true" [ref]="row.closeRef" (clicked)="closeWindow(row.window)">
          <StIcon icon-name="window-close-symbolic" [iconSize]="16" />
        </StButton>
      </StBoxLayout>
      <StButton [canFocus]="true" [trackHover]="true" [accessibleName]="'Activer ' + row.name" [ref]="row.previewRef"
        (clicked)="activate(row.window)">
        <StWidget [width]="width()" [height]="row.viewportHeight" [clipToAllocation]="true" [ref]="row.viewportRef">
          @if (row.hasSource) {
            <ClutterClone [source]="row.source" [reactive]="false" [width]="row.cloneWidth" [height]="row.cloneHeight"
              [scaleX]="row.scale" [scaleY]="row.scale" [x]="row.cloneX" [y]="row.cloneY" [ref]="row.cloneRef" />
          } @else {
            <StIcon icon-name="application-x-executable-symbolic" [iconSize]="48" />
          }
        </StWidget>
      </StButton>
    </StBoxLayout>
  }
</StBoxLayout>
