import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { createScrollBox } from 'gnome-extension-framework/ui';
import type { CatalogEntry } from '../models/catalog.ts';
import { nextWidgetGridCell, widgetMinimumSize, type WidgetInstance } from '../models/instances.ts';
import type { Screen } from '../../core/services/screens-service.ts';
import { categoryOf, presentCategories } from '../models/categories.ts';
import { previewPath, TOPBAR_PREVIEW } from '../models/previews.ts';
import type { WidgetTarget } from '../models/targets.ts';
import { appear, disappear, fadeIn, pulse } from '../../common/services/motion.ts';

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

export type GalleryTarget = WidgetTarget;

const WIDTH = 760;
const HEIGHT = 520;
const SIDEBAR_WIDTH = 150;
const COLUMNS = 3;
const TILE_WIDTH = 176;
const PREVIEW_HEIGHT = 112;
const ALL = 'Tous';
/** The Dock shows the large format of a widget, the square one is a dock size choice. */
const DOCK_PREVIEW = 'dock/large';

const TITLES: Record<GalleryTarget, string> = {
  desktop: 'Ajouter un widget',
  topbar: 'Ajouter un widget à la barre',
  dock: 'Ajouter un widget au Dock',
};

const CHIP_CLASS = (selected: boolean) => (selected ? 'g-os-gallery-chip g-os-gallery-chip-selected' : 'g-os-gallery-chip');
const CATEGORY_CLASS = (selected: boolean) => (selected ? 'g-os-gallery-category g-os-gallery-category-selected' : 'g-os-gallery-category');

/**
 * Gallery of the widgets, opened from the desktop background menu or from the Dock menu. A switch picks the
 * target: the Desktop (on a screen), the top bar or the Dock. A widget is listed for every target it declares;
 * a tile whose capture is missing shows an icon instead. A column on the left filters by category. A click on
 * a tile adds the widget; the gallery stays open so several can be added.
 */
export class WidgetGallery {
  private actor: St.BoxLayout | null = null;
  private grid: St.Widget | null = null;
  private sidebar: St.BoxLayout | null = null;
  private targetChips: St.BoxLayout | null = null;
  private title: St.Label | null = null;
  private target: GalleryTarget = 'desktop';
  private screen: Screen | null = null;
  private query = '';
  private category = ALL;
  /** The widgets shown by the grid: when they do not change, the grid is left as it is (no reload, no flicker). */
  private shown = '';
  private search: St.Entry | null = null;

  constructor(private readonly host: GalleryHost) {}

  get isOpen(): boolean {
    return this.actor !== null;
  }

  /** Opens the gallery on a target. The Desktop and the top bar need a screen: the given one, else the primary one. */
  show(target: GalleryTarget, screen?: Screen): void {
    this.close();
    this.target = target;
    this.screen = target === 'dock' ? null : this.resolveScreen(screen);
    this.query = '';
    this.category = ALL;
    this.shown = '';

    const actor = new St.BoxLayout({
      orientation: Clutter.Orientation.VERTICAL,
      reactive: true,
      width: WIDTH,
      height: HEIGHT,
      style_class: 'g-os-gallery',
    });
    // Escape closes the gallery, as on macOS. Key events reach the actor from its focused child.
    actor.connect('key-press-event', (_actor: unknown, event: Clutter.Event) => {
      if (event.get_key_symbol() !== Clutter.KEY_Escape) return Clutter.EVENT_PROPAGATE;
      this.close();
      return Clutter.EVENT_STOP;
    });

    const header = new St.BoxLayout({ style_class: 'g-os-gallery-header' });
    this.title = new St.Label({ style_class: 'g-os-gallery-title', y_align: Clutter.ActorAlign.CENTER, x_expand: true });
    header.add_child(this.title);
    this.targetChips = new St.BoxLayout({ style_class: 'g-os-gallery-chips' });
    header.add_child(this.targetChips);
    const done = new St.Button({ label: 'Terminé', reactive: true, can_focus: true, track_hover: true, style_class: 'g-os-gallery-done' });
    done.connect('clicked', () => this.close());
    header.add_child(done);
    actor.add_child(header);

    const search = new St.Entry({ hint_text: 'Rechercher des widgets', can_focus: true, style_class: 'g-os-gallery-search' });
    search.clutter_text.connect('text-changed', () => {
      this.query = search.get_text().trim().toLowerCase();
      this.render();
    });
    this.search = search;
    actor.add_child(search);

    const body = new St.BoxLayout({ x_expand: true, y_expand: true, style_class: 'g-os-gallery-body' });
    this.sidebar = new St.BoxLayout({ orientation: Clutter.Orientation.VERTICAL, style_class: 'g-os-gallery-sidebar', width: SIDEBAR_WIDTH, y_expand: true });
    body.add_child(this.sidebar);

    this.grid = new St.Widget({ layout_manager: new Clutter.GridLayout({ column_spacing: 12, row_spacing: 12 }), x_expand: true });
    // A St.ScrollView takes a scrollable child only: the shared scroll box wraps the grid in a viewport.
    const scroll = createScrollBox(this.grid, { hPolicy: 2, vPolicy: 1, overlay: true });
    scroll.x_expand = true;
    scroll.y_expand = true;
    body.add_child(scroll);
    actor.add_child(body);

    this.actor = actor;
    const monitor = Main.layoutManager.primaryMonitor;
    const area = this.screen?.workArea ?? (monitor ? { x: monitor.x, y: monitor.y, width: monitor.width, height: monitor.height } : { x: 0, y: 0, width: WIDTH, height: HEIGHT });
    actor.set_position(Math.round(area.x + (area.width - WIDTH) / 2), Math.round(area.y + (area.height - HEIGHT) / 2));
    // GNOME Shell 51 accepts no `affectsInputRegion` here: passing it throws, and the gallery would stay empty.
    Main.layoutManager.addChrome(actor);
    this.host.decorate?.(actor);
    appear(actor);
    this.render();
    // The search field has the keyboard, so Escape reaches the gallery at once.
    this.search?.grab_key_focus();
  }

  /** Closes the gallery: it fades out, then leaves the stage. A new gallery may open during the fade. */
  close(): void {
    const actor = this.actor;
    if (!actor) return;
    this.actor = null;
    this.grid = null;
    this.sidebar = null;
    this.targetChips = null;
    this.title = null;
    this.screen = null;
    this.shown = '';
    this.search = null;
    disappear(actor, () => {
      Main.layoutManager.removeChrome(actor);
      actor.destroy();
    });
  }

  private resolveScreen(screen?: Screen): Screen {
    const screens = this.host.screens();
    return screen ?? screens.find((value) => value.primary) ?? screens[0];
  }

  /** Whether the widget is listed on the current target: it declares that target. */
  private supports(entry: CatalogEntry): boolean {
    return entry.manifest.targets.includes(this.target);
  }

  /** The capture shown in a tile: the dock format on the Dock, the default desktop size on the Desktop. */
  private tilePreview(entry: CatalogEntry): string | undefined {
    const manifest = entry.manifest;
    if (this.target === 'dock') return previewPath(manifest, DOCK_PREVIEW);
    if (this.target === 'topbar') return previewPath(manifest, TOPBAR_PREVIEW);
    const size = manifest.size ?? { columns: 7, rows: 4 };
    return previewPath(manifest, `desktop/${size.columns}x${size.rows}`);
  }

  /** The widgets of the target that match the category and the search, sorted by name. */
  private matching(): CatalogEntry[] {
    return this.host.entries()
      .filter((entry) => this.supports(entry))
      .filter((entry) => this.category === ALL || categoryOf(entry.manifest.category) === this.category)
      .filter((entry) => {
        if (!this.query) return true;
        return `${entry.manifest.name} ${entry.manifest.description ?? ''}`.toLowerCase().includes(this.query);
      })
      .sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));
  }

  /** The target switch: Bureau or Dock. */
  private renderTargets(): void {
    const chips = this.targetChips;
    if (!chips) return;
    chips.remove_all_children();
    for (const [key, label] of [['desktop', 'Bureau'], ['topbar', 'Barre'], ['dock', 'Dock']] as const) {
      const chip = new St.Button({ label, reactive: true, can_focus: true, track_hover: true, style_class: CHIP_CLASS(key === this.target) });
      chip.connect('clicked', () => {
        if (key === this.target) return;
        this.target = key;
        this.screen = key === 'dock' ? null : this.resolveScreen(this.screen ?? undefined);
        this.category = ALL;
        this.render();
      });
      chips.add_child(chip);
    }
  }

  /** The category column: all the widgets, then one entry per category that has widgets on this target. */
  private renderCategories(): void {
    const sidebar = this.sidebar;
    if (!sidebar) return;
    sidebar.remove_all_children();
    const available = this.host.entries().filter((entry) => this.supports(entry));
    const categories = presentCategories(available.map((entry) => categoryOf(entry.manifest.category)));
    for (const name of [ALL, ...categories]) {
      const item = new St.Button({ label: name, reactive: true, can_focus: true, track_hover: true, x_expand: true, style_class: CATEGORY_CLASS(name === this.category) });
      item.connect('clicked', () => {
        this.category = name;
        this.render();
      });
      sidebar.add_child(item);
    }
  }

  private render(): void {
    if (!this.grid || !this.title) return;
    this.title.text = TITLES[this.target];
    this.renderTargets();
    this.renderCategories();
    const entries = this.matching();
    // Typing in the search or changing a category rebuilds the grid only when the widgets it shows change.
    const key = `${this.target}|${entries.map((entry) => entry.manifest.id).join(',')}`;
    if (key === this.shown) return;
    this.shown = key;
    const grid = this.grid;
    grid.remove_all_children();
    const layout = grid.layout_manager as Clutter.GridLayout;
    if (entries.length === 0) {
      // An empty state says what happened and what to do next (HIG placeholder): a heading, then a hint.
      const hint = this.query ? 'Essayez un autre terme de recherche.' : 'Choisissez une autre catégorie ou un autre emplacement.';
      const empty = new St.BoxLayout({ orientation: Clutter.Orientation.VERTICAL, style_class: 'g-os-gallery-empty' });
      empty.add_child(new St.Label({ text: 'Aucun widget disponible ici', style_class: 'g-os-gallery-empty-title' }));
      empty.add_child(new St.Label({ text: hint, style_class: 'g-os-gallery-empty-hint' }));
      layout.attach(empty, 0, 0, COLUMNS, 1);
    } else {
      entries.forEach((entry, index) => {
        layout.attach(this.tile(entry), index % COLUMNS, Math.floor(index / COLUMNS), 1, 1);
      });
    }
    fadeIn(grid);
  }

  private tile(entry: CatalogEntry): St.Button {
    const box = new St.BoxLayout({
      orientation: Clutter.Orientation.VERTICAL,
      style_class: 'g-os-gallery-tile',
      width: TILE_WIDTH,
    });

    const preview = new St.Bin({ style_class: 'g-os-gallery-preview', x_align: Clutter.ActorAlign.CENTER });
    const path = this.tilePreview(entry);
    const image = path ? this.loadPreview(Gio.File.new_for_path(`${entry.directory}/${path}`)) : null;
    preview.set_child(image ?? new St.Icon({ icon_name: 'applications-utilities-symbolic', icon_size: 48 }));
    box.add_child(preview);

    box.add_child(new St.Label({ text: entry.manifest.name, style_class: 'g-os-gallery-tile-name' }));
    if (entry.manifest.description) {
      const description = new St.Label({ text: entry.manifest.description, style_class: 'g-os-gallery-tile-description' });
      description.clutter_text.line_wrap = true;
      box.add_child(description);
    }

    const button = new St.Button({ child: box, reactive: true, can_focus: true, track_hover: true, style_class: 'g-os-gallery-tile-button' });
    button.connect('clicked', () => {
      pulse(button);
      this.add(entry);
    });
    return button;
  }

  /** The preview is a PNG or a JPG: the texture cache loads both, scaled to fit the tile. */
  private loadPreview(file: Gio.File): Clutter.Actor | null {
    try {
      return St.TextureCache.get_default().load_file_async(file, TILE_WIDTH - 16, PREVIEW_HEIGHT, 1, 1) as Clutter.Actor;
    }
    catch {
      return null;
    }
  }

  private add(entry: CatalogEntry): void {
    const grid = this.host.grid();
    const { manifest } = entry;
    const base = widgetMinimumSize({
      id: GLib.uuid_string_random(), widget: manifest.id, target: this.target,
      monitor: this.screen?.id ?? '*',
      column: 1, row: 2, columns: manifest.size?.columns ?? 7, rows: manifest.size?.rows ?? 4,
      locked: false, foreground: false, enabled: true, dockSize: 0, config: {},
    }, manifest.minimum, grid);

    if (this.target === 'dock') {
      // The Dock lays its widgets out as a list: the new one goes last, in the large format.
      if (!this.host.add({ ...base, monitor: '*', dockSize: 0 })) Main.notify('Ajout impossible', 'Les réglages des widgets ne sont pas modifiables.');
      return;
    }

    if (this.target === 'topbar') {
      // The top bar places its widgets itself, in its layout: the new one takes the first free place of the tray.
      if (!this.screen || !this.host.add({ ...base, monitor: this.screen.id, column: 0, row: 0 })) Main.notify('Ajout impossible', 'Les réglages des widgets ne sont pas modifiables.');
      return;
    }

    const screen = this.screen;
    if (!screen) return;
    const cell = nextWidgetGridCell(this.host.instances(), screen.id, base.columns, base.rows, grid,
      screen.workArea.width, screen.workArea.height);
    if (!cell) {
      Main.notify('Ajout impossible', 'Pas de zone libre sur cet écran.');
      return;
    }
    if (!this.host.add({ ...base, ...cell })) Main.notify('Ajout impossible', 'Les réglages des widgets ne sont pas modifiables.');
  }
}
