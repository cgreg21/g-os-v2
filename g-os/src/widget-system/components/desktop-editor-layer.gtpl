<StWidget [reactive]="false" [opacity]="0" [x]="rect().x" [y]="rect().y" [width]="rect().width" [height]="rect().height">
  <StWidget class="g-os-edit-outline" [reactive]="false" [width]="rect().width" [height]="rect().height" />
  <StWidget [reactive]="false" [width]="rect().width" [height]="rect().height">
    @for (zone of zones(); track $index) {
      <StWidget class="g-os-edit-handle" [reactive]="true" [trackHover]="true" [x]="zone.x" [y]="zone.y" [width]="zone.width" [height]="zone.height"
        (buttonPressEvent)="onResize()(zone.handle, $event)" />
    }
  </StWidget>
  <StWidget class="g-os-edit-anchor" [reactive]="true" [trackHover]="true" [width]="anchorSize" [height]="anchorSize"
    [x]="centred(anchor().x)" [y]="centred(anchor().y)" (buttonPressEvent)="onAnchor()($event)" />
  <StButton class="g-os-edit-close" label="−" [reactive]="true" [canFocus]="true" [trackHover]="true" [width]="closeSize" [height]="closeSize"
    [x]="-closeSize / 2" [y]="-closeSize / 2" (clicked)="onClose()()" />
</StWidget>
