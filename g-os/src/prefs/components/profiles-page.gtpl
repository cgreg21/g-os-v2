<AdwPreferencesPage name="profiles-page" title="Profils">
  <AdwPreferencesGroup title="Profils" description="Un profil garde tous les réglages de g-os : Dock, barre supérieure, bureau et widgets.">
    @for (profile of m().profiles.all(); track profile) {
      <AdwActionRow [useMarkup]="false" [title]="profile.name" [subtitle]="state(profile)">
        <GosButton label="Appliquer" [tooltipText]="'Appliquer ' + profile.name" [sensitive]="state(profile) === ''" (clicked)="apply(profile)" />
        <GosRowMenu [name]="rowKey(profile)" />
      </AdwActionRow>
    } @empty {
      <AdwActionRow title="Aucun profil" subtitle="Enregistrez la configuration actuelle pour la retrouver plus tard." />
    }
    <AdwButtonRow title="Enregistrer la configuration actuelle…" start-icon-name="list-add-symbolic" (activated)="save()" />
  </AdwPreferencesGroup>

  <AdwPreferencesGroup title="Sauvegarde" description="Un fichier à garder en lieu sûr, ou à ouvrir sur un autre ordinateur.">
    <AdwActionRow title="Exporter la configuration actuelle" subtitle="Le fichier contient aussi le texte des notes et des tâches.">
      <GosButton label="Exporter…" (clicked)="exportCurrent()" />
    </AdwActionRow>
    <AdwActionRow title="Importer une sauvegarde" subtitle="Elle s’ajoute aux profils, sans rien changer avant « Appliquer ».">
      <GosButton label="Importer…" (clicked)="importProfile()" />
    </AdwActionRow>
  </AdwPreferencesGroup>
</AdwPreferencesPage>
