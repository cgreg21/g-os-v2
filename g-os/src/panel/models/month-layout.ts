/** The month calendar in the room it is given, kept apart from GJS so it can be tested with Node. */

export interface MonthLayout {
  /** Today's date above the month, where there is room for it. */
  readonly showDate: boolean;
  /** The height of a week, in pixels. */
  readonly cell: number;
  readonly width: number;
}

/** What each part of the calendar gets as its style; empty outside a widget, where the theme gives the sizes. */
export interface MonthStyles {
  readonly root: string;
  readonly box: string;
  readonly header: string;
  readonly month: string;
  readonly pager: string;
  readonly heading: string;
  readonly day: string;
  readonly week: string;
}

export const THEME_STYLES: MonthStyles = { root: '', box: '', header: '', month: '', pager: '', heading: '', day: '', week: '' };

/** A month always shows six weeks. */
const WEEKS = 6;
/** The weekday initials, compared with the height of a week. */
const HEADING = 0.75;
const CELL_MIN = 10;
/** The size of a day in the menu of the clock: below it, the month alone takes the room. */
const CELL_COMFORTABLE = 32;
const CELL_MAX = 48;
/** The day and the date, in the largest of the usual themes. */
const DATE_HEIGHT = 76;
/** Days are at most this much further apart in a row than in a column. */
const STRETCH = 1.5;

export function monthLayout(width: number, height: number, columns: number): MonthLayout {
  const cellFor = (room: number) => Math.min(Math.floor(room / (1 + HEADING + WEEKS)), Math.floor(width / columns), CELL_MAX);
  const showDate = cellFor(height - DATE_HEIGHT) >= CELL_COMFORTABLE;
  const cell = Math.max(CELL_MIN, cellFor(showDate ? height - DATE_HEIGHT : height));
  return { showDate, cell, width: Math.min(width, Math.floor(cell * STRETCH) * columns) };
}

export function monthStyles({ cell, width }: MonthLayout): MonthStyles {
  const none = 'margin: 0; padding: 0; border-width: 0; min-width: 0; min-height: 0;';
  const font = Math.max(8, Math.round(cell * 0.2 + 5.6));
  const square = `width: ${cell - 2}px; height: ${cell - 2}px; margin: 1px; padding: 0; border-width: 0; min-width: 0; min-height: 0;`;
  return {
    root: `width: ${width}px;`,
    box: `${none} spacing: 0;`,
    header: `${none} spacing: 0; height: ${cell}px;`,
    month: `${none} font-size: ${font + 1}px;`,
    pager: `${square} icon-size: ${Math.min(16, cell - 4)}px;`,
    heading: `${none} height: ${Math.floor(cell * HEADING)}px; font-size: ${font - 1}px;`,
    day: `${square} font-size: ${font}px;`,
    week: `${none} font-size: ${Math.max(7, font - 2)}px;`,
  };
}
