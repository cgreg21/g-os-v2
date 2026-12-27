<StButton class="g-os-desktop-icon" [accessibleName]="item().name" [canFocus]="true" [reactive]="true" [trackHover]="true"
  [width]="width()" [height]="cell()">
  <StBoxLayout class="g-os-desktop-icon-content" [orientation]="horizontal() ? 0 : 1" [xExpand]="true" [yExpand]="true">
    @if (labelPosition() === 0) {
      <StLabel class="g-os-desktop-icon-label" [text]="item().name" [style]="labelStyle()" [xExpand]="true" [xAlign]="2"
        [yAlign]="2" [width]="labelWidth()" ellipsize="end" [textYAlign]="2"
        [lineWrap]="true" [lineWrapMode]="2" (styleChanged)="onRelayout()()" #label />
      <StIcon [class]="iconClass()" [gicon]="icon()" [iconSize]="iconSize()" [yAlign]="2" />
    } @else {
      <StIcon [class]="iconClass()" [gicon]="icon()" [iconSize]="iconSize()" [xAlign]="horizontal() ? 0 : 2" [yAlign]="2" />
      <StLabel class="g-os-desktop-icon-label" [text]="item().name" [style]="labelStyle()" [xExpand]="horizontal()"
        [yExpand]="!horizontal()" [xAlign]="2" [yAlign]="2" [width]="labelWidth()" ellipsize="end" [textYAlign]="2"
        [lineWrap]="true" [lineWrapMode]="2" (styleChanged)="onRelayout()()" #label />
    }
  </StBoxLayout>
</StButton>
