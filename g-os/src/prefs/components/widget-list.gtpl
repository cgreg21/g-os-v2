<AdwPreferencesPage [name]="'widgets-' + target()" [title]="title()">
  <AdwPreferencesGroup title="Erreurs" [visible]="errors().length > 0">
    @for (error of errors(); track error[0]) {
      <AdwActionRow [title]="error[0]" [subtitle]="error[1]" />
    }
  </AdwPreferencesGroup>

  <AdwPreferencesGroup [visible]="target() !== 'dock' && monitors().length > 1">
    <GosChoiceRow title="Écran" [model]="monitorLabels()" [selected]="monitorIndex()" (selectedChange)="selectMonitor($event)" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup [title]="listTitle()" [description]="hint()">
    @for (item of instances(); track item.id) {
      <AdwActionRow [title]="name(item)" [subtitle]="placement(item)" [sensitive]="writable()">
        @if (preview(item); as file) {
          <g-os-widget-picture slot="prefix" [file]="file" />
        }
        <GtkSwitch [valign]="3" [active]="item.enabled" tooltip-text="Afficher ce widget" (activeChange)="setEnabled(item, $event)" />
        <GosButton label="Configurer…" tooltip-text="Configurer ce widget" (clicked)="edit(item)" />
        <GosButton icon-name="user-trash-symbolic" tooltip-text="Supprimer ce widget" (clicked)="remove(item)" />
        <GosRowMenu [name]="rowKey(item)" />
      </AdwActionRow>
    } @empty {
      <AdwActionRow title="Aucun widget" [subtitle]="emptyText()" />
    }
    <AdwButtonRow title="Ajouter un widget…" start-icon-name="list-add-symbolic" [sensitive]="writable()" (activated)="add()" />
  </AdwPreferencesGroup>

  @if (target() === 'desktop') {
    <AdwPreferencesGroup title="Grille" description="Commune à tous les écrans.">
      <GosSpinRow key="widget-grid-size" title="Taille d’une case (px)" range="8 128 8" />
      <GosSwitchRow key="widget-show-grid" title="Afficher la grille sur le bureau" />
    </AdwPreferencesGroup>
    <AdwPreferencesGroup title="Piles">
      <GosSwitchRow key="widget-stack-calls" title="Piles intelligentes" subtitle="Une pile montre d’elle-même le widget qui a du nouveau : musique, minuteur, chronomètre ou batterie faible." />
    </AdwPreferencesGroup>
    <AdwPreferencesGroup title="Flou de l’arrière-plan" description="Peut solliciter le processeur graphique.">
      <GosFeatureRow key="desktop-widget-blur" title="Flou des widgets du bureau" subtitle="Les fonds opaques restent opaques.">
        <GosSpinRow key="desktop-widget-blur-radius" title="Intensité du flou des widgets" range="4 24 1" />
      </GosFeatureRow>
      <GosFeatureRow key="gallery-blur" title="Flou de la galerie de widgets">
        <GosSpinRow key="gallery-blur-radius" title="Intensité du flou de la galerie" range="4 48 1" />
      </GosFeatureRow>
    </AdwPreferencesGroup>
  }
</AdwPreferencesPage>
