<StBoxLayout class="g-os-month-calendar" [orientation]="1">
  <StButton class="datemenu-today-button" [xExpand]="true" [canFocus]="true" [reactive]="!sameDay(selected(), today())"
    [accessibleName]="dayName() + ' ' + dateText()" (clicked)="showToday()">
    <StBoxLayout [orientation]="1" [xExpand]="true">
      <StLabel class="day-label" [xAlign]="1" [text]="dayName()" />
      <StLabel class="date-label" [text]="dateText()" />
    </StBoxLayout>
  </StButton>
  <StBoxLayout class="calendar" [orientation]="1" [reactive]="true" (scrollEvent)="scroll($event)">
    <StBoxLayout class="calendar-month-header">
      <StButton class="calendar-change-month-back pager-button" accessible-name="Mois précédent" [iconName]="previousIcon()"
        [canFocus]="true" (clicked)="showMonth(-1)" />
      <StLabel class="calendar-month-label" [canFocus]="true" [xExpand]="true" [xAlign]="2" [yAlign]="2" [text]="monthText()" />
      <StButton class="calendar-change-month-forward pager-button" accessible-name="Mois suivant" [iconName]="nextIcon()"
        [canFocus]="true" (clicked)="showMonth(1)" />
    </StBoxLayout>
    <GosGridRow [xExpand]="true">
      @for (cell of headings(); track cell.key) {
        <StLabel class="calendar-day-heading" [xExpand]="true" [canFocus]="cell.text !== ''" [text]="cell.text" [accessibleName]="cell.name" />
      }
    </GosGridRow>
    @for (week of weeks(); track week.key) {
      <GosGridRow [xExpand]="true">
        @for (cell of week.cells; track cell.key) {
          @if (cell.date) {
            <StButton [class]="cell.style" [xExpand]="true" [xAlign]="2" [label]="cell.text" [accessibleName]="cell.name" [canFocus]="true"
              [state.selected]="sameDay(cell.date, selected())" (clicked)="setDate(cell.date, true)" #day />
          } @else {
            <StLabel class="calendar-week-number" [xExpand]="true" [canFocus]="true" [yAlign]="2" [text]="cell.text" [accessibleName]="cell.name" />
          }
        }
      </GosGridRow>
    }
  </StBoxLayout>
</StBoxLayout>
