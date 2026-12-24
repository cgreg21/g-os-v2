<StButton [class]="buttonClass()" [reactive]="enabled()" [canFocus]="true" [trackHover]="true" [xAlign]="2" [yAlign]="2" [yExpand]="over()" [width]="size() * zoom()" [height]="size() * zoom()"
  [opacity]="enabled() ? 255 : 128" [visible]="shown() && control() !== null" [accessibleName]="control()?.name ?? ''" (clicked)="control()?.run()" [ref]="refs.root">
  <StIcon [gicon]="gicon()" [iconSize]="iconSize()" />
</StButton>
