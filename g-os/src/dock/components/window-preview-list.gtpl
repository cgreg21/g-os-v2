<StBoxLayout class="g-os-window-preview-list" [orientation]="horizontal() ? 0 : 1">
  @for (row of rows(); track row.id) {
    <StBoxLayout class="g-os-window-preview" [orientation]="1" [width]="width()">
      <StBoxLayout class="g-os-window-preview-header">
        <StLabel [text]="row.title" [xExpand]="true" [yAlign]="2" [style]="titleStyle()" ellipsize="end" />
        <StButton class="button g-os-window-preview-close" accessible-name="Fermer cette fenêtre" [canFocus]="true"
          [trackHover]="true" (hoverChange)="onHover()()"
          (clicked)="closeWindow(row.window)" #button>
          <StIcon icon-name="window-close-symbolic" [iconSize]="16" />
        </StButton>
      </StBoxLayout>
      <StButton [canFocus]="true" [trackHover]="true" [accessibleName]="'Activer ' + row.name"
        (hoverChange)="onHover()()" (clicked)="activate(row.window)" #button>
        <StWidget [width]="width()" [height]="row.viewportHeight" [clipToAllocation]="true">
          @if (row.hasSource) {
            <ClutterClone [source]="row.source" [reactive]="false" [width]="row.cloneWidth" [height]="row.cloneHeight"
              [scaleX]="row.scale" [scaleY]="row.scale" [x]="row.cloneX" [y]="row.cloneY" />
          } @else {
            <StIcon icon-name="application-x-executable-symbolic" [iconSize]="48" />
          }
        </StWidget>
      </StButton>
    </StBoxLayout>
  }
</StBoxLayout>
