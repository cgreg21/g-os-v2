<GtkBox [orientation]="1" [spacing]="8" [marginTop]="8" [marginBottom]="8" [marginStart]="8" [marginEnd]="8">
  <GtkSearchEntry [text]="search()" [hexpand]="true" (searchChanged)="typed()" #field />
  <GtkScrolledWindow [widthRequest]="width()" [minContentHeight]="420" [hscrollbarPolicy]="2">
    <ng-content />
  </GtkScrolledWindow>
</GtkBox>
