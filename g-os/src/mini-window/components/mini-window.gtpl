<StWidget class="g-os-mini-window" [reactive]="true" [trackHover]="true" [width]="state().layout().width" [height]="state().layout().height"
  [accessibleName]="'Revenir à ' + state().title()" (hoverChange)="hovered.set($event)">
  <StWidget [clipToAllocation]="true" [width]="state().layout().width" [height]="state().layout().height" #screen>
    <ClutterClone [source]="source()" [reactive]="false" [x]="state().layout().clone.x" [y]="state().layout().clone.y"
      [width]="state().layout().clone.width" [height]="state().layout().clone.height" />
  </StWidget>
  <StButton class="g-os-mini-window-close" accessible-name="Retirer la mini-fenêtre" [visible]="hovered()" [reactive]="true" [trackHover]="true"
    [x]="state().layout().width - 34" [y]="8" (clicked)="closed.emit()">
    <StIcon icon-name="window-close-symbolic" [iconSize]="14" />
  </StButton>
</StWidget>
