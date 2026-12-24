import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import { WORKSPACE_NAMES, readWorkspaces } from '../../common/models/workspace-names.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { changesWidth } from '../models/fit-zone.ts';
import { nextPlace, type Direction } from '../models/tiles.ts';
import { autoText, layoutsFor, readLayouts, SAVED_LAYOUTS, startupLayouts, type WindowLayout } from '../models/window-layouts.ts';
import { takeOverEdgeTiling } from './edge-tiling.ts';
import { LayoutOpener } from './layout-opener.ts';
import { LayoutScreens } from './layout-screens.ts';
import { LayoutsPopup } from './layouts-popup.ts';
import { SnapAssist } from './snap-assist.ts';
import { TilingDrag } from './tiling-drag.ts';
import { TilingResize } from './tiling-resize.ts';
import { canTile, WindowTiles } from './window-tiles.ts';

const ENABLED = 'tiling-enabled';
const ASSIST = 'tiling-assist';
const GAP = 'tiling-gap';
const LAYOUTS = 'tiling-layouts';
const DIRECTIONS: readonly Direction[] = ['left', 'right', 'up', 'down'];
// The shortcuts work over the offer too: the last window can still be moved.
const MODES = Shell.ActionMode.NORMAL | Shell.ActionMode.POPUP;

/** Puts windows in zones of the screen, dragged to its edges or sent by a shortcut, and helps to fill the rest. */
export class TilingService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();
  private layouts: LayoutsPopup | null = null;
  private opener: LayoutOpener | null = null;
  private assist: SnapAssist | null = null;
  /** The windows in zones; null while the option is off. */
  tiles: WindowTiles | null = null;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch([ENABLED], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.active.dispose();
  }

  get enabled(): boolean {
    return this.settings.bool(ENABLED);
  }

  /** Shows the saved layouts of windows, or hides them. */
  toggleLayouts(): void {
    this.layouts?.toggle();
  }

  /** Opens the windows of a saved layout, and puts them in their places. */
  openLayout(layout: WindowLayout): void {
    this.assist?.cancel();
    this.opener?.open([layout]);
  }

  /** Whether a layout being opened waits for a window of an application. */
  awaits(app: string): boolean {
    return (this.opener?.awaited(app).length ?? 0) > 0;
  }

  private sync(): void {
    this.active.dispose();
    const active = this.active = new ResourceScope();
    if (!this.enabled) return;
    const gap = () => this.settings.int(GAP);
    const tiles = this.tiles = new WindowTiles(gap);
    const stopping = () => Main.sessionMode.currentMode !== 'unlock-dialog';
    active.add(() => {
      tiles.dispose(stopping());
      this.tiles = null;
    });
    this.settings.watch([GAP], () => tiles.layoutAll(), active);
    const assist = this.assist = new SnapAssist(tiles, gap, (panel) => syncGalleryBlur(panel, this.settings));
    active.add(() => {
      assist.dispose();
      this.assist = null;
    });
    const offer = (monitor: number) => {
      if (this.settings.bool(ASSIST)) assist.offer(monitor);
    };
    active.add(takeOverEdgeTiling(this.settings));
    const drag = new TilingDrag(tiles, gap, offer);
    active.add(() => drag.dispose());
    const resize = new TilingResize(tiles, gap);
    active.add(() => resize.dispose());
    const opener = this.opener = new LayoutOpener(tiles);
    active.add(() => {
      opener.dispose();
      this.opener = null;
    });
    const layouts = this.layouts = new LayoutsPopup(this.settings, (layout) => this.openLayout(layout), (panel) => syncGalleryBlur(panel, this.settings));
    active.add(() => {
      layouts.close();
      this.layouts = null;
    });
    const screens = new LayoutScreens((connected, starting) => {
      const wanted = (starting ? startupLayouts : layoutsFor)(readLayouts(this.settings.string(SAVED_LAYOUTS)), connected);
      if (wanted.length === 0) return;
      // GNOME starts on the overview.
      if (starting) Main.overview.hide();
      layouts.close();
      assist.cancel();
      opener.open(wanted);
      if (!starting) Main.notify(`Disposition « ${wanted.map(({ name }) => name).join(' » et « ')} »`, autoText(wanted[0]!, readWorkspaces(this.settings.string(WORKSPACE_NAMES))));
    });
    active.add(() => screens.dispose(stopping()));
    Main.wm.addKeybinding(LAYOUTS, this.settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, MODES, () => layouts.toggle());
    active.add(() => Main.wm.removeKeybinding(LAYOUTS));
    for (const direction of DIRECTIONS) {
      Main.wm.addKeybinding(`tiling-${direction}`, this.settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, MODES, () => {
        const window = global.display.focus_window;
        if (!canTile(window)) return;
        assist.cancel();
        const current = tiles.placeOf(window);
        const monitor = window.get_monitor();
        const next = nextPlace(current, direction);
        const place = changesWidth(current, direction) ? next : tiles.fit(window, monitor, next);
        tiles.place(window, monitor, place);
        if (typeof place !== 'string') offer(monitor);
      });
      active.add(() => Main.wm.removeKeybinding(`tiling-${direction}`));
    }
  }
}
