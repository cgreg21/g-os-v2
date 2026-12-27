import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import St from 'gi://St';
import { MENU, TITLE, shareBar, type BarRoom } from '../models/bar-room.ts';
import { styleAppLabel } from '../models/metrics.ts';
import { applyLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';

const naturalWidth = (actor: any): number => Math.ceil(actor.get_preferred_width(-1)[1]);

/**
 * Keeps the items of a bar beside each other whatever the width of its screen: measures them, and hides, shortens or
 * groups what has no place (`shareBar`). Runs before the frame in which something has changed is drawn.
 */
export class BarRoomKeeper {
  private later = 0;
  private shown: BarRoom | null = null;
  /** What `shown` was decided for; widths aside. */
  private reason = '';

  private readonly watched = new WeakSet<object>();

  constructor(private readonly bar: PanelBar) {}

  start(): void {
    for (const { content } of this.bar.zones?.values() ?? []) {
      content.connect('notify::allocation', () => this.queue());
      content.connect('child-added', (_content: unknown, item: any) => this.watch(item));
      for (const item of content.get_children()) this.watch(item);
    }
    this.queue();
  }

  /** In a full bar, an item that grows only takes from its neighbours: the zone keeps its width. */
  private watch(item: any): void {
    if (this.watched.has(item)) return;
    this.watched.add(item);
    item.connect('notify::allocation', () => this.queue());
  }

  queue(): void {
    this.later ||= global.compositor.get_laters().add(Meta.LaterType.BEFORE_REDRAW, () => {
      this.later = 0;
      this.share();
      return GLib.SOURCE_REMOVE;
    });
  }

  private share(): void {
    const { bar } = this;
    const { collapse, zones, panel } = bar;
    // An item held by the pointer has its placeholder in the bar: the end of the drag comes back here.
    if (!collapse || !zones || bar.dragState || !panel.get_stage()) return;
    const spacing = bar.metrics?.itemSpacing ?? 0;
    const title = this.titleWidths();
    const items = bar.layout
      .map((entry) => entry.slice(entry.indexOf(':') + 1))
      .filter((id) => id !== 'collapse' && bar.items.get(id)?.visible)
      .map((id) => ({ id, width: id === TITLE ? title.whole : id === MENU ? this.menuWidth(spacing) : naturalWidth(bar.items.get(id)) }));
    const { chosen, folded } = collapse;
    const menus = bar.globalMenu?.view.widths() ?? [];
    const editing = bar.deps.layout.editing.get();
    const reason = JSON.stringify([folded, editing, [...chosen], bar.screen.width, menus.length]);
    const room = shareBar({
      room: this.room(), spacing, items, chosen, folded, menus, arrowWidth: naturalWidth(bar.collapseButton),
      moreWidth: bar.globalMenu?.view.moreWidth() ?? 0, keepArrow: editing,
    }, reason === this.reason ? this.shown : null);
    this.reason = reason;
    if (JSON.stringify(room) === JSON.stringify(this.shown)) return;
    this.shown = room;
    // While the layout is edited, each item is where the layout says.
    const folding = editing ? [] : room.folding;
    const moved = folding.join() !== bar.folding.join();
    bar.folding = folding;
    bar.titleRoom = room.title === null ? null : room.title - title.around;
    styleAppLabel(bar);
    bar.globalMenu?.view.keep(room.menus);
    bar.collapseButton.visible = room.arrow;
    collapse.crowd(room.crowded);
    if (moved) applyLayout(bar);
  }

  /** Width the bar gives to its items. */
  private room(): number {
    const { panel, zones } = this.bar;
    const theme = panel.get_theme_node();
    let room = panel.width - theme.get_horizontal_padding() - theme.get_border_width(St.Side.LEFT) - theme.get_border_width(St.Side.RIGHT);
    for (const { zone, content } of zones!.values()) room -= Math.max(0, naturalWidth(zone) - naturalWidth(content));
    return Math.floor(room);
  }

  /** Width of the title when nothing shortens it, and of what is around its text. */
  private titleWidths(): { whole: number; around: number } {
    const { appLabel, appButton, titleCap } = this.bar;
    const around = naturalWidth(appButton.container) - naturalWidth(appLabel);
    return { around, whole: around + Math.min(titleCap, naturalWidth(appLabel.clutter_text)) };
  }

  private menuWidth(spacing: number): number {
    return (this.bar.globalMenu?.view.widths() ?? []).reduce((sum: number, width: number) => sum + width + spacing, -spacing);
  }

  destroy(): void {
    if (this.later) global.compositor.get_laters().remove(this.later);
    this.later = 0;
  }
}
