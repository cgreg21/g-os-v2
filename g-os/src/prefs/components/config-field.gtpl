@switch (field().type) {
  @case ('switch') {
    <AdwSwitchRow [title]="field().title" [subtitle]="field().subtitle ?? ''" [active]="asBoolean(values()[field().key])" (activeChange)="values()[field().key] = $event" />
  }
  @case ('number') {
    <AdwSpinRow [title]="field().title" [subtitle]="field().subtitle ?? ''" [adjustment]="adjustment()" [value]="asNumber(values()[field().key])"
      (valueChange)="values()[field().key] = $event" />
  }
  @case ('select') {
    @if (field().pictures && folder()) {
      <g-os-picture-choice [title]="field().title" [subtitle]="field().subtitle ?? ''" [choices]="pictured()" [selected]="choiceIndex()" [extensible]="!!field().collection"
        (pick)="choose($event)" (openFolder)="openFolder()" />
    } @else {
      <GosChoiceRow [title]="field().title" [subtitle]="field().subtitle ?? ''" [model]="choices()" [selected]="choiceIndex()" (selectedChange)="choose($event)" />
    }
  }
  @case ('color') {
    <g-os-color-row [title]="field().title" [subtitle]="field().subtitle ?? ''" [(value)]="values()[field().key]" [fallback]="asText(field().default)" />
  }
  @case ('font') {
    <g-os-font-row [title]="field().title" [subtitle]="field().subtitle ?? ''" [(value)]="values()[field().key]" [fallback]="asText(field().default)" />
  }
  @default {
    @if (field().editor === 'launchers') {
      <g-os-launcher-list [title]="field().title" [(value)]="values()[field().key]" />
    } @else {
      <AdwEntryRow [title]="entryTitle()" [text]="asText(values()[field().key])" (textChange)="values()[field().key] = $event" />
    }
  }
}
