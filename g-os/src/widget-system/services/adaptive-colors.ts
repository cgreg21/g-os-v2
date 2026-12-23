import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import Pango from 'gi://Pango';
import St from 'gi://St';
import { accentColor, onAccentColor } from '../../common/services/accent-color.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { Rgb } from '../../wallpaper/models/backdrop.ts';
import { adaptedColor, isDarkText, type ColorMode } from '../models/adaptive-color.ts';
import type { WidgetApiExtensionMap } from '../models/api-extensions.ts';
import { cardColor, seenThrough } from '../models/card-color.ts';
import type { ViewScope } from '../models/view-scope.ts';

/** Between two readings while things move or change size, which comes in many steps. */
const SETTLE = 250;
/** From this opacity, what is written on a background was made for it, like the day of today. */
const OWN_BACKGROUND = 128;
const DARK_TEXT = 'g-os-widget-dark-text';

interface Part {
  readonly actor: Clutter.Actor;
  /** The average colour of what it covers, once known. */
  behind: Rgb | null;
  readonly paint: () => void;
}

/** Gives the texts, icons and drawings of a widget colours that can be read on the wallpaper under it. */
export function adaptColors(root: St.Widget, mode: ColorMode, config: Readonly<Record<string, unknown>>, scope: ViewScope,
  backdrop: WidgetApiExtensionMap['backdrop']): void {
  const parts = new Map<Clutter.Actor, Part>();
  const tasks = createGLibTaskScheduler();
  /** The average colour under the whole widget; none while it is not known. */
  let around: Rgb | null = null;
  let turn = 0;
  /** Where everything was at the last reading. */
  let places = '';

  const onOwnBackground = (actor: Clutter.Actor): boolean => {
    for (let one: Clutter.Actor | null = actor; one && one !== root; one = one.get_parent())
      if (one instanceof St.Widget && one.get_theme_node().get_background_color().alpha >= OWN_BACKGROUND) return true;
    return false;
  };

  const adapted = (part: Part, own: Cogl.Color): Rgb | null => (around && !onOwnBackground(part.actor)
    ? adaptedColor(mode, [own.red, own.green, own.blue], part.behind ?? around, around) : null);

  /** A text takes its colour from the theme each time its style, or the one of its button, changes: it is replaced just after. */
  const addText = (actor: Clutter.Actor, text: Clutter.Text, styled: St.Widget): Part => {
    const part: Part = { actor, behind: null, paint: () => {
      if (!styled.get_stage()) return;
      const own = styled.get_theme_node().get_foreground_color();
      const [red, green, blue] = adapted(part, own) ?? [own.red, own.green, own.blue];
      text.set_color(new Cogl.Color({ red, green, blue, alpha: own.alpha }));
      // The Shell also writes the colour in the attributes of the text, which win.
      const attributes = text.get_attributes()?.copy() ?? new Pango.AttrList();
      attributes.change(Pango.attr_foreground_new(red * 257, green * 257, blue * 257));
      text.set_attributes(attributes);
    } };
    const change = styled.connect_after('style-changed', part.paint);
    // Both move the letters inside a text that keeps its place.
    text.connect('text-changed', later);
    text.connect('notify::line-alignment', later);
    if (actor !== styled) actor.connect('destroy', () => styled.disconnect(change));
    return part;
  };

  /** An icon or a drawing reads its colour in its style: it is added after the style the widget gives it. */
  const addStyled = (actor: St.Widget): Part => {
    let [own, given] = [actor.style ?? '', ''];
    let color: Cogl.Color | null = null;
    const part: Part = { actor, behind: null, paint: () => {
      if (!actor.get_stage()) return;
      color ??= actor.get_theme_node().get_foreground_color();
      const next = adapted(part, color);
      given = next ? `${own}${own && !own.trim().endsWith(';') ? ';' : ''} color: rgba(${next.join(', ')}, ${color.alpha / 255});` : own;
      if ((actor.style ?? '') !== given) actor.set_style(given || null);
    } };
    actor.connect('notify::style', () => {
      if ((actor.style ?? '') === given) return;
      own = actor.style ?? '';
      color = null;
      part.paint();
    });
    return part;
  };

  const add = (actor: Clutter.Actor): void => {
    // Also the containers: what they hold moves with them.
    actor.connect('notify::allocation', later);
    const parent = actor.get_parent();
    const part = actor instanceof St.Label || actor instanceof St.Entry ? addText(actor, actor.clutter_text, actor)
      // The label of a button is a bare text.
      : actor instanceof Clutter.Text && parent instanceof St.Button ? addText(actor, actor, parent)
      : actor instanceof St.Icon || actor instanceof St.DrawingArea ? addStyled(actor) : null;
    if (part) {
      parts.set(actor, part);
      actor.connect('destroy', () => parts.delete(actor));
      actor.connect('notify::mapped', () => { if (actor.mapped) part.paint(); });
      part.paint();
    }
    if (part && !(actor instanceof St.Entry)) return;
    actor.connect('child-added', (_actor: unknown, child: Clutter.Actor) => {
      add(child);
      later();
    });
    actor.get_children().forEach(add);
  };

  /** Where something is on the stage; for a text, its letters: a wide field can be over more than what is written. */
  const area = (actor: Clutter.Actor) => {
    const text = actor instanceof St.Label || actor instanceof St.Entry ? actor.clutter_text : actor instanceof Clutter.Text ? actor : null;
    // Ends a layout that waits: until then, an actor gives the size it would like instead of its own.
    (text ?? actor).get_allocation_box();
    const [x, y] = (text ?? actor).get_transformed_position() as [number, number];
    const [width, height] = (text ?? actor).get_transformed_size() as [number, number];
    const written = Math.min(width, text?.get_layout().get_pixel_size()[0] || width);
    // Not read in the layout: it does not know its alignment before it is drawn.
    const before = text?.line_alignment === Pango.Alignment.RIGHT ? 1 : text?.line_alignment === Pango.Alignment.CENTER ? 0.5 : 0;
    return { x: x + (width - written) * before, y, width: written, height };
  };

  const read = (moved = false): void => {
    if (!root.mapped) return;
    const shown = [...parts.values()].filter(({ actor }) => actor.mapped && actor.width > 0 && actor.height > 0);
    const areas = [root, ...shown.map(({ actor }) => actor)].map(area);
    // Before its first layout, an actor has no place.
    if (areas.some(({ x, y, width, height }) => !(width > 0 && height > 0) || Number.isNaN(x + y))) return;
    const next = areas.map(({ x, y, width, height }) => [x, y, width, height].map(Math.round).join()).join(' ');
    if (moved && next === places && shown.every(({ behind }) => behind)) return;
    places = next;
    const mine = ++turn;
    void backdrop.colorsUnder(areas).then(scope.guard((colors: (Rgb | null)[]) => {
      if (mine !== turn) return;
      const { red, green, blue } = accentColor();
      const card = cardColor(config, [red, green, blue]);
      const [under, ...behind] = colors.map((color) => color && seenThrough(card, color));
      around = under ?? null;
      shown.forEach((part, index) => { part.behind = behind[index] ?? null; });
      for (const part of parts.values()) part.paint();
      if (around && isDarkText(around)) root.add_style_class_name(DARK_TEXT);
      else root.remove_style_class_name(DARK_TEXT);
    }));
  };
  /** Once per delay, not at the end of the changes: a running stopwatch never stops changing. */
  const later = (): void => {
    if (!scope.disposed) tasks.timeoutOnce('read', SETTLE, () => read(true));
  };

  add(root);
  root.connect('notify::mapped', () => { if (!scope.disposed) tasks.idle('shown', () => read()); });
  scope.add(() => {
    turn++;
    tasks.destroy();
  });
  scope.add(backdrop.watch(() => read()));
  scope.add(onAccentColor(() => read()));
}
