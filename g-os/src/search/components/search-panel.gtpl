<StBoxLayout class="g-os-gallery g-os-search" [orientation]="1" [reactive]="true" [width]="width">
  <StBoxLayout class="g-os-search-field">
    <StIcon class="g-os-search-glass" icon-name="system-search-symbolic" [iconSize]="22" [yAlign]="2" />
    <StEntry class="g-os-search-entry" hint-text="Rechercher ou calculer" [canFocus]="true" [xExpand]="true" [yAlign]="2" #entry
      (textChange)="list().type($event)" />
  </StBoxLayout>
  <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [yExpand]="true"
    [visible]="list().sections().length > 0" #scroll>
    <StBoxLayout class="g-os-search-sections" [orientation]="1" [xExpand]="true">
      @for (section of list().sections(); track section.title) {
        <StBoxLayout [orientation]="1" [xExpand]="true">
          <StLabel class="g-os-shortcuts-title g-os-search-heading" [visible]="section.title !== ''" [text]="section.title" />
          @for (item of section.results; track item.key) {
            <g-os-search-row #row [result]="item" [selected]="item.key === list().current()?.key" (picked)="picked.emit(item)" />
          }
        </StBoxLayout>
      }
    </StBoxLayout>
  </StScrollView>
</StBoxLayout>
