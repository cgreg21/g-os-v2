<StBoxLayout class="g-os-gallery" [orientation]="1" [reactive]="true" [width]="width()">
  <StLabel class="g-os-gallery-title" [xAlign]="2" text="Dispositions de fenêtres" />
  <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [yExpand]="true">
    <StBoxLayout class="g-os-snap-rows" [orientation]="1" [xExpand]="true">
      @for (row of state().rows.get(); track row) {
        <StBoxLayout class="g-os-snap-row">
          @for (card of row.cards; track card.layout) {
            <g-os-layout-card [layout]="card.layout" [named]="named()" [number]="card.index + 1" [width]="state().cardWidth" [iconOf]="iconOf()"
              [selected]="card.index === state().index.get()" [removing]="card.layout === state().removing.get()"
              (picked)="picked.emit(card.layout)" (removed)="state().remove(card.layout)" (autoToggled)="state().toggleAuto(card.layout)"
              (startupToggled)="state().toggleStartup(card.layout)" (workspaceTurned)="state().turnWorkspace(card.layout)" />
          }
        </StBoxLayout>
      } @empty {
        <StBoxLayout class="g-os-gallery-empty" [orientation]="1" [xExpand]="true">
          <StLabel class="g-os-gallery-empty-title" [xAlign]="2" text="Aucune disposition" />
          <StLabel class="g-os-gallery-empty-hint" [xAlign]="2" text="Rangez vos fenêtres, puis enregistrez-les ici pour les retrouver d’un geste." />
        </StBoxLayout>
      }
    </StBoxLayout>
  </StScrollView>
  <StBoxLayout class="g-os-gallery-header" [visible]="suggestion() !== ''">
    <StEntry class="g-os-gallery-search" [hintText]="suggestion()" [canFocus]="true" [xExpand]="true" [autofocus]="state().layouts.get().length === 0" #name />
    <StButton class="g-os-gallery-done" label="Enregistrer l’actuelle" [reactive]="true" [trackHover]="true" [yAlign]="2" (clicked)="saved.emit()" />
  </StBoxLayout>
  <StLabel class="g-os-gallery-empty-hint" [xAlign]="2" [text]="hint()" />
</StBoxLayout>
