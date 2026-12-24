<StBoxLayout class="g-os-gallery g-os-clipboard" [orientation]="1" [reactive]="true" [width]="width">
  <StLabel class="g-os-gallery-title" text="Rappels" />
  <StEntry class="g-os-gallery-search" hint-text="Appeler le garage demain à 15 h" [canFocus]="true" [text]="sentence()" [autofocus]="true"
    (textChange)="list().type($event)" />
  <StLabel class="g-os-reminders-moment" [class.g-os-reminders-found]="list().moment() !== ''" ellipsize="end"
    [text]="list().moment() || 'Quand ? « dans 20 min », « à 15 h », « lundi à 9 h », « tous les mardis à 20 h »…'" />
  @if (list().lines().length > 0) {
    <StScrollView [hscrollbarPolicy]="2" [vscrollbarPolicy]="1" [overlayScrollbars]="true" [xExpand]="true" [yExpand]="true">
      <StBoxLayout class="g-os-clipboard-list" [orientation]="1" [xExpand]="true">
        @for (line of list().lines(); track line.id) {
          <StBoxLayout class="g-os-clipboard-row" [xExpand]="true">
            <StBoxLayout class="g-os-clipboard-content" [orientation]="1" [xExpand]="true" [yAlign]="2">
              <StLabel class="g-os-clipboard-title" ellipsize="end" [text]="line.text" />
              <StLabel class="g-os-clipboard-details" ellipsize="end" [text]="line.when" />
            </StBoxLayout>
            <StButton class="g-os-clipboard-action" [reactive]="true" [trackHover]="true" [yAlign]="2" accessible-name="Retirer ce rappel"
              (clicked)="removed.emit(line.id)">
              <StIcon icon-name="window-close-symbolic" [iconSize]="16" />
            </StButton>
          </StBoxLayout>
        }
      </StBoxLayout>
    </StScrollView>
  }
  <StLabel class="g-os-gallery-empty-hint g-os-clipboard-hint" [xAlign]="2" text="Entrée : ajouter  ·  Échap : fermer" />
</StBoxLayout>
