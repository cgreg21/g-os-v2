<StButton class="g-os-gallery-tile-button" [reactive]="true" [canFocus]="true" [trackHover]="true" #button (clicked)="press()">
  <StBoxLayout class="g-os-gallery-tile" [orientation]="1" [width]="tileWidth">
    <StBin class="g-os-gallery-preview" [xAlign]="2">
      @if (preview()) {
        <StWidget [width]="tileWidth - 16" [height]="112" [style]="pictureStyle()" />
      } @else {
        <StIcon icon-name="applications-utilities-symbolic" [iconSize]="48" />
      }
    </StBin>
    <StLabel class="g-os-gallery-tile-name" [text]="name()" />
    @if (description()) {
      <StLabel class="g-os-gallery-tile-description" [text]="description()" [lineWrap]="true" />
    }
  </StBoxLayout>
</StButton>
