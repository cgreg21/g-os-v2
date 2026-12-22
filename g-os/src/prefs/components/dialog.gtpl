<AdwToolbarView>
  <AdwHeaderBar slot="top" [showStartTitleButtons]="false" [showEndTitleButtons]="false">
    @if (tool(); as button) {
      <GtkButton [iconName]="button.icon" [tooltipText]="button.tooltip" [sensitive]="button.sensitive" (clicked)="toolClicked.emit()" />
    } @else {
      <GtkButton label="Annuler" action-name="window.close" />
    }
    <GtkButton slot="end" class="suggested-action" [label]="action()" (clicked)="accepted.emit()" />
  </AdwHeaderBar>
  @if (sections(); as stack) {
    <AdwInlineViewSwitcher slot="top" [halign]="3" [marginTop]="6" [marginBottom]="6" [stack]="stack" />
  }
  <ng-content />
</AdwToolbarView>
