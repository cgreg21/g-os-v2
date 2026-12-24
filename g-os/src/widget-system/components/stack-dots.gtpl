<StBin [reactive]="false">
  <StBoxLayout #dots class="g-os-stack-dots" [orientation]="1" [reactive]="true" [trackHover]="true" [xExpand]="true" [yExpand]="true" [xAlign]="3" [yAlign]="2">
    @for (name of names(); track $index) {
      <StButton [class]="$index === shown() ? 'g-os-stack-dot g-os-stack-dot-shown' : 'g-os-stack-dot'" [canFocus]="true" [accessibleName]="name"
        (clicked)="onChoose()($index)">
        <StWidget class="g-os-stack-dot-mark" />
      </StButton>
    }
  </StBoxLayout>
</StBin>
