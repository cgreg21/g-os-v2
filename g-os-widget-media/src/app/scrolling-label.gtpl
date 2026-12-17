<StScrollView [xExpand]="true" [visible]="visible()" [clipToAllocation]="true" [hscrollbarPolicy]="3" [vscrollbarPolicy]="2"
  [ref]="refs.scroll">
  <StBoxLayout>
    <StLabel [class]="styleClass()" [text]="text()" [visible]="visible()" [ref]="refs.label" />
  </StBoxLayout>
</StScrollView>
