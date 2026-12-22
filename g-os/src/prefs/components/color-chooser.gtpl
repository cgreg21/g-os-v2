<GtkBox [spacing]="18" [marginStart]="12" [marginEnd]="18" [marginTop]="6" [marginBottom]="18">
  <GtkColorChooserWidget [showEditor]="true" [useAlpha]="true" [rgba]="initial()" (map)="paint()" #editor />
  <GtkBox [orientation]="1" [spacing]="4" [homogeneous]="true" [valign]="3">
    @for (shades of palette; track $index) {
      <GtkBox [spacing]="4">
        @for (shade of shades; track shade) {
          <GtkButton class="flat g-os-pref-swatch" [tooltipText]="shade" (clicked)="apply(shade)">
            <g-os-swatch [color]="parse(shade)" />
          </GtkButton>
        }
      </GtkBox>
    }
  </GtkBox>
</GtkBox>
