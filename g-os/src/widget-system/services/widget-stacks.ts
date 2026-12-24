import type St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { mountShellView } from 'gnome-extension-framework/ui';
import { conceal, reveal } from '../../common/services/motion.ts';
import { scrollSteps } from '../../common/models/scroll-steps.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { StackDots } from '../components/stack-dots.ts';
import { Calls, shownIn, turned } from '../models/stacks.ts';

const SHOWN = 'widget-stack-shown';
/** Whether the widgets can call for attention. */
const CALLS = 'widget-stack-calls';
/** How long the dots stay after the pointer left, in milliseconds: it goes from a widget to them, or to the next widget. */
const LINGER = 400;
/** Two fingers send many events: a widget is shown for this long at least, in milliseconds. */
const PAUSE = 220;

/** A desktop widget, as its stack sees it. */
export interface StackedWidget {
  readonly id: string;
  readonly name: string;
  readonly actor: St.Widget;
  readonly foreground: boolean;
  /** Whether it has something to show: its data, or its icon while the layout is edited. */
  readonly present: boolean;
  /** Whether it asks to be seen. */
  readonly calling: boolean;
}

/** The dots of a stack, over the widget that is shown. */
interface Dots {
  readonly layer: StackDots;
  /** Fills the place of the widget. */
  readonly actor: St.Widget;
  readonly place: Clutter.BindConstraint;
  /** The part under the pointer. */
  readonly column: St.Widget;
  readonly foreground: boolean;
  widgets: readonly StackedWidget[];
}

/** Shows one widget of each stack (`models/stacks.ts`), and lets the wheel and the dots change it. */
export class WidgetStacks {
  private readonly stacks = new Map<string, Dots>();
  private readonly tasks = createGLibTaskScheduler();
  private editing = false;
  private lastTurn = 0;
  private readonly calls = new Calls();

  /** `refresh` has the stacks synced again: after a choice, and when the pointer leaves one, which does not change by itself under it. */
  constructor(private readonly settings: SettingsService, private readonly refresh: () => void) {}

  /** The widget shown in each of the stacks. Their dots are made, updated or removed. */
  sync(stacks: ReadonlyMap<string, readonly StackedWidget[]>, editing: boolean): Set<string> {
    const chosen = this.settings.strv(SHOWN);
    const shown = new Set<string>();
    this.editing = editing;
    for (const [stack, all] of stacks) {
      const widgets = all.filter(({ present }) => present);
      const ids = widgets.map((widget) => widget.id);
      if (!this.isHovered(this.stacks.get(stack))) for (const widget of all) this.calls.update(widget.id, widget.calling && this.settings.bool(CALLS));
      const id = (editing ? undefined : this.calls.latest(ids)) ?? shownIn(ids, chosen);
      if (id !== undefined) shown.add(id);
      if (widgets.length > 1) this.syncDots(stack, widgets, widgets.findIndex((widget) => widget.id === id));
      else this.removeDots(stack);
    }
    for (const stack of [...this.stacks.keys()]) if (!stacks.has(stack)) this.removeDots(stack);
    this.syncHover();
    return shown;
  }

  /** The wheel over a widget: shows the next one of its stack. */
  watch(actor: St.Widget, stackOf: () => string | undefined): void {
    actor.connect('scroll-event', (_actor, event) => this.scroll(stackOf(), event));
    actor.track_hover = true;
    actor.connect('notify::hover', () => this.syncHover());
  }

  /** Shows a widget of a stack instead of the one that was chosen before. */
  choose(id: string, others: readonly string[]): void {
    this.calls.turnDown(others);
    this.settings.setStrv(SHOWN, [...this.settings.strv(SHOWN).filter((one) => one !== id && !others.includes(one)), id]);
    this.refresh();
  }

  destroy(): void {
    this.tasks.destroy();
    for (const stack of [...this.stacks.keys()]) this.removeDots(stack);
  }

  private scroll(stack: string | undefined, event: Clutter.Event): boolean {
    const dots = this.stacks.get(stack ?? '');
    if (!dots) return Clutter.EVENT_PROPAGATE;
    const steps = scrollSteps(event, Clutter);
    const now = event.get_time();
    if (steps && now - this.lastTurn >= PAUSE) {
      this.lastTurn = now;
      this.show(dots, dots.layer.shown() + Math.sign(steps));
    }
    return Clutter.EVENT_STOP;
  }

  private show({ widgets }: Dots, index: number): void {
    const ids = widgets.map(({ id }) => id);
    const next = turned(ids, ids[0], index);
    if (next !== undefined) this.choose(next, ids);
  }

  private syncDots(stack: string, widgets: readonly StackedWidget[], shown: number): void {
    const { actor, foreground } = widgets[shown]!;
    if (this.stacks.get(stack)?.foreground !== foreground) this.removeDots(stack);
    const dots = this.stacks.get(stack) ?? this.addDots(stack, foreground);
    dots.widgets = widgets;
    // Some only react on a part of their card: the wheel turns the stack anywhere.
    for (const widget of widgets) widget.actor.reactive = true;
    dots.layer.names.set(widgets.map(({ name }) => name));
    dots.layer.shown.set(shown);
    dots.place.source = actor;
    dots.actor.get_parent()?.set_child_above_sibling(dots.actor, actor);
  }

  private addDots(stack: string, foreground: boolean): Dots {
    const view = mountShellView(StackDots, { onChoose: (index: number) => this.show(dots, index) });
    const actor = view.view.node as St.Widget;
    const { dots: column } = view.refs<{ dots: St.Widget }>();
    const dots: Dots = {
      layer: view.instance, actor, column, foreground, widgets: [], place: new Clutter.BindConstraint({ coordinate: Clutter.BindCoordinate.ALL }),
    };
    actor.add_constraint(dots.place);
    column.connect('scroll-event', (_column, event) => this.scroll(stack, event));
    column.connect('notify::hover', () => this.syncHover());
    actor.hide();
    if (foreground) Main.layoutManager.addChrome(actor);
    else (Main.layoutManager as any)._backgroundGroup.add_child(actor);
    this.stacks.set(stack, dots);
    return dots;
  }

  private removeDots(stack: string): void {
    const dots = this.stacks.get(stack);
    if (!dots) return;
    this.stacks.delete(stack);
    if (dots.foreground) Main.layoutManager.removeChrome(dots.actor);
    dots.actor.destroy();
  }

  /** The dots are shown while the pointer is over the stack, and while the layout is edited. */
  private syncHover(): void {
    if (!this.stacks.size) return;
    const wanted = (dots: Dots): boolean => this.editing || this.isHovered(dots);
    for (const dots of this.stacks.values()) if (wanted(dots)) reveal(dots.actor);
    this.tasks.timeout('leave', LINGER, () => {
      const left = [...this.stacks.values()].filter((dots) => dots.actor.visible && !wanted(dots));
      for (const { actor } of left) conceal(actor);
      if (left.length > 0) this.refresh();
    });
  }

  private isHovered(dots: Dots | undefined): boolean {
    return dots !== undefined && [dots.column, ...dots.widgets.map(({ actor }) => actor)].some((one) => one.visible && one.hover);
  }
}
