<StBoxLayout class="g-os-compact g-os-compact-large" [xExpand]="true" [yExpand]="true" [reactive]="true" [trackHover]="true" [style]="style()" [accessibleName]="name()" [ref]="refs.root">
  <StBoxLayout [class]="picturesClass()" [xExpand]="!hasTexts() && !controlsShown()" [xAlign]="2" [visible]="pictures().length > 0">
    @for (picture of pictures(); track $index) {
      <g-os-compact-picture [picture]="picture" [size]="sizes().picture" [radius]="sizes().radius" [angle]="angle()" [zoom]="zoom()" />
    }
  </StBoxLayout>
  <StBoxLayout [orientation]="1" [xExpand]="true" [yAlign]="2" [visible]="hasTexts() || controlsShown()">
    <GosActor class="g-os-compact-title" [actor]="title.actor" [style]="titleStyle()" [xExpand]="true" [xAlign]="textAlign()" [visible]="!controlsShown()" />
    <GosActor [actor]="detail.actor" [style]="detailStyle()" [opacity]="190" [xExpand]="true" [xAlign]="textAlign()" [visible]="!controlsShown() && hasDetail()" />
    <StBoxLayout [xAlign]="2" [visible]="controlsShown()">
      @for (control of controls(); track control.name) {
        <g-os-compact-control [control]="control" [size]="controlSize()" [angle]="angle()" [zoom]="zoom()" />
      }
    </StBoxLayout>
    <StDrawingArea class="g-os-compact-progress" [reactive]="false" [xExpand]="true" [height]="6 * zoom()" [visible]="progress() !== null" [draw]="line()" />
  </StBoxLayout>
</StBoxLayout>
