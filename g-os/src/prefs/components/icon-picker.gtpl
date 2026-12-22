<GtkMenuButton [valign]="3" [tooltipText]="tooltip()" #button>
  <GtkImage [gicon]="icon()" [pixelSize]="24" />
  <GtkPopover slot="popover" (show)="open()" (closed)="isOpen.set(false)" #popover>
    <g-os-search-list [width]="470" [(search)]="search">
      <GtkGridView [minColumns]="4" [maxColumns]="6" [singleClickActivate]="true" [selected]="index()" (activate)="choose($event)">
        @for (name of shown(); track name; virtual) {
          <GtkImage [gicon]="iconOf(name)" [pixelSize]="64" [tooltipText]="name" />
        }
      </GtkGridView>
    </g-os-search-list>
  </GtkPopover>
</GtkMenuButton>
