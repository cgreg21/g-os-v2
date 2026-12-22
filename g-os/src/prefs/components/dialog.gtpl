<GosDialogView>
  <GosDialogHeader>
    @if (tool(); as button) {
      <GtkButton [iconName]="button.icon" [tooltipText]="button.tooltip" [sensitive]="button.sensitive" (clicked)="toolClicked.emit()" />
    } @else {
      <GtkButton label="Annuler" action-name="window.close" />
    }
    <GtkButton class="suggested-action" [label]="action()" (clicked)="accepted.emit()" />
  </GosDialogHeader>
  <ng-content />
</GosDialogView>
