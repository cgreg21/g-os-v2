<StButton class="g-os-dock-folder-item" [accessibleName]="file().name" [canFocus]="true" [reactive]="true" [trackHover]="true"
  (clicked)="onOpen()(file())">
  <StBoxLayout class="g-os-dock-folder-item-content" [orientation]="1">
    <StIcon [gicon]="icon()" [iconSize]="iconSize()" [xAlign]="2" [yAlign]="2" #icon />
    <StLabel class="g-os-dock-folder-item-label" [text]="file().name" [visible]="showName()" [style]="textSize() > 0 ? 'margin-top: 4px; font-size: ' + textSize() + 'px;' : ''" [xAlign]="2" [yAlign]="2" ellipsize="end" />
  </StBoxLayout>
</StButton>
