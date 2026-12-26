import Clutter from 'gi://Clutter';
import { animationsEnabled } from 'gnome-extension-framework/ui';
import { slideFrom } from '../../common/services/slide-from.ts';
import type { PanelBar } from './panel-bar.ts';

const DURATION = 220;
/** A figure that gets one more digit moves its neighbours by less: that is not worth an animation. */
const SMALLEST_MOVE = 10;

/**
 * The items of the bar glide when one of them comes, goes or changes its width. They are at their new place at once;
 * what is seen starts from the former one.
 */
export class PanelGlide {
  /** Where each place of the bar is, from the left of the bar; a hidden one has none. */
  private readonly rests = new Map<Clutter.Actor, number>();
  private readonly watched = new WeakSet<Clutter.Actor>();
  /** Items that the user has just put where they are. */
  private readonly dropped = new WeakSet<Clutter.Actor>();
  private started = false;

  constructor(private readonly bar: PanelBar) {}

  /** To call once the bar is built: what is there already does not move. */
  start(): void {
    for (const { zone, content } of this.bar.zones?.values() ?? []) {
      const follow = () => { for (const item of content.get_children()) this.follow(item); };
      zone.connect('notify::allocation', follow);
      content.connect('notify::allocation', follow);
      content.connect('child-added', (_content: unknown, item: Clutter.Actor) => this.watch(item));
      for (const item of content.get_children()) this.watch(item);
    }
  }

  /** The next change of place of `item` is not shown: the user has made it by hand. */
  drop(item: Clutter.Actor): void {
    this.rests.delete(item);
    this.dropped.add(item);
  }

  private watch(item: Clutter.Actor): void {
    if (this.watched.has(item)) return;
    this.watched.add(item);
    item.connect('notify::allocation', () => this.follow(item));
    item.connect('notify::visible', () => {
      if (!item.visible) this.rests.delete(item);
    });
    item.connect('destroy', () => this.rests.delete(item));
  }

  /** Called while the bar is laid out: the zones have their place before the items they hold. */
  private follow(item: Clutter.Actor): void {
    if (!item.visible || !item.has_allocation()) return;
    let place = 0;
    for (let actor: Clutter.Actor | null = item; actor && actor !== this.bar.panel; actor = actor.get_parent()) {
      if (!actor.has_allocation()) return;
      place += actor.get_allocation_box().x1;
    }
    const before = this.rests.get(item);
    this.rests.set(item, place);
    if (before === place) return;
    // An item dragged by the user, or a bar that is not seen yet, moves at once.
    const still = this.bar.dragState || !animationsEnabled() || !this.bar.panel.mapped;
    if (before === undefined) {
      if (this.started && !still && !this.dropped.has(item)) this.appear(item);
      this.dropped.delete(item);
      this.started ||= this.bar.panel.mapped;
      return;
    }
    const small = Math.abs(item.translation_x + before - place) < SMALLEST_MOVE;
    slideFrom(item, still || small ? -item.translation_x : before - place, 0);
  }

  private appear(item: Clutter.Actor): void {
    item.opacity = 0;
    (item as any).ease({ opacity: 255, duration: DURATION, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
  }
}
