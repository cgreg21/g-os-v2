@switch (field().type) {
  @case ('switch') {
    <AdwSwitchRow [title]="field().title" [active]="asBoolean(values()[field().key])" (activeChange)="values()[field().key] = $event" />
  }
  @case ('number') {
    <GosNumberRow [title]="field().title" [adjustment]="adjustment()" [value]="asNumber(values()[field().key])"
      (valueChange)="values()[field().key] = $event" />
  }
  @case ('select') {
    <GosChoiceRow [title]="field().title" [model]="choices()" [selected]="choiceIndex()" (selectedChange)="choose($event)" />
  }
  @case ('color') {
    <g-os-color-row [title]="field().title" [(value)]="values()[field().key]" [fallback]="asText(field().default)" />
  }
  @case ('font') {
    <g-os-font-row [title]="field().title" [(value)]="values()[field().key]" [fallback]="asText(field().default)" />
  }
  @default {
    <GosEntryRow [title]="field().title" [text]="asText(values()[field().key])" (textChange)="values()[field().key] = $event" />
  }
}
