<AdwPreferencesRow [title]="title()" [activatable]="false" [focusable]="false">
  <GtkBox class="g-os-picture-choice" [orientation]="1" [spacing]="6" [marginTop]="10" [marginBottom]="8" [marginStart]="6" [marginEnd]="6">
    <GtkLabel [label]="title()" [xalign]="0" [marginStart]="8" />
    <GtkLabel class="caption dim-label" [label]="subtitle()" [xalign]="0" [marginStart]="8" [wrap]="true" [visible]="subtitle() !== ''" />
    <GtkFlowBox [homogeneous]="true" [minChildrenPerLine]="3" [maxChildrenPerLine]="6" [rowSpacing]="6" [columnSpacing]="6"
      (childActivated)="pick.emit($event.get_index())" #pictures />
    <GtkButton class="flat" label="Ajouter : ouvrir le dossier" [halign]="3" [visible]="extensible()" (clicked)="openFolder.emit()" />
  </GtkBox>
</AdwPreferencesRow>
