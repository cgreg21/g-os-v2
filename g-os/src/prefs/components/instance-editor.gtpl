<GosSections>
  @if (content.length > 0) {
    <AdwPreferencesPage title="Contenu">
      @for (group of content; track group.title) {
        <g-os-form-group [group]="group" [fields]="fields" [values]="config" [folder]="folder" />
      }
    </AdwPreferencesPage>
  }
  <AdwPreferencesPage title="Apparence">
    @for (group of appearance; track group.title) {
      <g-os-form-group [group]="group" [fields]="fields" [values]="config" [folder]="folder" />
    }
  </AdwPreferencesPage>
  <AdwPreferencesPage title="Placement">
    @if (target() === 'dock') {
      <AdwPreferencesGroup>
        <GosChoiceRow title="Format" subtitle="Le format carré occupe la place d’une icône." choices="Large|Carré" [selected]="numbers.dockSize" (selectedChange)="numbers.dockSize = $event" />
        <AdwSwitchRow title="Verrouiller" subtitle="Le widget ne peut plus être déplacé." [(active)]="locked" />
      </AdwPreferencesGroup>
    } @else {
      <AdwPreferencesGroup>
        <GosChoiceRow title="Écran" [model]="screens()" [selected]="screen" (selectedChange)="screen = $event" />
        <AdwSwitchRow title="Verrouiller" subtitle="Le widget ne peut plus être déplacé." [(active)]="locked" />
        <AdwSwitchRow title="Au premier plan" subtitle="Au-dessus des fenêtres." [(active)]="foreground" [visible]="target() === 'desktop'" />
      </AdwPreferencesGroup>
    }
    @if (target() === 'desktop') {
      @for (group of positions(); track group.title) {
        <AdwPreferencesGroup [title]="group.title" [description]="group.description">
          @for (field of group.fields; track field.key) {
            <AdwSpinRow [title]="field.title" [adjustment]="field.adjustment" [value]="numbers[field.key]"
              (valueChange)="numbers[field.key] = round($event)" />
          }
        </AdwPreferencesGroup>
      }
    }
  </AdwPreferencesPage>
</GosSections>
