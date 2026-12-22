<StButton [class]="buttonClass()" [accessibleName]="accessibleName()" [canFocus]="canFocus()" [reactive]="reactive()"
  [visible]="visible()" [yExpand]="true" [yAlign]="0">
  <StBoxLayout class="g-os-panel-button-content" [yExpand]="true" [yAlign]="0" #content>
    <StIcon class="system-status-icon" [gicon]="icon()" [fallbackGicon]="fallbackIcon()" [visible]="hasIcon()"
      [yExpand]="false" [yAlign]="2" #icon />
    <StLabel [name]="labelName()" [class]="labelClass()" [text]="text() ?? ''" [visible]="hasLabel() && labelVisible()"
      [yExpand]="true" [yAlign]="0" [translationY]="-1" [textYAlign]="2" #label />
  </StBoxLayout>
</StButton>
