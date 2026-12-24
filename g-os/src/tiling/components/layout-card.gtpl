<StBoxLayout class="g-os-snap-card" [class.g-os-snap-card-selected]="selected()" [orientation]="1" [width]="width()" [scrollIntoView]="selected()">
  <StButton class="g-os-layout-open" [reactive]="true" [trackHover]="true" [accessibleName]="'Ouvrir ' + layout().name" (clicked)="picked.emit()">
    <StWidget [width]="pictureWidth()" [height]="pictureHeight()">
      <!-- A repeated block puts its items side by side: each one is in a holder without any size, and can go where it wants. -->
      @for (screen of picture().screens; track $index) {
        <StWidget [width]="0" [height]="0" [yAlign]="1">
          <StWidget class="g-os-layout-screen" [x]="screen.x" [y]="screen.y" [width]="screen.width" [height]="screen.height" />
        </StWidget>
      }
      @for (window of picture().windows; track $index) {
        <StWidget [width]="0" [height]="0" [yAlign]="1">
          <StBin class="g-os-layout-window" [x]="window.x" [y]="window.y" [width]="window.width" [height]="window.height">
            <StIcon [gicon]="iconOf()(layout().windows[$index].app)" [iconSize]="iconSize(window)" [xAlign]="2" [yAlign]="2" />
          </StBin>
        </StWidget>
      }
    </StWidget>
  </StButton>
  <StBoxLayout class="g-os-snap-card-title">
    <StLabel class="g-os-shortcuts-key" [visible]="number() <= 9" [text]="String(number())" [yAlign]="2" />
    <StLabel [text]="layout().name" [xExpand]="true" [yAlign]="2" ellipsize="end" />
    <StButton class="g-os-clipboard-action" [class.g-os-clipboard-pinned]="layout().workspace > 0" [reactive]="true" [trackHover]="true" [yAlign]="2"
      [visible]="!removing()" [accessibleName]="'Changer l’espace de travail de ' + layout().name" (clicked)="workspaceTurned.emit()">
      <StIcon icon-name="focus-windows-symbolic" [iconSize]="14" />
    </StButton>
    <StButton class="g-os-clipboard-action" [class.g-os-clipboard-pinned]="layout().auto.length > 0" [reactive]="true" [trackHover]="true" [yAlign]="2"
      [visible]="!removing()" [accessibleName]="'Ouvrir ' + layout().name + ' avec les écrans actuels'" (clicked)="autoToggled.emit()">
      <StIcon icon-name="video-display-symbolic" [iconSize]="14" />
    </StButton>
    <StButton class="g-os-clipboard-action" [class.g-os-clipboard-pinned]="layout().startup" [reactive]="true" [trackHover]="true" [yAlign]="2"
      [visible]="!removing()" [accessibleName]="'Ouvrir ' + layout().name + ' au démarrage'" (clicked)="startupToggled.emit()">
      <StIcon icon-name="media-playback-start-symbolic" [iconSize]="14" />
    </StButton>
    <StButton class="g-os-clipboard-action" [class.g-os-layout-remove]="removing()" [reactive]="true" [trackHover]="true" [yAlign]="2"
      [accessibleName]="'Supprimer ' + layout().name" (clicked)="removed.emit()">
      <StBoxLayout>
        <StIcon icon-name="user-trash-symbolic" [iconSize]="14" [visible]="!removing()" />
        <StLabel text="Supprimer ?" [visible]="removing()" />
      </StBoxLayout>
    </StButton>
  </StBoxLayout>
  <StLabel class="g-os-gallery-tile-description" [text]="autoText(layout(), named())" ellipsize="end" />
</StBoxLayout>
