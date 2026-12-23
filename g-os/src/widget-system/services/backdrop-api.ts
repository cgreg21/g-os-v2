import type Clutter from 'gi://Clutter';
import { accentColor, onAccentColor } from '../../common/services/accent-color.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { WidgetApiExtensions } from '../models/api-extensions.ts';
import { cardColor, seenThrough } from '../models/card-color.ts';
import type { ViewScope } from '../models/view-scope.ts';

/** After a move or a change of size, which come in many steps. */
const SETTLE = 250;

/** `api.watchBackdrop`: the colour behind the texts of a widget, that is the wallpaper seen through its card. */
export function createBackdropApi(scope: ViewScope, extensions: WidgetApiExtensions, config: Readonly<Record<string, unknown>>) {
  return {
    /**
     * Calls `callback` with the colour (#rrggbb) behind each actor of `parts`, or null when it is not known: when the
     * widget is shown or moved, and when the wallpaper changes. Returns a function to call when a part has changed.
     */
    watchBackdrop: (root: Clutter.Actor, parts: () => readonly Clutter.Actor[], callback: (colors: (string | null)[]) => void): (() => void) => {
      if (scope.disposed || !extensions.has('backdrop')) return () => undefined;
      const backdrop = extensions.get('backdrop');
      const tasks = createGLibTaskScheduler();
      const show = scope.guard(callback);
      let turn = 0;
      const read = scope.guard(() => {
        if (!root.mapped) return;
        const areas = parts().map((part) => {
          const [x, y] = part.get_transformed_position();
          const [width, height] = part.get_transformed_size();
          return { x: x ?? NaN, y: y ?? NaN, width: width ?? NaN, height: height ?? NaN };
        });
        // Before its first layout, an actor has no place.
        if (areas.length === 0 || areas.some((area) => !(area.width > 0 && area.height > 0) || Number.isNaN(area.x + area.y))) return;
        const mine = ++turn;
        void backdrop.colorsUnder(areas).then((colors) => {
          if (mine !== turn) return;
          const { red, green, blue } = accentColor();
          const card = cardColor(config, [red, green, blue]);
          show(colors.map((color) => color && seenThrough(card, color)));
        });
      }) as () => void;
      const later = () => { if (!scope.disposed) tasks.timeout('read', SETTLE, read); };
      const ids = [root.connect('notify::allocation', later), root.connect('notify::mapped', () => tasks.idle('shown', read))];
      let alive = true;
      const destroyed = root.connect('destroy', () => { alive = false; });
      scope.add(() => {
        turn++;
        tasks.destroy();
        if (alive) for (const id of [...ids, destroyed]) root.disconnect(id);
      });
      scope.add(backdrop.watch(read));
      scope.add(onAccentColor(read));
      later();
      return later;
    },
  };
}
