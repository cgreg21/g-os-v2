<StButton [class]="fan() ? 'g-os-dock-folder-item g-os-dock-folder-fan-item' : 'g-os-dock-folder-item'"
  [accessibleName]="file().name" [canFocus]="true" [reactive]="true" [trackHover]="true" (clicked)="onOpen()(file())">
  <StBoxLayout class="g-os-dock-folder-item-content" [orientation]="fan() ? 0 : 1">
    @if (fan()) {
      <StBin [width]="200" [yAlign]="2">
        <StLabel [class]="labelClass()" [text]="file().name" [xAlign]="3" [yAlign]="2" [xExpand]="true" ellipsize="end" #label />
      </StBin>
      <StIcon [gicon]="icon()" [iconSize]="iconSize()" [xAlign]="2" [yAlign]="2" #icon />
    } @else {
      <StIcon [gicon]="icon()" [iconSize]="iconSize()" [xAlign]="2" [yAlign]="2" #icon />
      <StLabel [class]="labelClass()" [text]="file().name" [xAlign]="2" [yAlign]="2" ellipsize="end" #label />
    }
  </StBoxLayout>
</StButton>
