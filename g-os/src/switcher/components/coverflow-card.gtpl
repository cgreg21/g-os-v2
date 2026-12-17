<StButton [reactive]="true" [trackHover]="true" [canFocus]="true" [accessibleName]="title()" (clicked)="onActivate()()">
  <StWidget [clipToAllocation]="true" [ref]="refs.viewport">
    @if (source) {
      <ClutterClone [source]="source" [reactive]="false" [ref]="refs.clone" />
    } @else {
      <StIcon icon-name="application-x-executable-symbolic" [iconSize]="96" [ref]="refs.clone" />
    }
  </StWidget>
</StButton>
