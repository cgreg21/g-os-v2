<StBoxLayout class="g-os-clipboard-row" [class.g-os-clipboard-row-selected]="selected()" [xExpand]="true" #actor>
  <StButton class="g-os-clipboard-content" [reactive]="true" [trackHover]="true" [xExpand]="true" (clicked)="picked.emit()">
    @if (entry().image) {
      <StBoxLayout class="g-os-clipboard-picture" [xExpand]="true" [xAlign]="1">
        <StWidget [width]="pictureSize().width" [height]="pictureSize().height" [yAlign]="2" [content]="entry().image.thumbnail" />
        <StLabel class="g-os-clipboard-details" [yAlign]="2" [text]="details()" />
      </StBoxLayout>
    } @else {
      <StLabel class="g-os-clipboard-text" [xExpand]="true" [xAlign]="1" ellipsize="end" [text]="preview(entry().text)" />
    }
  </StButton>
  <StButton class="g-os-clipboard-action" [class.g-os-clipboard-pinned]="entry().pinned" [reactive]="true" [trackHover]="true" [yAlign]="2"
    [accessibleName]="entry().pinned ? 'Ne plus épingler' : 'Épingler'" (clicked)="pinned.emit()">
    <StIcon icon-name="view-pin-symbolic" [iconSize]="16" />
  </StButton>
  <StButton class="g-os-clipboard-action" [reactive]="true" [trackHover]="true" [yAlign]="2" accessible-name="Retirer" (clicked)="removed.emit()">
    <StIcon icon-name="window-close-symbolic" [iconSize]="16" />
  </StButton>
</StBoxLayout>
