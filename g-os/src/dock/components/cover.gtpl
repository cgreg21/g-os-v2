<StButton class="g-os-cover" [accessibleName]="name()" [canFocus]="false" [reactive]="true" [width]="room()" [height]="room()" (clicked)="pick()()">
  <StWidget>
    <StIcon [gicon]="gicon()" [iconSize]="iconSize()" [visible]="!loaded.get()" [x]="(room() - iconSize()) / 2" [y]="room() - iconSize()" />
    <StWidget class="g-os-cover-picture" [visible]="loaded.get()" [width]="size.get().width" [height]="size.get().height"
      [x]="(room() - size.get().width) / 2" [y]="room() - size.get().height" #picture />
    <StWidget [visible]="loaded.get()" [width]="size.get().width" [height]="mirror()" [x]="(room() - size.get().width) / 2" [y]="room() + 2" #reflection />
  </StWidget>
</StButton>
