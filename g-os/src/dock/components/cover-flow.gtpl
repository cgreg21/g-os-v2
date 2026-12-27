<StBoxLayout class="g-os-cover-flow" [orientation]="1" [canFocus]="true" [reactive]="true">
  <StWidget [width]="width()" [height]="height()" [clipToAllocation]="true" #stage />
  <StLabel class="g-os-cover-flow-name" [style]="'font-size: ' + textSize() + 'px;'" [text]="name.get()" [xAlign]="2" ellipsize="end" />
  <StLabel class="g-os-cover-flow-detail" [style]="'font-size: ' + textSize() * 0.88 + 'px;'" [text]="detail.get()" [opacity]="170" [xAlign]="2" />
</StBoxLayout>
