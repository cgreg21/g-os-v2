<StButton [reactive]="true" [trackHover]="true" [canFocus]="true" [accessibleName]="title()" (clicked)="onActivate()()">
  <StWidget [clipToAllocation]="true" #viewport>
    @if (source) {
      <ClutterClone [source]="source" [reactive]="false" #clone />
    } @else {
      <StIcon icon-name="application-x-executable-symbolic" [iconSize]="96" #clone />
    }
  </StWidget>
</StButton>
