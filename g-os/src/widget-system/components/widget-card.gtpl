<StBoxLayout [class]="cardClass()" [orientation]="1" [ref]="refs.actor">
  <StBoxLayout class="g-os-utility-header" [visible]="target() === 'desktop'" [ref]="refs.header">
    <StIcon [iconName]="regularIcon()" [iconSize]="16" style="-st-icon-style: regular;" />
    <StLabel class="g-os-utility-title()" [text]="title()" />
  </StBoxLayout>
  <StBoxLayout class="g-os-utility-body" [orientation]="1" [xExpand]="true" [ref]="refs.body" />
</StBoxLayout>
