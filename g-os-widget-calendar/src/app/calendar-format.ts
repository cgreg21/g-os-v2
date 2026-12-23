/** Formats of the calendar, kept apart from GJS so they can be tested with Node. */
import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** What g-os shows in the bar and in the Dock: a page of the calendar, and beside it the day in full. */
export function calendarCompact(format: (pattern: string) => string, showWeekday: boolean, place: CompactFormat): CompactView {
  const day = format('%-d');
  const name = capital(format('%A %-d %B %Y'));
  if (place === 'line') return { pictures: [{ icon: 'x-office-calendar-symbolic' }], title: format(showWeekday ? '%a %-d %b' : '%-d %b'), name };
  const caption = format('%b').replace('.', '').toUpperCase();
  return { pictures: [{ caption, text: day }], title: capital(format('%A')), detail: format('%-d %B'), name };
}
