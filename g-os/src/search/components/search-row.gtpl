<StButton class="g-os-search-row" [class.g-os-search-row-selected]="selected()" [reactive]="true" [trackHover]="true" [xExpand]="true"
  [accessibleName]="result().title" (clicked)="picked.emit()" [scrollIntoView]="selected()">
  <StBoxLayout class="g-os-search-content" [xExpand]="true">
    <StBin class="g-os-search-icon" [yAlign]="2">
      <StIcon [gicon]="result().icon" [iconSize]="result().symbolic ? 18 : 32" [xAlign]="2" [yAlign]="2" />
    </StBin>
    <StLabel class="g-os-search-title" ellipsize="end" [yAlign]="2" [xExpand]="true" [text]="result().title" />
    <StLabel class="g-os-search-detail" ellipsize="middle" [yAlign]="2" [visible]="result().detail !== ''" [text]="result().detail" />
  </StBoxLayout>
</StButton>
