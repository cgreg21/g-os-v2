<StIcon class="popup-menu-icon" [iconSize]="20" [gicon]="icon()" />
<StBoxLayout [orientation]="1" [xExpand]="true">
  <StLabel class="g-os-download-label" [text]="name()" [xExpand]="true" [ref]="refs.ellipsize" />
  @if (details()) {
    <StLabel class="g-os-download-label g-os-download-details()" [text]="details()" [xExpand]="true" [ref]="refs.ellipsize" />
  }
</StBoxLayout>
