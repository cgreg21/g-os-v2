<GtkScrolledWindow [vexpand]="true" [hscrollbarPolicy]="2">
  <GtkBox orientation="vertical" [marginStart]="24" [marginEnd]="24" [marginTop]="18" [marginBottom]="24">
    <GtkListBox class="boxed-list" [selectionMode]="0">
      @for (hit of hits.get(); track hit) {
        <AdwActionRow [title]="hit.title" [subtitle]="hit.place" [activatable]="true" (activated)="opened.emit(hit)">
          <GtkImage icon-name="go-next-symbolic" />
        </AdwActionRow>
      } @empty {
        <GtkListBoxRow [activatable]="false">
          <AdwStatusPage title="Aucun résultat" icon-name="system-search-symbolic" />
        </GtkListBoxRow>
      }
    </GtkListBox>
  </GtkBox>
</GtkScrolledWindow>
