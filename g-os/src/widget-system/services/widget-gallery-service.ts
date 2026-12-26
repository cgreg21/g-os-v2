import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { effect } from 'gnome-extension-framework/runtime';
import { mountShellView, appear, disappear, fadeIn } from 'gnome-extension-framework/ui';
import { settleChildStyles } from '../../common/services/child-styles.ts';
import type { CatalogEntry } from '../models/catalog.ts';
import { nextWidgetGridCell } from '../models/free-cell.ts';
import { widgetMinimumSize, type WidgetInstance } from '../models/instances.ts';
import type { Screen } from '../../core/services/screens-service.ts';
import { newDockSize } from '../models/contract.ts';
import { GalleryState } from '../models/gallery-state.ts';
import type { WidgetTarget } from '../models/targets.ts';
import { GALLERY_HEIGHT, GALLERY_WIDTH, WidgetGalleryView } from '../components/widget-gallery.ts';

/** What the gallery reads and writes: the catalog, the screens, the instances and the grid size. */
export interface GalleryHost {
  entries(): readonly CatalogEntry[];
  screens(): readonly Screen[];
  instances(): readonly WidgetInstance[];
  add(instance: WidgetInstance): boolean;
  grid(): number;
  /** Gives the gallery its background effects (the blur of g-os) once it is in the stage. */
  decorate?(actor: St.BoxLayout): void;
}

/**
 * Opens the gallery of the widgets (widget-gallery.gtpl) from the desktop background menu, the top bar or the Dock
 * menu, and adds the widgets picked there. The gallery stays open so several can be added.
 */
export class WidgetGallery {
  private actor: St.BoxLayout | null = null;

  constructor(private readonly host: GalleryHost) {}

  /** Opens the gallery on a target. The Desktop and the top bar need a screen: the given one, else the primary one. */
  show(target: WidgetTarget, onScreen?: Screen): void {
    this.close();
    const screens = this.host.screens();
    const screen = onScreen ?? screens.find((value) => value.primary) ?? screens[0];
    const state = new GalleryState(() => this.host.entries(), target);
    const view = mountShellView(WidgetGalleryView, { state });
    view.instance.closed.subscribe(() => this.close());
    view.instance.added.subscribe((entry) => this.add(entry, state.target.get(), screen));
    const actor = view.view.node as St.BoxLayout;
    // Escape closes the gallery, as on macOS. Key events reach the actor from its focused child.
    actor.connect('key-press-event', (_actor: unknown, event: Clutter.Event) => {
      if (event.get_key_symbol() !== Clutter.KEY_Escape) return Clutter.EVENT_PROPAGATE;
      this.close();
      return Clutter.EVENT_STOP;
    });
    this.actor = actor;
    settleChildStyles(actor);

    const area = (target === 'dock' ? null : screen?.workArea) ?? Main.layoutManager.primaryMonitor
      ?? { x: 0, y: 0, width: GALLERY_WIDTH, height: GALLERY_HEIGHT };
    actor.set_position(Math.round(area.x + (area.width - GALLERY_WIDTH) / 2), Math.round(area.y + (area.height - GALLERY_HEIGHT) / 2));
    // GNOME Shell 51 accepts no `affectsInputRegion` here: passing it throws, and the gallery would stay empty.
    Main.layoutManager.addChrome(actor);
    this.host.decorate?.(actor);
    appear(actor);
    const { grid } = view.refs<{ grid: St.BoxLayout }>();
    view.onDestroy(effect(() => {
      state.rows();
      fadeIn(grid);
    }));
  }

  /** The gallery as it opens from the desktop, for `rehearsePanel`. */
  panel(): St.Widget {
    const state = new GalleryState(() => this.host.entries(), 'desktop');
    return mountShellView(WidgetGalleryView, { state }).view.node as St.BoxLayout;
  }

  /** Closes the gallery: it fades out, then leaves the stage. A new gallery may open during the fade. */
  close(): void {
    const actor = this.actor;
    if (!actor) return;
    this.actor = null;
    disappear(actor, () => {
      Main.layoutManager.removeChrome(actor);
      actor.destroy();
    });
  }

  /** The Dock and the top bar place the new widget themselves; on the Desktop it takes the next free cell. */
  private add({ manifest }: CatalogEntry, target: WidgetTarget, screen: Screen | undefined): void {
    if (target !== 'dock' && !screen) return;
    const grid = this.host.grid();
    let instance = widgetMinimumSize({
      id: GLib.uuid_string_random(), widget: manifest.id, target, monitor: target === 'dock' ? '*' : screen!.id,
      column: target === 'topbar' ? 0 : 1, row: target === 'topbar' ? 0 : 2,
      columns: manifest.size?.columns ?? 7, rows: manifest.size?.rows ?? 4,
      locked: false, foreground: false, enabled: true, dockSize: newDockSize(manifest), config: {},
    }, manifest.minimum, grid);
    if (target === 'desktop') {
      const cell = nextWidgetGridCell(this.host.instances(), screen!.id, instance.columns, instance.rows, grid,
        screen!.workArea.width, screen!.workArea.height);
      if (!cell) {
        Main.notify('Ajout impossible', 'Pas de zone libre sur cet écran.');
        return;
      }
      instance = { ...instance, ...cell };
    }
    if (!this.host.add(instance)) Main.notify('Ajout impossible', 'Les réglages des widgets ne sont pas modifiables.');
  }
}
