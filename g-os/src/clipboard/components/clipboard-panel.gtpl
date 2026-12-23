<StBoxLayout class="g-os-gallery g-os-clipboard" [orientation]="1" [reactive]="true" [width]="width" [height]="height">
  <StBoxLayout class="g-os-gallery-header">
    <StLabel class="g-os-gallery-title" [yAlign]="2" [xExpand]="true" text="Presse-papiers" />
    <StButton class="g-os-gallery-chip" label="Tout effacer" [visible]="history().clearable()" [reactive]="true" [trackHover]="true"
      (clicked)="history().clear()" />
  </StBoxLayout>
  <StBoxLayout class="g-os-gallery-chips">
    @for (tab of tabs; track tab.id) {
      <StButton class="g-os-gallery-chip" [class.g-os-gallery-chip-selected]="history().tab() === tab.id" [label]="tab.title"
        [reactive]="true" [trackHover]="true" (clicked)="history().show(tab.id)" />
    }
  </StBoxLayout>
  <StEntry class="g-os-gallery-search" hint-text="Rechercher" [canFocus]="true" #search (textChange)="history().search($event)" />
  <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [yExpand]="true" #scroll>
    <StBoxLayout class="g-os-clipboard-list" [orientation]="1" [xExpand]="true">
      @for (item of history().shown(); track item.id) {
        <g-os-clipboard-row #row [entry]="item" [selected]="item.id === history().current()?.id"
          [copied]="history().tab() === 'copies'" [dated]="history().hasMoment(item)" (reminded)="reminded.emit(item)"
          (picked)="picked.emit(item)" (pinned)="history().togglePin(item.id)"
          (kept)="history().keep(item)" (removed)="history().remove(item.id)" />
      } @empty {
        <StBoxLayout class="g-os-gallery-empty" [orientation]="1" [xExpand]="true">
          <StLabel class="g-os-gallery-empty-title" [xAlign]="2" [text]="history().query() ? 'Aucun résultat' : 'Rien pour l’instant'" />
          <StLabel class="g-os-gallery-empty-hint" [xAlign]="2"
            [text]="history().query() ? 'Essayez un autre terme de recherche.' : emptyHint()" />
        </StBoxLayout>
      }
    </StBoxLayout>
  </StScrollView>
  <StLabel class="g-os-gallery-empty-hint g-os-clipboard-hint" [xAlign]="2" [text]="keysHint()" />
</StBoxLayout>
