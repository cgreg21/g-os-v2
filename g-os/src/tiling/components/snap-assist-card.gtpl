<StButton class="g-os-snap-card" [class.g-os-snap-card-selected]="selected()" [reactive]="true" [trackHover]="true" [width]="width()"
  [accessibleName]="item().title" (clicked)="picked.emit()" [scrollIntoView]="selected()">
  <StBoxLayout class="g-os-snap-card-content" [orientation]="1">
    <StWidget [width]="pictureWidth()" [height]="pictureHeight()" [clipToAllocation]="true">
      <ClutterClone [source]="item().source" [reactive]="false" [width]="item().width" [height]="item().height"
        [scaleX]="scale()" [scaleY]="scale()" [x]="left()" [y]="top()" />
    </StWidget>
    <StBoxLayout class="g-os-snap-card-title">
      <StIcon [gicon]="item().icon" [iconSize]="20" />
      <StLabel [text]="item().title" [xExpand]="true" [yAlign]="2" ellipsize="end" />
    </StBoxLayout>
  </StBoxLayout>
</StButton>
