@if (iconName() || gicon()) {
  <StIcon class="popup-menu-icon" [iconName]="iconName()" [gicon]="gicon()" [yAlign]="2" />
}
<StBoxLayout [orientation]="1" [xExpand]="true" [yAlign]="2">
  <StLabel [text]="label()" [xExpand]="true" [yAlign]="2" />
  <StLabel class="device-subtitle" [text]="detail() ?? ''" [visible]="detail() !== null" />
</StBoxLayout>
<StLabel class="device-subtitle" [text]="trailing() ?? ''" [visible]="trailing() !== null" [yAlign]="2" />
