<StScrollView class="g-os-dock-app-folder-scroll" [hscrollbarPolicy]="width() > 0 ? 1 : 2" [vscrollbarPolicy]="height() > 0 ? 1 : 2" [overlayScrollbars]="overlay()"
  [width]="width() > 0 ? width() : -1" [height]="height() > 0 ? height() : -1">
  <StBoxLayout [orientation]="1">
    <GosActor [actor]="content()" />
  </StBoxLayout>
</StScrollView>
