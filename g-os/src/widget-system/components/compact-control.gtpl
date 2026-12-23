<StButton [class]="buttonClass()" [reactive]="enabled()" [canFocus]="true" [trackHover]="true" [xAlign]="2" [yAlign]="2" [yExpand]="over()" [width]="size()" [height]="size()"
  [opacity]="enabled() ? 255 : 128" [visible]="shown() && control() !== null" [accessibleName]="control()?.name ?? ''" (clicked)="control()?.run()">
  <StIcon [iconName]="control()?.icon ?? null" [iconSize]="iconSize()" />
</StButton>
