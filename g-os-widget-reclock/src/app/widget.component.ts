import Pango from 'gi://Pango';
import { Component, input, refitOnResize, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import { elementStyle, layoutSettings, text, visibleElements, type Config, type ElementId, type LayoutSettings } from '../services/reclock-config.ts';
import { adaptedColor, type ColorMode } from '../services/reclock-colors.ts';
import { contentSize, fixedSize, fitScale, rootStyle, textStyle } from '../services/reclock-style.ts';
import { reclockTexts, type ReclockTexts } from '../services/reclock-texts.ts';
import { zonedNow } from '../services/reclock-clock.ts';

/** The parts of an St actor used to measure an element. */
interface MeasuredActor {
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

/** The text labels under an actor: each element is a box that holds a label, possibly several levels down. */
function labelsOf(actor: Container): (MeasuredActor & { clutter_text: { ellipsize: number } })[] {
  const found: (MeasuredActor & { clutter_text: { ellipsize: number } })[] = [];
  const visit = (node: Container): void => {
    if (node.clutter_text) found.push(node as MeasuredActor & { clutter_text: { ellipsize: number } });
    node.get_children().forEach(visit);
  };
  actor.get_children().forEach(visit);
  return found;
}

/** The boxes of the visible elements: the children of the root that hold a label (not the gap spacers). */
function elementBoxes(actor: Container): Container[] {
  return actor.get_children().filter((child) => labelsOf(child).length > 0);
}

/** Added to the api by g-os; missing from its first versions. */
interface BackdropApi {
  watchBackdrop?(root: object, parts: () => readonly object[], callback: (colors: (string | null)[]) => void): () => void;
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
  /** What each element covers, as #rrggbb, while its colour follows the wallpaper. */
  private readonly behind = signal<Partial<Record<ElementId, string>>>({});
  private lookBehind: (() => void) | null = null;
  private actor: SizedActor | null = null;
  private destroyed = false;

  onInit(): void {
    const { api, config, target } = this.context();
    api.onCleanup(() => { this.destroyed = true; });
    const update = () => {
      const zoned = visibleElements(config, target).includes('secondary') ? zonedNow(String(config.timezone ?? '')) : null;
      this.texts.set(reclockTexts(api.now(), config, api.clockTimeText(), zoned));
      this.fit();
      // A text that changes covers another part of the wallpaper.
      this.lookBehind?.();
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
    if (this.context().target === 'desktop' && this.colorMode() !== 'Choisies') this.followBackdrop(actor);
  }

  private followBackdrop(actor: SizedActor): void {
    const ids = visibleElements(this.context().config, 'desktop');
    this.lookBehind = (this.context().api as BackdropApi).watchBackdrop?.(actor, () => labelsOf(actor), (colors) => {
      const next = Object.fromEntries(ids.flatMap((id, index) => (colors[index] ? [[id, colors[index]]] : [])));
      if (JSON.stringify(next) !== JSON.stringify(this.behind.get())) this.behind.set(next);
    }) ?? null;
  }

  private colorMode(): ColorMode {
    return text(this.context().config, 'adaptive-colors') as ColorMode;
  }

  private fit(): void {
    const actor = this.actor;
    // A widget being removed still gets size notifications: measuring it then makes St warn about a detached actor.
    if (!actor || this.destroyed || !actor.get_stage()) return;
    // Never cut a text with "…". Done on every pass: the elements of the template can appear after the first one.
    for (const label of labelsOf(actor)) label.clutter_text!.ellipsize = Pango.EllipsizeMode.NONE;
    const layout = this.layout();
    if (!layout.fit) {
      this.scale.set(1);
      return;
    }
    // The element boxes only: the layout also has spacers for the gaps, which are counted by the layout itself.
    const boxes = elementBoxes(actor);
    const items = boxes.map((box) => ({
      width: box.get_preferred_width(-1)[1],
      height: box.get_preferred_height(-1)[1],
    }));
    const current = this.scale.get();
    const next = fitScale(
      contentSize(items, layout),
      { width: actor.get_width(), height: actor.get_height() },
      current,
      fixedSize(layout, items.length),
    );
    // Ignore sub-percent changes so resizing does not cause a redraw loop.
    if (next !== null && Math.abs(next - current) > 0.01) this.scale.set(next);
  }

  layout(): LayoutSettings {
    return layoutSettings(this.context().config, this.context().target);
  }

  text(id: ElementId): string {
    return this.texts.get()[id];
  }

  rootStyle(): string {
    return rootStyle(this.layout());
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

  gap(): number {
    return this.layout().gap;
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
    const style = elementStyle(this.context().config, id);
    const behind = this.behind.get()[id];
    return textStyle(behind ? { ...style, color: adaptedColor(this.colorMode(), behind) } : style, this.scale.get());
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
