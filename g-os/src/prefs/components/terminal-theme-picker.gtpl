<GtkMenuButton [valign]="3" [alwaysShowArrow]="true" tooltip-text="Choisir un thème">
  <GtkBox [spacing]="10">
    <GtkDrawingArea class="card" [contentWidth]="136" [contentHeight]="24" [overflow]="1" [draw]="preview(current())" />
    <GtkLabel [label]="current().name" />
  </GtkBox>
  <GtkPopover slot="popover" #popover>
    <GtkScrolledWindow [hscrollbarPolicy]="2" [propagateNaturalHeight]="true" [maxContentHeight]="480" [widthRequest]="340">
      <GtkListView [singleClickActivate]="true" [selected]="themes.indexOf(current())" (activate)="choose($event)">
        @for (item of themes; track item.id; virtual) {
          <GtkBox [spacing]="12" [marginTop]="4" [marginBottom]="4">
            <GtkDrawingArea class="card" [contentWidth]="136" [contentHeight]="30" [overflow]="1" [draw]="preview(item)" />
            <GtkLabel [label]="item.name" [xalign]="0" [hexpand]="true" />
          </GtkBox>
        }
      </GtkListView>
    </GtkScrolledWindow>
  </GtkPopover>
</GtkMenuButton>
