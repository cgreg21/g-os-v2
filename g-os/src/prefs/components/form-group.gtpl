<AdwPreferencesGroup [title]="group().title" [visible]="shown().length > 0">
  @for (item of shown(); track item.key) {
    @if (item.options.length > 0) {
      <AdwExpanderRow [title]="item.title" [subtitle]="item.subtitle" [showEnableSwitch]="item.field !== null"
        [enableExpansion]="isOn(item)" (enableExpansionChange)="turn(item, $event)" [expanded]="false">
        @for (option of optionsOf(item); track option.key) {
          <g-os-config-field [field]="option" [values]="values()" [folder]="folder()" />
        }
      </AdwExpanderRow>
    } @else {
      <g-os-config-field [field]="item.field" [values]="values()" [folder]="folder()" />
    }
  }
</AdwPreferencesGroup>
