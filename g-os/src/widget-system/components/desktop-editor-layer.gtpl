<StWidget [reactive]="false" [opacity]="0" [x]="rect().x" [y]="rect().y" [width]="rect().width" [height]="rect().height">
  <StBin [class]="stacking() ? 'g-os-edit-outline g-os-edit-stacking' : 'g-os-edit-outline'" [reactive]="false" [width]="rect().width" [height]="rect().height">
    <StLabel class="g-os-edit-stack-label" text="Empiler" [visible]="stacking()" [xAlign]="2" [yAlign]="2" />
  </StBin>
  <StWidget [reactive]="false" [width]="rect().width" [height]="rect().height">
    @for (zone of zones(); track $index) {
      <StWidget class="g-os-edit-handle" [reactive]="true" [trackHover]="true" [x]="zone.x" [y]="zone.y" [width]="zone.width" [height]="zone.height"
        (buttonPressEvent)="onResize()(zone.handle, $event)" />
    }
  </StWidget>
  <StButton class="g-os-edit-close" label="−" [reactive]="true" [canFocus]="true" [trackHover]="true" [width]="closeSize" [height]="closeSize"
    [x]="closeOffset" [y]="closeOffset" (clicked)="onClose()()" />
  <StWidget class="g-os-edit-anchor" [reactive]="true" [trackHover]="true" [width]="anchorSize" [height]="anchorSize"
    [x]="centred(anchor().x)" [y]="centred(anchor().y)" (buttonPressEvent)="onAnchor()($event)" />
</StWidget>
