<StWidget [width]="width()" [height]="height()">
  @for (item of items(); track item.key) {
    <StBin [x]="item.x" [y]="item.y" [width]="item.width" [height]="item.height">
      <GosActor [actor]="item.actor" />
    </StBin>
  }
</StWidget>
