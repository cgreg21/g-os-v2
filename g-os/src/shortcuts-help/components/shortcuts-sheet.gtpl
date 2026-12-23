<StBoxLayout class="g-os-gallery g-os-shortcuts" [orientation]="1" [reactive]="true">
  <StLabel class="g-os-gallery-title" [xAlign]="2" text="Raccourcis clavier" />
  <StBoxLayout class="g-os-shortcuts-columns">
    @for (column of columns(); track $index) {
      <StBoxLayout class="g-os-shortcuts-column" [orientation]="1" [width]="columnWidth">
        @for (group of column; track group.title) {
          <StBoxLayout class="g-os-shortcuts-group" [orientation]="1" [xExpand]="true">
            <StLabel class="g-os-shortcuts-title" [text]="group.title" />
            @for (shortcut of group.shortcuts; track shortcut.name) {
              <StBoxLayout class="g-os-shortcuts-row" [xExpand]="true">
                <StLabel [text]="shortcut.name" [xExpand]="true" [yAlign]="2" ellipsize="end" />
                @for (key of shortcut.keys; track key) {
                  <StLabel class="g-os-shortcuts-key" [text]="key" [yAlign]="2" />
                }
              </StBoxLayout>
            }
          </StBoxLayout>
        }
      </StBoxLayout>
    }
  </StBoxLayout>
</StBoxLayout>
