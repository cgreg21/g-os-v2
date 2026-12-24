<GosOverlay [class]="pictureClass()" [width]="size() * zoom()" [height]="size() * zoom()" [style]="pictureStyle()" [xAlign]="2" [yAlign]="2" [ref]="refs.root">
  <StDrawingArea class="g-os-compact-ring" [reactive]="false" [xExpand]="true" [yExpand]="true" [xAlign]="2" [yAlign]="2" [width]="ringSize() * zoom()" [height]="ringSize() * zoom()" [visible]="isRing()" [draw]="ring()" />
  @if (picture().draw) {
    <StDrawingArea [reactive]="false" [xExpand]="true" [yExpand]="true" [draw]="drawing()" />
  }
  <StBoxLayout [orientation]="1" [xAlign]="2" [yAlign]="2" [xExpand]="true" [yExpand]="true">
    <StLabel class="g-os-compact-caption" [xAlign]="2" [style]="captionStyle()" [text]="picture().caption ?? ''" [visible]="hasCaption()" />
    <StIcon [xAlign]="2" [gicon]="gicon()" [style]="iconStyle()" [iconSize]="glyph()" [visible]="hasIcon()" />
    <StLabel class="g-os-compact-text" [xAlign]="2" [style]="textStyle()" [text]="text()" [visible]="text() !== ''" [ref]="refs.text" />
  </StBoxLayout>
</GosOverlay>
