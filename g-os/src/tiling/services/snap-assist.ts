import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import { ensureActorVisibleInScrollView } from 'resource:///org/gnome/shell/misc/animationUtils.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { effect } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import { ModalLayer } from '../../common/services/modal-layer.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import { SnapAssistView } from '../components/snap-assist-view.ts';
import { AssistState } from '../models/assist-state.ts';
import { cellsFrame, freeCells, type Cells } from '../models/tiles.ts';
import { assistWindows, type AssistWindow } from './assist-windows.ts';
import type { WindowTiles } from './window-tiles.ts';

/** Lets the window take its place, and a shortcut be pressed again, before the offer. */
const DELAY = 300;
/** Around the panel, so that it stands apart from the windows. */
const MARGIN = 12;
/** The padding and the border of the panel. */
const PADDING = 19;

/** Once a window is in a zone, offers the other ones for the space left free, until the screen is full. */
export class SnapAssist {
  private readonly tasks = createGLibTaskScheduler();
  private readonly layer = new ModalLayer((event) => this.key(event));
  private state: AssistState<AssistWindow> | null = null;
  private pick: (item: AssistWindow) => void = () => {};

  constructor(
    private readonly tiles: WindowTiles,
    private readonly gap: () => number,
    private readonly decorate: (actor: St.Widget) => void,
  ) {}

  dispose(): void {
    this.tasks.destroy();
    this.layer.close();
  }

  /** Closes the offer, or the one about to open. */
  cancel(): void {
    this.tasks.cancel('offer');
    this.layer.close();
  }

  offer(monitor: number): void {
    this.tasks.timeout('offer', DELAY, () => this.open(monitor));
  }

  private open(monitor: number): void {
    if (Main.modalCount > 0 || Main.overview.visible) return;
    const placed = this.tiles.visible(monitor);
    const zone = freeCells([...placed.values()]);
    const windows = zone && placed.size > 0 ? assistWindows(new Set(placed.keys())) : [];
    if (!zone || windows.length === 0) return;
    this.show(monitor, zone, windows);
  }

  private show(monitor: number, zone: Cells, windows: readonly AssistWindow[]): void {
    const frame = cellsFrame(zone, Main.layoutManager.getWorkAreaForMonitor(monitor), this.gap());
    const width = frame.width - 2 * MARGIN;
    const state = this.state = new AssistState(windows, width - 2 * PADDING);
    this.pick = ({ window }) => {
      this.layer.close();
      if (window.minimized) window.unminimize();
      this.tiles.place(window, monitor, zone);
      window.activate(global.get_current_time());
      this.offer(monitor);
    };
    const view = mountShellView(SnapAssistView, { state, width, height: frame.height - 2 * MARGIN });
    view.instance.picked.subscribe((item) => this.pick(item));
    const panel = view.view.node as St.BoxLayout;
    panel.set_position(frame.x + MARGIN, frame.y + MARGIN);
    this.layer.open(panel);
    this.decorate(panel);
    const { scroll } = view.refs<{ scroll: St.ScrollView }>();
    view.onDestroy(effect(() => {
      const card = view.instance.selectedCard();
      if (card?.has_allocation()) ensureActorVisibleInScrollView(scroll, card);
    }));
  }

  private key(event: Clutter.Event): boolean {
    const state = this.state!;
    switch (event.get_key_symbol()) {
      case Clutter.KEY_Left: state.move(-1); return true;
      case Clutter.KEY_Right:
      case Clutter.KEY_Tab: state.move(1); return true;
      case Clutter.KEY_Up: state.move(-state.columns); return true;
      case Clutter.KEY_Down: state.move(state.columns); return true;
      case Clutter.KEY_Return:
      case Clutter.KEY_KP_Enter:
      case Clutter.KEY_space: this.pick(state.selected()); return true;
      default: return false;
    }
  }
}
