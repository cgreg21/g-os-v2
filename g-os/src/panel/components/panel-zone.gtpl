<StBoxLayout [name]="'g-os-panel-drop-zone-' + group()" class="g-os-panel-drop-zone" [reactive]="true" [trackHover]="true"
  [xExpand]="true" [yExpand]="true" [ref]="refs.zone">
  <StWidget [xExpand]="true" [yExpand]="true" [visible]="group() !== 'left'" />
  <StBoxLayout class="g-os-panel-zone-content" [yExpand]="true" [yAlign]="0" [ref]="refs.content" />
  <StWidget [xExpand]="true" [yExpand]="true" [visible]="group() !== 'right'" />
</StBoxLayout>
