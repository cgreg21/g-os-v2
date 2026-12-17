import type {CalendarDay} from 'gnome-extension-framework/runtime';

/**
 * The Shell's own style classes of a day cell, in the Shell's order. `column` and `row` are the cell's place in
 * the grid; the top row and the left column get their edge classes.
 */
export function calendarDayStyle(day: CalendarDay, column: number, row: number): string {
    return [column === 0 ? 'calendar-day-left' : '', row === 0 ? 'calendar-day-top' : '', 'calendar-day',
        day.weekend ? 'calendar-weekend' : 'calendar-weekday',
        day.today ? 'calendar-today' : day.otherMonth ? 'calendar-other-month' : ''].filter(Boolean).join(' ');
}

/** The name of the shown month, with its year only when that is not the current year. */
export function calendarMonthTitle(selected: Date, today: Date, locale: string | undefined): string {
    return selected.toLocaleDateString(locale,
        selected.getFullYear() === today.getFullYear() ? {month: 'long'} : {month: 'long', year: 'numeric'});
}
