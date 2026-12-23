<StBoxLayout class="g-os-workspace-strip">
  @for (one of items(); track $index) {
    @if (one.active) {
      <StBoxLayout class="g-os-workspace-active">
        <StIcon [iconName]="one.icon" [iconSize]="20" [yAlign]="2" [visible]="one.icon !== ''" />
        <StLabel [text]="one.title" [yAlign]="2" />
        <StIcon class="g-os-workspace-other" icon-name="notifications-disabled-symbolic" [iconSize]="16" [yAlign]="2" [visible]="one.concentration" />
      </StBoxLayout>
    } @else if (one.icon) {
      <StIcon class="g-os-workspace-other" [iconName]="one.icon" [iconSize]="20" [yAlign]="2" />
    } @else {
      <StBin class="ws-switcher-indicator" [yAlign]="2" />
    }
  }
</StBoxLayout>
