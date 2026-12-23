<StBoxLayout class="g-os-month-calendar" [orientation]="1" [style]="styles().root">
  <StButton class="datemenu-today-button" [xExpand]="true" [visible]="dateShown()" [canFocus]="true" [reactive]="!sameDay(selected(), today())"
    [accessibleName]="dayName() + ' ' + dateText()" (clicked)="showToday()">
    <StBoxLayout [orientation]="1" [xExpand]="true">
      <StLabel class="day-label" [xAlign]="1" [text]="dayName()" />
      <StLabel class="date-label" [xAlign]="1" [text]="dateText()" />
    </StBoxLayout>
  </StButton>
  <StBoxLayout class="calendar" [orientation]="1" [style]="styles().box" [reactive]="true" (scrollEvent)="scroll($event)">
    <StBoxLayout class="calendar-month-header" [style]="styles().header">
      <StButton class="calendar-change-month-back pager-button" accessible-name="Mois précédent" [iconName]="previousIcon()"
        [style]="styles().pager" [canFocus]="true" (clicked)="showMonth(-1)" />
      <StLabel class="calendar-month-label" [style]="styles().month" [canFocus]="true" [xExpand]="true" [xAlign]="2" [yAlign]="2" [text]="monthText()" />
      <StButton class="calendar-change-month-forward pager-button" accessible-name="Mois suivant" [iconName]="nextIcon()"
        [style]="styles().pager" [canFocus]="true" (clicked)="showMonth(1)" />
    </StBoxLayout>
    <GosGridRow [xExpand]="true">
      @for (cell of headings(); track cell.key) {
        <StLabel class="calendar-day-heading" [style]="styles().heading" [xExpand]="true" [canFocus]="cell.text !== ''" [text]="cell.text" [accessibleName]="cell.name" />
      }
    </GosGridRow>
    @for (week of weeks(); track week.key) {
      <GosGridRow [xExpand]="true">
        @for (cell of week.cells; track cell.key) {
          @if (cell.date) {
            <StButton [class]="cell.style" [style]="styles().day" [xExpand]="true" [xAlign]="2" [label]="cell.text" [accessibleName]="cell.name" [canFocus]="true"
              [state.selected]="sameDay(cell.date, selected())" (clicked)="setDate(cell.date, true)" #day />
          } @else {
            <StLabel class="calendar-week-number" [style]="styles().week" [xExpand]="true" [canFocus]="true" [yAlign]="2" [text]="cell.text" [accessibleName]="cell.name" />
          }
        }
      </GosGridRow>
    }
  </StBoxLayout>
</StBoxLayout>
