<StButton class="g-os-shelf-tab" [class.g-os-shelf-tab-left]="!right()" [reactive]="true" [trackHover]="true" [canFocus]="true"
  [accessibleName]="'Étagère : ' + count() + (count() > 1 ? ' éléments' : ' élément')" [label]="'' + count()" (clicked)="opened.emit()" />
