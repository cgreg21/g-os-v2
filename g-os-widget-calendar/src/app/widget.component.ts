import {
  Component, input, signal, type GosWidgetContext, type StActor,
} from 'gnome-extension-framework/runtime';

/** Values of the `configuration` fields declared in widget.json. */
export interface CalendarConfig {
  readonly view: string;
  readonly 'show-weekday': boolean;
  readonly [key: string]: string | number | boolean;
}

/** The month calendar of g-os. */
interface MonthCalendar {
  readonly actor: StActor;
  readonly selectedDate: unknown;
  setDate(date: unknown): void;
}

@Component({selector: 'g-os-calendar-widget', templateUrl: './widget.component.gtpl'})
export default class CalendarWidgetComponent {
  readonly context = input.required<GosWidgetContext<CalendarConfig>>();
  /** Changes each time the clock does, so the texts are read again. */
  readonly tick = signal(0);
  private calendar: MonthCalendar | null = null;
  private handle: StActor | null = null;

  readonly refs = {
    handle: (handle: StActor) => { this.handle = handle; },
    calendar: (host: {add_child(child: StActor): void}) => {
      const calendar = this.context().api.createMonthCalendar() as MonthCalendar | null;
      if (!calendar) return;
      this.calendar = calendar;
      host.add_child(calendar.actor);
    },
  };

  onInit(): void {
    // Disconnected by g-os when the view is destroyed.
    this.context().api.watchClock(() => this.update());
    this.update();
  }

  /** The month view is dragged by its heading. */
  dragHandle(): StActor | undefined {
    return this.isMonth() ? this.handle ?? undefined : undefined;
  }

  title(): string {
    return 'Calendrier';
  }

  monthText(): string {
    return this.now('%B %Y');
  }

  dayText(): string {
    return this.now('%d');
  }

  weekdayText(): string {
    return this.now('%A');
  }

  topText(): string {
    return this.now('%A %d %B');
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isMonth(): boolean {
    return this.context().config.view === 'Mois';
  }

  showWeekday(): boolean {
    return this.context().config['show-weekday'];
  }

  rootClass(): string {
    return this.isTopbar() ? '' : 'g-os-desktop-widget g-os-desktop-widget-calendar';
  }

  private now(format: string): string {
    this.tick.get();
    return this.context().api.now().format(format) ?? '';
  }

  private update(): void {
    this.tick.set(this.tick.get() + 1);
    if (this.calendar) this.calendar.setDate(this.calendar.selectedDate);
  }
}
