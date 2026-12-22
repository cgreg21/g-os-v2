<GtkMenuButton [valign]="3" [alwaysShowArrow]="true" tooltip-text="Choisir une police">
  <GtkLabel [label]="buttonText()" [useMarkup]="true" [ellipsize]="3" [maxWidthChars]="24" />
  <GtkPopover slot="popover" (show)="open()" (closed)="isOpen.set(false)" #popover>
    <g-os-search-list [(search)]="search">
      <GtkListView [singleClickActivate]="true" [selected]="index()" (activate)="choose($event)">
        @for (name of shown(); track name; virtual) {
          <GtkBox [orientation]="1" [spacing]="2" [marginTop]="6" [marginBottom]="6">
            <GtkLabel class="caption dim-label" [label]="name" [xalign]="0" [ellipsize]="3" />
            <GtkLabel [label]="sample(name)" [useMarkup]="true" [xalign]="0" [ellipsize]="3" />
          </GtkBox>
        }
      </GtkListView>
    </g-os-search-list>
  </GtkPopover>
</GtkMenuButton>
