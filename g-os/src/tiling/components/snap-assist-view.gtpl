<StBoxLayout class="g-os-gallery g-os-snap-assist" [orientation]="1" [reactive]="true" [width]="width()" [height]="height()">
  <StLabel class="g-os-gallery-title" [xAlign]="2" text="Compléter l’espace libre" />
  <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [yExpand]="true" #scroll>
    <StBoxLayout class="g-os-snap-rows" [orientation]="1" [xExpand]="true" [yExpand]="true" [yAlign]="2">
      @for (row of state().rows; track row.key) {
        <StBoxLayout class="g-os-snap-row" [xAlign]="2">
          @for (item of row.items; track item.id) {
            <g-os-snap-assist-card #card [item]="item" [width]="state().cardWidth" [selected]="item === state().selected()" (picked)="picked.emit(item)" />
          }
        </StBoxLayout>
      }
    </StBoxLayout>
  </StScrollView>
</StBoxLayout>
