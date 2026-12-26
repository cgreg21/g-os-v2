<StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true">
  <StBoxLayout [orientation]="1" [xExpand]="true">
    <StBoxLayout class="g-os-menu-card" [orientation]="1" [xExpand]="true">
      @for (line of network().lines.get(); track line.key) {
        <StBoxLayout [xExpand]="true" [visible]="line.visible.get()">
          <GosActor [actor]="line.item" />
          <StButton class="icon-button flat" [reactive]="true" [canFocus]="true" [trackHover]="true" [visible]="line.hasMenu"
            [accessibleName]="'Détails ' + line.title" [yAlign]="2" (clicked)="network().toggleDetails(line)">
            <StIcon class="popup-menu-arrow" [iconName]="line.unfolded.get() ? 'pan-down-symbolic' : 'pan-end-symbolic'" />
          </StButton>
        </StBoxLayout>
        @if (line.open.get()) {
          <StBoxLayout [orientation]="1" [visible]="line.shown.get()">
            @if (line.wifi) {
              <StButton class="popup-menu-item" accessible-name="Rechercher" [reactive]="true" [canFocus]="true" [trackHover]="true"
                [xExpand]="true" (clicked)="network().scan(line)">
                <StBoxLayout>
                  <StIcon class="popup-menu-icon" icon-name="view-refresh-symbolic" [yAlign]="2" />
                  <StLabel text="Rechercher" [yAlign]="2" />
                </StBoxLayout>
              </StButton>
            }
            <StBoxLayout [orientation]="1" [ref]="line.holderRef" />
          </StBoxLayout>
        }
      }
      <StBoxLayout [xExpand]="true" [visible]="network().shareable.get()">
        <GosActor [actor]="network().shareRow" />
      </StBoxLayout>
    </StBoxLayout>
    <StBoxLayout class="g-os-menu-card g-os-traffic" [orientation]="1" [xExpand]="true" [visible]="network().trafficAvailable.get()">
      <StBoxLayout [xExpand]="true">
        <StLabel class="g-os-traffic-down" [text]="'↓ ' + network().rates.get().down" [xExpand]="true" accessible-name="Réception" />
        <StLabel class="g-os-traffic-up" [text]="'↑ ' + network().rates.get().up" accessible-name="Envoi" />
      </StBoxLayout>
      <StDrawingArea class="g-os-network-traffic-graph" [xExpand]="true" [draw]="network().trafficDrawing()" />
    </StBoxLayout>
  </StBoxLayout>
</StScrollView>
