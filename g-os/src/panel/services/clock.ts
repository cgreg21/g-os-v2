import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import { createMonthCalendar } from '../components/month-calendar.ts';
import { addButton, addPopupMenu } from './buttons.ts';
import type { PanelBar } from './panel-bar.ts';

/** Time left to the bar to settle after it is built, in ms. */
const PREPARATION = 1000;

/** The clock of the bar; a click opens the month calendar. */
export function createClock(bar: PanelBar): void {
  const visible = bar.deps.settings.bool('panel-show-clock');
  bar.clockButton = addButton(bar, {
    text: '', labelName: 'g-os-panel-clock', labelVisible: visible,
    accessibleName: 'Calendrier et événements', styleClass: 'g-os-clock-button', visible,
  });
  bar.clock = bar.clockButton.panelLabel;
  const toggle = () => toggleCalendar(bar);
  bar.clockButton.connect('clicked', toggle);
  bar.clockButton.connect('popup-menu', toggle);
  bar.panel.add_child(bar.clockButton);
  // Made once the bar is there, so that the first click finds its styles ready (`MenuStylesService`).
  const tasks = createTaskScheduler();
  bar.scope.add(() => tasks.destroy());
  if (visible) tasks.timeout('calendar', PREPARATION, () => prepareCalendar(bar));
}

/** `panel-show-clock` in a bar that is already there; the calendar is then made at the first click. */
export function syncClockVisibility(bar: PanelBar): void {
  const visible = bar.deps.settings.bool('panel-show-clock');
  bar.clock.visible = visible;
  bar.clockButton.visible = visible;
}

function prepareCalendar(bar: PanelBar): void {
  if (bar.calendarMenu) return;
  const menu = addPopupMenu(bar, bar.clockButton, 'g-os-calendar-menu');
  const { calendar, dispose } = createMonthCalendar();
  bar.scope.add(dispose);
  menu.box.add_child(calendar.actor!);
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (open) calendar.showToday();
  });
  bar.calendarMenu = menu;
}

function toggleCalendar(bar: PanelBar): void {
  prepareCalendar(bar);
  (Main.panel.statusArea as any).dateMenu?.menu?.close();
  bar.closeOtherCalendars?.(bar);
  bar.calendarMenu!.toggle();
}
