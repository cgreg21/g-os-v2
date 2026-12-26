import Clutter from 'gi://Clutter';
import St from 'gi://St';
import { frostText } from '../../blur/services/text-blur.ts';
import { tintOf, type TextGlass } from '../models/text-glass.ts';

/** From this opacity, a text has a background of its own, like the day of today: it stays as it is, to be read. */
const OWN_BACKGROUND = 128;
/** The height of a line, for letters of one pixel. */
const LINE = 1.2;

/** The size of the letters of a text, in the units of the stage. */
function letterSize(text: Clutter.Text): number {
  const layout = text.get_layout();
  return layout.get_pixel_size()[1] / Math.max(1, layout.get_line_count()) / text.get_resource_scale() / LINE;
}

/**
 * Cuts the large texts of a widget in frosted glass, those that come later too. A field to write in stays as it is. Everything leaves
 * with the actors.
 */
export function frostTexts(root: St.Widget, { radius, tint }: TextGlass): void {
  const onOwnBackground = (actor: Clutter.Actor): boolean => {
    for (let one: Clutter.Actor | null = actor; one && one !== root; one = one.get_parent())
      if (one instanceof St.Widget && one.get_theme_node().get_background_color().alpha >= OWN_BACKGROUND) return true;
    return false;
  };
  const add = (actor: Clutter.Actor): void => {
    if (actor instanceof St.Entry) return;
    // The label of a button is a bare text.
    if (actor instanceof St.Label || actor instanceof Clutter.Text) {
      const text = actor instanceof St.Label ? actor.clutter_text : actor;
      frostText(actor, radius, () => {
        const part = tintOf(letterSize(text), tint);
        return part < 1 && onOwnBackground(actor) ? 1 : part;
      });
      return;
    }
    actor.connect('child-added', (_actor: unknown, child: Clutter.Actor) => add(child));
    actor.get_children().forEach(add);
  };
  add(root);
}
