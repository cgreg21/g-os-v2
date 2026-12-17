<GosScrolledList>
  <Flex direction="column" gap="12">
    <AdwPreferencesGroup title="Position et format">
      @if (target() === 'desktop') {
        <GosChoiceRow title="Ecran" [model]="screens()" [selected]="screen" (selectedChange)="screen = $event" />
        @for (field of positions(); track field.key) {
          <GosNumberRow [title]="field.title" [adjustment]="field.adjustment" [value]="numbers[field.key]"
            (valueChange)="numbers[field.key] = round($event)" />
        }
      } @else {
        <GosChoiceRow title="Format du Dock" choices="Large|1x1" [selected]="numbers.dockSize" (selectedChange)="numbers.dockSize = $event" />
      }
      <AdwSwitchRow title="Verrouiller le placement" [(active)]="locked" />
      <AdwSwitchRow title="Au premier plan" [(active)]="foreground" [visible]="target() === 'desktop'" />
    </AdwPreferencesGroup>
    @for (section of sections(); track section.title) {
      <AdwPreferencesGroup [title]="section.title">
        @for (field of section.fields; track field.key) {
          <g-os-config-field [field]="field" [values]="config" />
        }
      </AdwPreferencesGroup>
    }
  </Flex>
</GosScrolledList>
