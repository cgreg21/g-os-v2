<StBoxLayout [orientation]="1" [xExpand]="true">
  <StButton class="g-os-dock-list-row" [accessibleName]="name()" [canFocus]="active()" [reactive]="active()" [trackHover]="active()"
    [xExpand]="true" (clicked)="open()?.()" #button>
    <StBoxLayout [style]="textStyle()" [xExpand]="true">
      <StIcon class="g-os-dock-list-arrow" [iconName]="arrow()" [iconSize]="12" [opacity]="folder() ? 255 : 0" [visible]="folders()" [yAlign]="2" />
      <GosOverlay [yAlign]="2" #picture>
        <StIcon [gicon]="gicon()" [iconSize]="iconSize()" [visible]="icon() !== null" #icon />
      </GosOverlay>
      <StLabel class="g-os-dock-list-name" [text]="name()" [xExpand]="true" [yAlign]="2" ellipsize="end" />
      <StLabel class="g-os-dock-list-detail" [opacity]="170" [text]="date()" [visible]="date() !== ''" [yAlign]="2" />
      <StLabel class="g-os-dock-list-detail g-os-dock-list-size" [opacity]="170" [text]="size()" [visible]="size() !== ''" [yAlign]="2" />
      <StWidget class="app-grid-running-dot g-os-dock-pile-dot" [visible]="running()" [xAlign]="2" [yAlign]="2" #dot />
    </StBoxLayout>
  </StButton>
  <StBin class="g-os-dock-list-children" [visible]="opened.get()" [xExpand]="true" [xAlign]="0" #children />
</StBoxLayout>
