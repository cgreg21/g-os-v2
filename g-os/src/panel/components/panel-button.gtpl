<StButton [class]="buttonClass()" [accessibleName]="accessibleName()" [canFocus]="canFocus()" [reactive]="reactive()"
  [visible]="visible()" [yExpand]="true" [yAlign]="0">
  <StBoxLayout class="g-os-panel-button-content" [yExpand]="true" [yAlign]="0" [ref]="refs.content">
    <StIcon class="system-status-icon" [gicon]="icon()" [fallbackGicon]="fallbackGicon()" [visible]="hasIcon()"
      [yExpand]="false" [yAlign]="2" [ref]="refs.icon" />
    <StLabel [name]="labelName()" [class]="labelClass()" [text]="text() ?? ''" [visible]="hasLabel() && labelVisible()"
      [yExpand]="true" [yAlign]="0" [translationY]="-1" [ref]="refs.label" />
  </StBoxLayout>
</StButton>
