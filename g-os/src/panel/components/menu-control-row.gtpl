<GosOverlay class="g-os-menu-slider" [xExpand]="true">
  <GosActor [actor]="control()" [xExpand]="true" />
  <StIcon class="g-os-menu-slider-icon" [iconName]="iconName()" [iconSize]="16" [xExpand]="true" [xAlign]="1" [yAlign]="2" #icon />
</GosOverlay>
<StLabel class="g-os-menu-slider-value" [text]="value()" [yAlign]="2" #value />
