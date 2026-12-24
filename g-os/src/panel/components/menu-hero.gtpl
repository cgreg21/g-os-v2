<StBoxLayout class="g-os-menu-hero" [xExpand]="true">
  @if (picture()) {
    <GosActor [actor]="picture()" [yAlign]="2" />
  } @else {
    <StBin class="g-os-menu-badge" [yAlign]="2" #badge>
      <StIcon [iconName]="iconName()" [iconSize]="18" [xAlign]="2" [yAlign]="2" #icon />
    </StBin>
  }
  <StBoxLayout [orientation]="1" [xExpand]="true" [yAlign]="2">
    <StLabel class="g-os-menu-title" [text]="title()" ellipsize="end" #title />
    <StLabel class="device-subtitle" [text]="detail()" ellipsize="end" #detail />
  </StBoxLayout>
  <StLabel class="g-os-menu-value" [text]="value()" [yAlign]="2" #value />
</StBoxLayout>
