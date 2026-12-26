import Pango from 'gi://Pango';
import { Component, input, refitOnResize, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import { elementStyle, layoutSettings, visibleElements, type Config, type ElementId, type LayoutSettings } from '../services/reclock-config.ts';
import { gapShifts } from '../services/reclock-gaps.ts';
import { fixedSize, fitScale, marginStyle, textStyle } from '../services/reclock-style.ts';
import { reclockTexts, type ReclockTexts } from '../services/reclock-texts.ts';
import { ReclockBlur, type BlurApi } from '../services/reclock-blur.ts';
import { zonedNow } from '../services/reclock-clock.ts';

/** The parts of an St actor used to measure an element. */
interface MeasuredActor {
  readonly style_class?: string | null;
  get_preferred_width(forHeight: number): number[];
  get_preferred_height(forWidth: number): number[];
  clutter_text?: { ellipsize: number };
}

/** The root St actor: its children are the visible elements. */
interface SizedActor extends Container {
  get_stage(): unknown;
  get_width(): number;
  get_height(): number;
}

/** A St actor with children, as the element boxes and labels of the template are. */
interface Container extends MeasuredActor {
  get_children(): Container[];
}

interface TextLabel extends MeasuredActor {
  clutter_text: { ellipsize: number };
  set_translation(x: number, y: number, z: number): void;
}

/** The text labels under an actor: each element is a box that holds a label, possibly several levels down. */
function labelsOf(actor: Container): TextLabel[] {
  const found: TextLabel[] = [];
  const visit = (node: Container): void => {
    if (node.clutter_text) found.push(node as unknown as TextLabel);
    node.get_children().forEach(visit);
  };
  actor.get_children().forEach(visit);
  return found;
}

const EMPTY: ReclockTexts = { day: '', date: '', time: '', secondary: '' };

/**
 * The reClock clock. What it says and how it is styled comes from the services; this component only binds them
 * to the St elements and refits the text when the widget is resized.
 */
@Component({ selector: 'g-os-reclock-widget', templateUrl: './widget.component.gtpl' })
export default class ReclockWidgetComponent {
  readonly context = input.required<GosWidgetContext<Config>>();
  readonly texts = signal<ReclockTexts>(EMPTY);
  /** Factor applied to every configured size, so the text follows the widget size when it is fitted. */
  readonly scale = signal(1);
  private readonly blur = new ReclockBlur();
  private actor: SizedActor | null = null;
  private destroyed = false;

  onInit(): void {
    const { api, config, target } = this.context();
    api.onCleanup(() => { this.destroyed = true; });
    const update = () => {
      const zoned = visibleElements(config, target).includes('secondary') ? zonedNow(String(config.timezone ?? '')) : null;
      this.texts.set(reclockTexts(api.now(), config, api.clockTimeText(), zoned));
      this.fit();
    };
    // Seconds need a tick every second; otherwise the minute change is enough. g-os disconnects both.
    if (config['show-seconds']) api.every(1000, update);
    else api.watchClock(update);
    update();
  }

  /** Called by widget.ts with the root actor: the text is refitted whenever the widget is resized. */
  bindSize(root: object): void {
    const actor = root as SizedActor;
    this.actor = actor;
    refitOnResize(this.context().api, actor, () => this.fit());
  }

  private fit(): void {
    const actor = this.actor;
    // A widget being removed still gets size notifications: measuring it then makes St warn about a detached actor.
    if (!actor || this.destroyed || !actor.get_stage()) return;
    // Never cut a text with "…". Done on every pass: the elements of the template can appear after the first one.
    const labels = labelsOf(actor);
    for (const label of labels) label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
    const { api, config, target } = this.context();
    this.blur.follow(api as BlurApi, config, target, labels);
    const layout = this.layout();
    // The box of the elements, with the margin: the only child of the root that holds labels.
    const stack = actor.get_children().find((child) => labelsOf(child).length > 0);
    if (!stack) return;
    const margins = 2 * layout.padding;
    const size = { width: stack.get_preferred_width(-1)[1] - margins, height: stack.get_preferred_height(-1)[1] - margins };
    const current = this.scale.get();
    const fitted = layout.fit ? this.fittedScale(actor, size, current, layout) : 1;
    // Ignore sub-percent changes so resizing does not cause a redraw loop.
    const next = fitted === null || (layout.fit && Math.abs(fitted - current) <= 0.01) ? current : fitted;
    this.scale.set(next);
    this.spread(labels, layout, actor, layout.row ? size.width * next / current : size.height * next / current);
  }

  private fittedScale(actor: SizedActor, size: { width: number; height: number }, current: number, layout: LayoutSettings): number | null {
    const fixed = fixedSize(layout);
    return fitScale({ width: size.width + fixed.width, height: size.height + fixed.height },
      { width: actor.get_width(), height: actor.get_height() }, current, fixed);
  }

  /** Puts the chosen space between the elements, which the template places against each other. */
  private spread(labels: readonly TextLabel[], layout: LayoutSettings, actor: SizedActor, natural: number): void {
    const available = (layout.row ? actor.get_width() : actor.get_height()) - 2 * layout.padding;
    const shifts = gapShifts(layout.gaps, layout.row ? layout.horizontal : layout.vertical, natural, available);
    labels.forEach((label, index) => {
      const shift = shifts[index] ?? 0;
      label.set_translation(layout.row ? shift : 0, layout.row ? 0 : shift, 0);
    });
  }

  layout(): LayoutSettings {
    return layoutSettings(this.context().config, this.context().target);
  }

  text(id: ElementId): string {
    return this.texts.get()[id];
  }

  /** Not on the root actor: g-os writes the style of the card there. */
  marginStyle(): string {
    return marginStyle(this.layout());
  }

  row(): boolean {
    return this.layout().row;
  }

  justify(): string {
    return this.layout().justify;
  }

  horizontal(): string {
    return this.layout().horizontal;
  }

  vertical(): string {
    return this.layout().vertical;
  }

  textAlign(): number {
    return this.layout().textAlign;
  }

  /** A column's elements take the full width of their stack, so their text can be aligned across it. */
  expand(): boolean {
    return !this.layout().row;
  }

  shows(id: ElementId): boolean {
    return visibleElements(this.context().config, this.context().target).includes(id);
  }

  showDay(): boolean {
    return this.shows('day');
  }

  showDate(): boolean {
    return this.shows('date');
  }

  showTime(): boolean {
    return this.shows('time');
  }

  showSecondary(): boolean {
    return this.shows('secondary');
  }

  style(id: ElementId): string {
    return textStyle(elementStyle(this.context().config, id), this.scale.get(), this.blur.behind(id));
  }

  dayStyle(): string {
    return this.style('day');
  }

  dateStyle(): string {
    return this.style('date');
  }

  timeStyle(): string {
    return this.style('time');
  }

  secondaryStyle(): string {
    return this.style('secondary');
  }
}
