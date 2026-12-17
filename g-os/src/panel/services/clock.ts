import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { createMonthCalendar } from '../components/month-calendar.ts';
import { addButton, addPopupMenu } from './buttons.ts';
import type { PanelBar } from './panel-bar.ts';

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
}

function toggleCalendar(bar: PanelBar): void {
  if (!bar.calendarMenu) {
    const menu = addPopupMenu(bar, bar.clockButton, 'g-os-calendar-menu');
    const { calendar, dispose } = createMonthCalendar();
    bar.scope.add(dispose);
    menu.box.add_child(calendar.actor!);
    menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
      if (open) calendar.showToday();
    });
    bar.calendarMenu = menu;
  }
  (Main.panel.statusArea as any).dateMenu?.menu?.close();
  bar.closeOtherCalendars?.(bar);
  bar.calendarMenu.toggle();
}
