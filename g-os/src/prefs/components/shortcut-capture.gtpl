<AdwToolbarView>
  <AdwHeaderBar slot="top" />
  <GtkBox [orientation]="1" [spacing]="18" [marginStart]="24" [marginEnd]="24" [marginTop]="12" [marginBottom]="24">
    <GtkImage icon-name="input-keyboard-symbolic" [pixelSize]="64" class="dim-label" />
    <GtkLabel class="title-2" [label]="name()" [wrap]="true" />
    <GtkLabel label="Appuyez sur les nouvelles touches, avec Super, Ctrl ou Alt. Échap annule." [wrap]="true" [justify]="2" />
    <GtkLabel class="error" [visible]="refusal() !== ''" [label]="refusal()" [wrap]="true" [justify]="2" />
    <GtkButton class="pill" [halign]="3" label="Aucun raccourci" (clicked)="removed.emit()" />
  </GtkBox>
</AdwToolbarView>
