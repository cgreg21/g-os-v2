import {
  Component, effect, input, refitOnResize, signal, type GosWidgetContext, type StActor,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import { calendarCompact } from './calendar-format.ts';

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
  /** Gives the calendar its room. Missing from the first versions of g-os. */
  fit?(width: number, height: number): void;
}

/** The parts of the root St actor used to measure the room of the month. */
interface Card {
  get_stage(): unknown;
  get_width(): number;
  get_height(): number;
  get_theme_node(): { get_horizontal_padding(): number; get_vertical_padding(): number; get_length(property: string): number };
}

@Component({selector: 'g-os-calendar-widget', templateUrl: './widget.component.gtpl'})
export default class CalendarWidgetComponent {
  readonly context = input.required<GosWidgetContext<CalendarConfig>>();
  /** Changes each time the clock does, so the texts are read again. */
  readonly tick = signal(0);
  private calendar: MonthCalendar | null = null;

  readonly refs = {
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
    const { compact, compactFormat } = this.context().api as unknown as CompactApi;
    if (compactFormat) effect(() => compact(calendarCompact((pattern) => this.now(pattern), this.showWeekday(), compactFormat)));
  }

  /** Called by widget.ts with the root actor: the month follows the size of its card. */
  bindSize(root: object): void {
    if (this.calendar) refitOnResize(this.context().api, root, () => this.fit(root as Card));
  }

  private fit(card: Card): void {
    // Outside the stage an actor has no theme.
    if (!card.get_stage()) return;
    const node = card.get_theme_node();
    // The content is centred between two stretched blocks, each with the spacing of the card.
    this.calendar?.fit?.(card.get_width() - node.get_horizontal_padding(),
      card.get_height() - node.get_vertical_padding() - 2 * node.get_length('spacing'));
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

  isMonth(): boolean {
    return this.context().target === 'desktop' && this.context().config.view === 'Mois';
  }

  showWeekday(): boolean {
    return this.context().config['show-weekday'];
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
