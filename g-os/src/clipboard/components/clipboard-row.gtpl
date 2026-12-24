<StBoxLayout class="g-os-clipboard-row" [class.g-os-clipboard-row-selected]="selected()" [xExpand]="true" [scrollIntoView]="selected()">
  <StButton class="g-os-clipboard-content" [reactive]="true" [trackHover]="true" [xExpand]="true" (clicked)="picked.emit()">
    @if (entry().image) {
      <StBoxLayout class="g-os-clipboard-picture" [xExpand]="true" [xAlign]="1">
        <StWidget [width]="pictureSize().width" [height]="pictureSize().height" [yAlign]="2" [content]="entry().image.thumbnail" />
        <StLabel class="g-os-clipboard-details" [yAlign]="2" [text]="details()" />
      </StBoxLayout>
    } @else {
      <StBoxLayout class="g-os-clipboard-picture" [xExpand]="true" [xAlign]="1">
        @if (color()) {
          <StWidget class="g-os-clipboard-color" [style]="'background-color: ' + color()" [yAlign]="2" />
        }
        <StBoxLayout [orientation]="1" [yAlign]="2">
          <StLabel class="g-os-clipboard-title" [visible]="entry().title !== ''" ellipsize="end" [text]="entry().title" />
          <StLabel class="g-os-clipboard-text" ellipsize="end" [text]="preview(entry().text)" />
        </StBoxLayout>
      </StBoxLayout>
    }
  </StButton>
  <StButton class="g-os-clipboard-action" [visible]="dated()" [reactive]="true" [trackHover]="true" [yAlign]="2"
    accessible-name="Créer un rappel" (clicked)="reminded.emit()">
    <StIcon icon-name="alarm-symbolic" [iconSize]="16" />
  </StButton>
  <StButton class="g-os-clipboard-action" [visible]="copied() && !entry().image" [reactive]="true" [trackHover]="true" [yAlign]="2"
    accessible-name="Garder parmi les textes" (clicked)="kept.emit()">
    <StIcon icon-name="list-add-symbolic" [iconSize]="16" />
  </StButton>
  <StButton class="g-os-clipboard-action" [visible]="copied()" [class.g-os-clipboard-pinned]="entry().pinned" [reactive]="true" [trackHover]="true" [yAlign]="2"
    [accessibleName]="entry().pinned ? 'Ne plus épingler' : 'Épingler'" (clicked)="pinned.emit()">
    <StIcon icon-name="view-pin-symbolic" [iconSize]="16" />
  </StButton>
  <StButton class="g-os-clipboard-action" [reactive]="true" [trackHover]="true" [yAlign]="2" accessible-name="Retirer" (clicked)="removed.emit()">
    <StIcon icon-name="window-close-symbolic" [iconSize]="16" />
  </StButton>
</StBoxLayout>
