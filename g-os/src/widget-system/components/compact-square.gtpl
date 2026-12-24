<GosOverlay class="g-os-compact" [xExpand]="true" [yExpand]="true" [reactive]="true" [trackHover]="true" [style]="style()" [accessibleName]="name()" [ref]="refs.root">
  <g-os-compact-picture place="square" [picture]="picture()" [size]="sizes().picture" [radius]="sizes().radius" [zoom]="zoom()" />
  <g-os-compact-control [over]="true" [control]="control()" [size]="sizes().over" [zoom]="zoom()" [shown]="controlShown()" />
  <StDrawingArea class="g-os-compact-progress g-os-compact-progress-over" [reactive]="false" [xExpand]="true" [yExpand]="true" [xAlign]="2" [yAlign]="3" [width]="(sizes().picture - 14) * zoom()" [height]="8 * zoom()"
    [visible]="progress() !== null" [draw]="line()" />
</GosOverlay>
