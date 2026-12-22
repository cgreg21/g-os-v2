@if (iconName()) {
  <StIcon class="popup-menu-icon" [iconName]="iconName()" [yAlign]="2" #icon />
}
@if (detail() === null) {
  <StLabel [text]="label()" [xExpand]="true" [yAlign]="2" #label />
} @else {
  <StBoxLayout [orientation]="1" [xExpand]="true" [yAlign]="2">
    <StLabel [text]="label()" [xExpand]="true" [yAlign]="2" #label />
    <StLabel class="device-subtitle" [text]="detail()" #detail />
  </StBoxLayout>
}
@if (trailing() !== null) {
  <StLabel [class]="trailingClass()" [text]="trailing()" [yAlign]="2" #trailing />
}
