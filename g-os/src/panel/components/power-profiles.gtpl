<GosGridRow class="g-os-menu-segments" [xExpand]="true">
  @for (choice of owner().profileChoices.get(); track choice.profile) {
    <StButton class="button g-os-menu-segment" [label]="choice.label" [accessibleName]="choice.accessibleName"
      [checked]="choice.active" [reactive]="true" [canFocus]="true" [trackHover]="true" [xExpand]="true"
      (clicked)="owner().pickProfile(choice.profile)" />
  }
</GosGridRow>
