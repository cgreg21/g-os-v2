@for (option of options(); track option.key) {
  @if (option.choices) {
    <GosChoiceRow [title]="option.title" [model]="option.choices" [selected]="option.value"
      (selectedChange)="change(option.key, $event)" />
  } @else {
    <GosNumberRow [title]="option.title" [adjustment]="option.adjustment" [value]="option.value"
      (valueChange)="change(option.key, round($event))" />
  }
}
