<StBoxLayout class="g-os-gallery" [orientation]="1" [reactive]="true" [width]="width" [height]="height">
  <StBoxLayout class="g-os-gallery-header">
    <StLabel class="g-os-gallery-title" [yAlign]="2" [xExpand]="true" [text]="state().title()" />
    <StBoxLayout class="g-os-gallery-chips">
      @for (choice of state().targets; track choice.key) {
        <StButton class="g-os-gallery-chip" [class.g-os-gallery-chip-selected]="choice.key === state().target.get()"
          [label]="choice.label" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="state().pickTarget(choice.key)" />
      }
    </StBoxLayout>
    <StButton class="g-os-gallery-done" label="Terminé" [reactive]="true" [canFocus]="true" [trackHover]="true" (clicked)="closed.emit()" />
  </StBoxLayout>
  <StEntry class="g-os-gallery-search" hint-text="Rechercher des widgets" [canFocus]="true" [autofocus]="true"
    (textChange)="state().query.set($event)" />
  <StBoxLayout class="g-os-gallery-body" [xExpand]="true" [yExpand]="true">
    <StBoxLayout class="g-os-gallery-sidebar" [orientation]="1" [width]="150" [xExpand]="false" [yExpand]="true">
      @for (name of state().categories(); track name) {
        <StButton class="g-os-gallery-category" [class.g-os-gallery-category-selected]="name === state().category.get()"
          [label]="name" [reactive]="true" [canFocus]="true" [trackHover]="true" [xExpand]="true" (clicked)="state().category.set(name)" />
      }
    </StBoxLayout>
    <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [yExpand]="true">
      <StBoxLayout class="g-os-gallery-grid" [orientation]="1" [xExpand]="true" #grid>
        @for (row of state().rows(); track row.key) {
          <StBoxLayout class="g-os-gallery-grid">
            @for (entry of row.entries; track entry.manifest.id) {
              <g-os-gallery-tile [name]="entry.manifest.name" [description]="entry.manifest.description ?? ''"
                [preview]="state().preview(entry)" (picked)="added.emit(entry)" />
            }
          </StBoxLayout>
        } @empty {
          <StBoxLayout class="g-os-gallery-empty" [orientation]="1">
            <StLabel class="g-os-gallery-empty-title" text="Aucun widget disponible ici" />
            <StLabel class="g-os-gallery-empty-hint" [text]="state().hint()" />
          </StBoxLayout>
        }
      </StBoxLayout>
    </StScrollView>
  </StBoxLayout>
</StBoxLayout>
