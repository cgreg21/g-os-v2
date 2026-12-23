<GtkBox orientation="vertical">
  <GtkBox class="shelf-header" [spacing]="6">
    <GtkLabel class="heading" label="Étagère" [xalign]="0" [hexpand]="true" />
    <GtkButton class="flat" icon-name="edit-clear-all-symbolic" tooltip-text="Vider l’étagère ; les fichiers restent à leur place"
      [visible]="list().items().length > 0" (clicked)="list().clear()" />
  </GtkBox>
  @if (list().items().length > 0) {
    <GtkScrolledWindow [vexpand]="true" [hscrollbarPolicy]="2">
      <GtkBox class="shelf-items" orientation="vertical" [spacing]="4">
        @if (list().files().length > 1) {
          <ShelfDrag class="shelf-item" [content]="drag(list().files())" (taken)="taken.emit(list().files())">
            <GtkBox [spacing]="10">
              <GtkImage icon-name="folder-documents-symbolic" [pixelSize]="20" [widthRequest]="40" />
              <GtkLabel [label]="filesTitle()" [xalign]="0" [hexpand]="true" />
            </GtkBox>
          </ShelfDrag>
        }
        @for (item of list().items(); track item.id) {
          <ShelfDrag class="shelf-item" [content]="drag([item])" (taken)="taken.emit([item])">
            <GtkBox [spacing]="10">
              @if (look()(item).preview; as texture) {
                <GtkImage [paintable]="texture" [pixelSize]="40" />
              } @else {
                <GtkImage [gicon]="look()(item).icon" [pixelSize]="28" [widthRequest]="40" [heightRequest]="40" />
              }
              <GtkLabel [label]="name(item)" [tooltipText]="name(item)" [xalign]="0" [hexpand]="true" [wrap]="true" [wrapMode]="2" [lines]="2" [ellipsize]="3" />
              <GtkButton class="flat" icon-name="window-close-symbolic" tooltip-text="Retirer de l’étagère" [valign]="3" (clicked)="list().remove([item.id])" />
            </GtkBox>
          </ShelfDrag>
        }
      </GtkBox>
    </GtkScrolledWindow>
  } @else {
    <AdwStatusPage class="compact" icon-name="folder-download-symbolic" title="Déposez ici" description="Un fichier, une image ou un texte, à reprendre plus tard." [vexpand]="true" />
  }
</GtkBox>
