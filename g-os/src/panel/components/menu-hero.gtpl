<StBoxLayout class="g-os-menu-hero" [xExpand]="true">
  @if (picture()) {
    <GosActor [actor]="picture()" [yAlign]="2" />
  } @else {
    <StBin class="g-os-menu-badge" [class.g-os-menu-badge-off]="off()" [yAlign]="2">
      <StIcon [iconName]="iconName()" [iconSize]="18" [xAlign]="2" [yAlign]="2" />
    </StBin>
  }
  <StBoxLayout [orientation]="1" [xExpand]="true" [yAlign]="2">
    <StLabel class="g-os-menu-title" [text]="title()" ellipsize="end" />
    <StLabel class="device-subtitle" [text]="detail()" [visible]="detail() !== ''" ellipsize="end" />
  </StBoxLayout>
  <StLabel class="g-os-menu-value" [text]="value()" [visible]="value() !== ''" [yAlign]="2" />
</StBoxLayout>
