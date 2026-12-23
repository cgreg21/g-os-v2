import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import type St from 'gi://St';
import {buildCalendarMonth, dayOnly, sameDay, shiftMonth, weekdaysFrom, afterNextRender, Component, computed, input, signal, viewChildren, type ReadonlySignal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import {monthLayout, monthStyles, THEME_STYLES, type MonthLayout, type MonthStyles} from '../models/month-layout.ts';
import {calendarDayStyle, calendarMonthTitle} from '../services/calendar-text.ts';

interface Cell {
    key: string;
    text: string;
    name: string;
    date: Date | null;
    style: string;
}


/**
 * The calendar of the clock and of the calendar widget: today's date, then a month to browse. It shows no events
 * and carries the Shell's own style classes (`calendar`, `calendar-day`, `pager-button`…), so any Shell theme
 * styles it as the Shell's calendar.
 */
@Component({selector: 'g-os-month-calendar', templateUrl: './month-calendar.gtpl'})
export class MonthCalendar {
    /** First day of the week (0 for Sunday) and week numbers, read again by `rebuild()`. */
    readonly getWeekStart = input<() => number>(() => 1);
    readonly getShowWeekNumbers = input<() => boolean>(() => false);
    readonly locale = input<string | undefined>(undefined);
    readonly previousIcon = input('pan-start-symbolic');
    readonly nextIcon = input('pan-end-symbolic');
    /** Set by `createMonthCalendar`. */
    actor: Clutter.Actor | null = null;
    readonly sameDay = sameDay;
    readonly selectedDay = signal(dayOnly(new Date()));
    readonly todayDay = signal(dayOnly(new Date()));
    private readonly layoutVersion = signal(0);
    /** The room given by `fit`; none in a menu, which follows the size of the calendar. */
    private readonly room = signal<readonly [width: number, height: number] | null>(null);
    private readonly days = viewChildren<St.Button>('day');
    headingCells!: ReadonlySignal<Cell[]>;
    weekRows!: ReadonlySignal<{key: string; cells: Cell[]}[]>;
    shownMonth!: ReadonlySignal<string>;
    private layout!: ReadonlySignal<MonthLayout | null>;
    private partStyles!: ReadonlySignal<MonthStyles>;


    onInit(): void {
        // Days are laid out again only when the month, today or the week settings change, so a day keeps its
        // button, and the keyboard focus, while one moves the selection inside a month.
        this.shownMonth = computed(() => {
            const selected = this.selectedDay.get();
            return `${selected.getFullYear()}-${selected.getMonth()}`;
        });
        this.headingCells = computed(() => {
            this.layoutVersion.get();
            const cells = weekdaysFrom(this.getWeekStart()()).map(weekday => {
                // 1 January 2023 was a Sunday: any week serves to name the days.
                const sample = new Date(2023, 0, 1 + weekday);
                return this.cell(`h${weekday}`, sample.toLocaleDateString(this.locale(), {weekday: 'narrow'}),
                    sample.toLocaleDateString(this.locale(), {weekday: 'long'}));
            });
            return this.getShowWeekNumbers()() ? [this.cell('h-week', '', ''), ...cells] : cells;
        });
        this.weekRows = computed(() => this.buildWeeks(this.shownMonth.get(), this.todayDay.get(), this.layoutVersion.get()));
        this.layout = computed(() => {
            const room = this.room.get();
            return room && monthLayout(room[0], room[1], this.headingCells.get().length);
        });
        this.partStyles = computed(() => {
            const layout = this.layout.get();
            return layout ? monthStyles(layout) : THEME_STYLES;
        });
    }

    /** Makes the calendar fit in a widget; without a call it has the sizes of the theme. */
    fit(width: number, height: number): void {
        const room = this.room.get();
        if (room?.[0] !== width || room[1] !== height)
            this.room.set([width, height]);
    }

    styles(): MonthStyles {
        return this.partStyles.get();
    }

    dateShown(): boolean {
        return this.layout.get()?.showDate ?? true;
    }

    selected(): Date {
        return this.selectedDay.get();
    }

    today(): Date {
        return this.todayDay.get();
    }

    headings(): Cell[] {
        return this.headingCells.get();
    }

    weeks(): {key: string; cells: Cell[]}[] {
        return this.weekRows.get();
    }

    get selectedDate(): Date {
        return new Date(this.selectedDay.get());
    }

    dayName(): string {
        return this.todayDay.get().toLocaleDateString(this.locale(), {weekday: 'long'});
    }

    dateText(): string {
        return this.todayDay.get().toLocaleDateString(this.locale(), {day: 'numeric', month: 'long', year: 'numeric'});
    }

    /** The year is only worth showing when it is not the current one. */
    monthText(): string {
        return calendarMonthTitle(this.selectedDay.get(), this.todayDay.get(), this.locale());
    }

    /** The wheel browses the months. */
    scroll(event: Clutter.Event): boolean {
        const direction = event.get_scroll_direction();
        const {UP, DOWN, LEFT, RIGHT} = Clutter.ScrollDirection;
        if (direction !== UP && direction !== LEFT && direction !== DOWN && direction !== RIGHT)
            return Clutter.EVENT_PROPAGATE;
        this.showMonth(direction === UP || direction === LEFT ? -1 : 1);
        return Clutter.EVENT_STOP;
    }

    /** Selects a day and shows its month. */
    setDate(date: Date, focus = false): void {
        const today = dayOnly(new Date());
        if (!sameDay(today, this.todayDay.get()))
            this.todayDay.set(today);
        this.selectedDay.set(dayOnly(date));
        if (focus)
            afterNextRender(() => this.days().find(day => day.has_style_pseudo_class('selected'))?.grab_key_focus());
    }

    showToday(): void {
        this.setDate(new Date());
    }

    /** Moves by whole months, keeping the day when the month has it. */
    showMonth(months: number): void {
        this.setDate(shiftMonth(this.selectedDay.get(), months));
    }

    /** Lays everything out again; needed when the week start or the week numbers change. */
    rebuild(): void {
        this.layoutVersion.set(this.layoutVersion.get() + 1);
    }

    private cell(key: string, text: string, name: string, date: Date | null = null, style = ''): Cell {
        return {key, text, name, date, style};
    }

    private buildWeeks(month: string, today: Date, version: number) {
        const [year, monthIndex] = month.split('-').map(Number);
        const shown = new Date(year, monthIndex, 1);
        return buildCalendarMonth(shown, {weekStart: this.getWeekStart()(), today}).map((week, index) => {
            // Same classes as the Shell's calendar, in the same order.
            const cells = week.days.map((day, column) => {
                const style = calendarDayStyle(day, column, index);
                const key = `${version}-${day.date.toDateString()}`;
                return this.cell(key, String(day.date.getDate()), day.date.toLocaleDateString(this.locale(),
                    {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}), day.date, style);
            });
            const number = this.cell(`w${version}-${week.weekNumber}`, String(week.weekNumber).padStart(2, '0'),
                `Semaine ${week.weekNumber}`);
            return {key: `${version}-${week.days[0].date.toDateString()}`,
                cells: this.getShowWeekNumbers()() ? [number, ...cells] : cells};
        });
    }
}

/**
 * A month calendar that follows the GNOME calendar settings (first day of the week, week numbers). The
 * returned `dispose` stops following them; destroying `calendar.actor` destroys the calendar.
 */
export function createMonthCalendar(options: {previousIcon?: string; nextIcon?: string; locale?: string} = {}):
    {calendar: MonthCalendar; dispose(): void} {
    const settings = new Gio.Settings({schema_id: 'org.gnome.desktop.calendar'});
    const view = mountShellView(MonthCalendar, {
        ...options,
        getWeekStart: () => {
            // The key is recent; without it, or left on "default" (0), the locale decides.
            const chosen = settings.settings_schema.has_key('week-start-day') ? settings.get_enum('week-start-day') : 0;
            return chosen === 0 ? Shell.util_get_week_start() : chosen % 7;
        },
        getShowWeekNumbers: () => settings.get_boolean('show-weekdate'),
    });
    const calendar = view.instance;
    const actor = view.view.node;
    calendar.actor = actor;
    const id = settings.connect('changed', () => calendar.rebuild());
    return {calendar, dispose: () => settings.disconnect(id)};
}
