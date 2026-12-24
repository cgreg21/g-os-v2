import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, effect, LifecycleScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { ScreensService, Screen } from '../../core/services/screens-service.ts';
import type { LayoutService } from '../../core/services/layout-service.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { WidgetCatalogService } from './catalog-service.ts';
import type { WidgetInstancesService } from './instances-service.ts';
import type { WidgetFactory, WidgetView } from './widget-factory.ts';
import type { WidgetManagerBridge } from '../models/manager-bridge.ts';
import { nextWidgetGridCell, widgetGridPlacement, widgetMinimumSize, WIDGET_GRID_SIZE, type Area, type WidgetInstance } from '../models/instances.ts';
import { createDesktopGrid } from '../components/desktop-grid.ts';
import { stackOf } from '../models/stacks.ts';
import type { Presence } from '../models/presence.ts';
import type { Point } from '../models/desktop-geometry.ts';
import { WidgetStacks, type StackedWidget } from './widget-stacks.ts';
import { attachWidgetMenu, DesktopBackgroundMenu, type StackActions } from './widget-menus.ts';
import { WidgetGallery } from './widget-gallery-service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import { attachDesktopEditor, type DesktopEditorHandle } from './desktop-editor.ts';
import { appear, conceal, disappear, morph, reveal } from '../../common/services/motion.ts';

/**
 * A foreground widget is chrome (full-screen tracking, struts) placed directly above the windows, so that every
 * other chrome actor (Dock, top bar, notifications) stays above it whatever the mount order. Its blur then never
 * samples a Dock or top bar that is painted after it.
 */
function placeForegroundWidget(actor: St.Widget): void {
  const group = Main.layoutManager.uiGroup;
  const windows: St.Widget | undefined = (global as any).window_group;
  Main.layoutManager.addChrome(actor, { trackFullscreen: true });
  if (windows && windows.get_parent() === group && actor.get_parent() === group)
    group.set_child_above_sibling(actor, windows);
}

/** A desktop widget on the stage, and what it was built from. */
interface Mounted {
  /** What the view is built from: a change recreates it, with a cross-fade. */
  readonly shape: string;
  readonly view: WidgetView;
  readonly foreground: boolean;
  readonly lifecycle: LifecycleScope;
  readonly grid: number;
  readonly minimum: { width?: number; height?: number } | undefined;
  instance: WidgetInstance;
  area: Area;
  /** Where the widget sits; a change of place only moves the actor, it does not recreate it. */
  placement: Area;
  /** The position key: anchor and offsets. Changing it re-places the editor, or moves the actor. */
  position: string;
  editor: { handle: DesktopEditorHandle; lifecycle: LifecycleScope } | null;
  presence: Presence;
  /** Whether it asks to be seen in its stack. */
  calling: boolean;
}

/** The icon in place of a widget without data. */
const STAND_IN_SIZE = 40;
const DISPLAY_KEYS = ['widget-grid-size', 'widget-show-grid'];

/** The fields that only say where a widget is: changing them moves it, it does not rebuild it. */
const PLACEMENT_FIELDS = ['column', 'row', 'offsetX', 'offsetY', 'anchor', 'stack'] as const;

/**
 * Desktop widgets: each enabled desktop instance is placed on the grid of its monitor's work area, in the
 * background layer or, "Au premier plan", above windows. A widget is built again only when what it is built from
 * changes (its widget, configuration, size, lock or catalog entry); moving it only moves its actor, and entering
 * or leaving layout editing only shows or hides its editing layer. Nothing is destroyed and rebuilt for a state
 * change, so the desktop does not flicker.
 */
export class DesktopWidgetsService implements Service {
  private readonly mounted = new Map<string, Mounted>();
  private grids: St.DrawingArea[] = [];
  private gridKey = '';
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  private backgroundMenu: DesktopBackgroundMenu | undefined;
  private readonly stacks: WidgetStacks;
  /** The widgets that are seen: one for each stack, and those out of a stack. */
  private shown = new Set<string>();
  private readonly gallery = new WidgetGallery({
    entries: () => [...this.catalog.catalog.get().entries.values()],
    screens: () => this.screens.screens.get(),
    instances: () => this.instances.instances.get(),
    add: (instance) => this.instances.add(instance),
    grid: () => this.grid(),
    decorate: (actor) => syncGalleryBlur(actor, this.settings),
  });
  /** Notified when desktop widget actors are created or removed (blur, desktop icons). */
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly settings: SettingsService,
    private readonly screens: ScreensService,
    private readonly layout: LayoutService,
    private readonly clock: ClockService,
    private readonly catalog: WidgetCatalogService,
    private readonly instances: WidgetInstancesService,
    private readonly factory: WidgetFactory,
    private readonly manager: WidgetManagerBridge,
  ) {
    this.stacks = new WidgetStacks(settings, () => this.refreshStacks());
  }

  start(): void {
    this.backgroundMenu = new DesktopBackgroundMenu(this.manager, this.layout);
    this.scope.add(() => this.backgroundMenu?.destroy());
    this.scope.add(() => this.gallery.close());
    this.manager.provideGallery((target, monitor) => {
      if (target === 'dock') this.gallery.show('dock');
      else this.openGallery(target === 'topbar' ? 'topbar' : 'desktop', monitor ?? '');
    }, this.scope);
    this.scope.add(effect(() => {
      this.screens.screens.get();
      this.tasks.idle('menu', () => this.backgroundMenu?.refresh());
    }));
    this.scope.add(effect(() => {
      this.screens.screens.get();
      this.instances.instances.get();
      this.catalog.catalog.get();
      this.catalog.loaded.get();
      this.layout.editing.get();
      this.tasks.idle('sync', () => this.sync());
    }));
    this.settings.watch([...DISPLAY_KEYS], () => this.tasks.idle('sync', () => this.sync(true)), this.scope);
    this.settings.watch(['widget-stack-shown', 'widget-stack-calls'], () => this.refreshStacks(), this.scope);
    const clock = this.clock.full!;
    const id = clock.connect('notify::clock', () => {
      for (const { view } of this.mounted.values()) view.update?.();
    });
    this.scope.add(() => clock.disconnect(id));
  }

  /** Opens the widget gallery on a monitor: the desktop of it (in layout editing mode) or its top bar. */
  private openGallery(target: 'desktop' | 'topbar', monitor: string): void {
    const screen = this.screens.screens.get().find((value) => value.id === monitor);
    if (!screen) return;
    if (target === 'desktop') this.layout.setEditing(true);
    this.gallery.show(target, screen);
  }

  stop(): void {
    this.tasks.destroy();
    this.scope.dispose();
    this.clear();
    this.stacks.destroy();
    this.listeners.clear();
  }

  /** Current desktop widget actors. */
  actors(): St.Widget[] {
    return [...this.mounted.values()].map(({ view }) => view.actor);
  }

  onActorsChanged(listener: () => void, scope: ResourceScope): void {
    this.listeners.add(listener);
    scope.add(() => this.listeners.delete(listener));
  }

  private grid(): number {
    return this.settings.int('widget-grid-size') || WIDGET_GRID_SIZE;
  }

  private sync(rebuild = false): void {
    const grid = this.grid();
    const screens = new Map(this.screens.screens.get().map((screen) => [screen.id, screen]));
    const editing = this.layout.editing.get();
    this.publishMonitors([...screens.values()]);
    this.syncGrids([...screens.values()], grid, editing || this.settings.bool('widget-show-grid'), editing);
    const wanted = new Map<string, { instance: WidgetInstance; screen: Screen; shape: string; placement: Area; position: string }>();
    for (const stored of this.instances.instances.get()) {
      const screen = screens.get(stored.monitor);
      const entry = this.catalog.entry(stored.widget);
      if (!stored.enabled || stored.target !== 'desktop' || !screen) continue;
      const instance = widgetMinimumSize(stored, entry?.manifest.minimum, grid);
      const placed = Object.fromEntries(PLACEMENT_FIELDS.map((field) => [field, 0])) as Record<string, unknown>;
      const shape = JSON.stringify([{ ...instance, ...placed }, screen.id, instance.foreground, entry?.manifest.version, entry?.directory, this.catalog.creator(instance.widget) !== undefined]);
      const placement = widgetGridPlacement(instance, screen.workArea, grid);
      const position = JSON.stringify([placement, instance.anchor, instance.offsetX, instance.offsetY]);
      wanted.set(instance.id, { instance, screen, shape, placement, position });
    }
    let changed = false;
    for (const [id, mounted] of [...this.mounted]) {
      const next = wanted.get(id);
      if (rebuild || !next || next.shape !== mounted.shape) {
        this.unmount(id, true);
        changed = true;
        continue;
      }
      mounted.instance = next.instance;
      if (next.position === mounted.position) continue;
      const area = next.screen.workArea;
      const hasEditor = mounted.editor !== null;
      mounted.area = area;
      mounted.position = next.position;
      mounted.placement = next.placement;
      if (hasEditor) mounted.editor?.handle.update(next.instance, area);
      else morph(mounted.view.actor, next.placement);
    }
    for (const [id, { instance, screen, shape, placement, position }] of wanted) {
      if (this.mounted.has(id)) continue;
      const view = this.factory.create(instance, screen as any);
      if (!view) continue;
      this.mount(instance, screen, view, { shape, placement, position }, grid);
      changed = true;
    }
    this.syncStacks();
    this.syncEditors(editing);
    if (changed) for (const listener of [...this.listeners]) listener();
  }

  /** Monitors for the widget manager in the preferences, which cannot read them itself. */
  private publishMonitors(screens: readonly Screen[]): void {
    this.settings.setString('widget-monitors', JSON.stringify(screens.map((screen) => ({
      id: screen.id, index: screen.index, width: screen.width, height: screen.height, x: screen.x, y: screen.y,
      name: screen.id.startsWith('monitor-') ? `Écran ${screen.index + 1}` : screen.id, workArea: screen.workArea,
    }))));
  }

  /** The grid is rebuilt only when its geometry or visibility changes, never for a widget change. */
  private syncGrids(screens: readonly Screen[], cell: number, visible: boolean, centres: boolean): void {
    const key = JSON.stringify([visible, centres, cell, screens.map((screen) => screen.workArea)]);
    if (key === this.gridKey) return;
    this.gridKey = key;
    for (const grid of this.grids) grid.destroy();
    this.grids = visible ? screens.map((screen) => createDesktopGrid(screen.workArea, cell, centres)) : [];
  }

  /** Shows the editing layer of every widget while layout editing is on, and removes it when it is off. */
  private syncEditors(editing: boolean): void {
    for (const [id, mounted] of this.mounted) {
      const wanted = editing && !mounted.instance.locked && this.shown.has(id);
      if (wanted && !mounted.editor) this.attachEditor(mounted);
      else if (!wanted && mounted.editor) this.detachEditor(mounted);
    }
  }

  private attachEditor(mounted: Mounted): void {
    const { instance, view } = mounted;
    const lifecycle = new LifecycleScope();
    const standIn = view.createStandIn(STAND_IN_SIZE);
    lifecycle.add(view.onPresence((presence) => { standIn.visible = presence === 'icon'; }));
    this.attachMenu(standIn, instance);
    const handle = attachDesktopEditor({
      actor: view.actor, standIn, instance, area: mounted.area, grid: mounted.grid, foreground: mounted.foreground,
      minimum: mounted.minimum,
      commit: (changes) => this.instances.update(instance.id, changes),
      remove: () => this.instances.remove(instance.id),
      stackTarget: (pointer) => this.stackTarget(instance.id, pointer),
      stack: (onto) => this.stack(instance.id, onto),
    }, lifecycle);
    mounted.editor = { handle, lifecycle };
  }

  private detachEditor(mounted: Mounted): void {
    const editor = mounted.editor;
    mounted.editor = null;
    editor?.lifecycle.destroy();
  }

  private mount(instance: WidgetInstance, screen: Screen, view: WidgetView,
    built: { shape: string; placement: Area; position: string }, grid: number): void {
    const actor = view.actor;
    const { placement } = built;
    actor.set_size(placement.width, placement.height);
    actor.set_position(placement.x, placement.y);
    if (instance.foreground) {
      placeForegroundWidget(actor);
      // GNOME shows all of its chrome again when a window leaves the full screen.
      actor.connect('notify::visible', () => { if (actor.visible && this.mounted.has(instance.id) && !this.isSeen(instance.id)) actor.hide(); });
    }
    else (Main.layoutManager as any)._backgroundGroup.add_child(actor);
    appear(actor);
    this.mounted.set(instance.id, {
      shape: built.shape, view, foreground: instance.foreground, lifecycle: new LifecycleScope(), grid,
      minimum: this.catalog.entry(instance.widget)?.manifest.minimum,
      instance, area: screen.workArea, placement, position: built.position, editor: null, presence: 'widget', calling: false,
    });
    this.stacks.watch(actor, () => this.mounted.get(instance.id)?.instance.stack);
    view.onPresence((presence) => {
      const mounted = this.mounted.get(instance.id);
      if (mounted?.view !== view) return;
      mounted.presence = presence;
      this.syncStacks();
    });
    view.onCalling((calling) => {
      const mounted = this.mounted.get(instance.id);
      if (mounted?.view !== view || mounted.calling === calling) return;
      mounted.calling = calling;
      this.syncStacks();
    });
    this.attachMenu(actor, instance);
  }

  private attachMenu(actor: St.Widget, instance: WidgetInstance): void {
    attachWidgetMenu(actor, instance, this.instances, this.manager, this.stackActions(instance.id), this.settings.settings.is_writable('widget-instances'));
  }

  /** Shows one widget of each stack, among those that have data, and every widget out of a stack that has some. */
  private syncStacks(): void {
    const stacks = new Map<string, StackedWidget[]>();
    for (const [id, { instance, view, foreground, presence, calling }] of this.mounted) {
      const stack = instance.stack ?? id;
      const one = { id, name: this.nameOf(instance), actor: view.actor, foreground, present: presence !== 'absent', calling };
      stacks.set(stack, [...stacks.get(stack) ?? [], one]);
    }
    this.shown = this.stacks.sync(stacks, this.layout.editing.get());
    for (const [id, { view: { actor } }] of this.mounted) {
      if (this.isSeen(id)) reveal(actor);
      else conceal(actor);
    }
  }

  private refreshStacks(): void {
    this.syncStacks();
    this.syncEditors(this.layout.editing.get());
  }

  private isSeen(id: string): boolean {
    return this.shown.has(id) && this.mounted.get(id)?.presence === 'widget';
  }

  private nameOf({ widget }: WidgetInstance): string {
    return this.catalog.entry(widget)?.manifest.name ?? widget;
  }

  /** The widget whose middle is under the pointer, for another one that is dragged over it. */
  private stackTarget(id: string, { x, y }: Point): { id: string; placement: Area } | null {
    const own = this.mounted.get(id)?.instance;
    for (const [other, { instance, placement }] of this.mounted) {
      if (other === id || !this.shown.has(other) || instance.locked || instance.monitor !== own?.monitor) continue;
      const near = (at: number, start: number, length: number): boolean => Math.abs(at - start - length / 2) < length / 6;
      if (near(x, placement.x, placement.width) && near(y, placement.y, placement.height)) return { id: other, placement };
    }
    return null;
  }

  /** Puts a widget on another one, and shows it. */
  private stack(id: string, onto: string): boolean {
    this.stacks.choose(id, stackOf(this.instances.instances.get(), onto).map((one) => one.id));
    return this.instances.stack(id, onto);
  }

  private stackActions(id: string): StackActions {
    const all = () => this.instances.instances.get();
    return {
      others: () => {
        const here = stackOf(all(), id);
        return all().filter((one) => one.enabled && one.target === 'desktop' && one.monitor === here[0]?.monitor && !here.includes(one))
          .map((one) => ({ id: one.id, name: this.nameOf(one) }));
      },
      isStacked: () => stackOf(all(), id).length > 1,
      add: (other) => this.stack(other, id),
      leave: () => {
        const one = this.instances.get(id);
        const area = this.screens.screens.get().find((screen) => screen.id === one?.monitor)?.workArea;
        if (one) this.instances.unstack(id, area ? nextWidgetGridCell(all(), one.monitor, one.columns, one.rows, this.grid(), area.width, area.height) : null);
      },
    };
  }

  /**
   * Removes a widget. Animated, it fades and shrinks out of the desktop before its actor is destroyed; the editing
   * layer goes at once, since it belongs to the editing mode and not to the widget.
   */
  private unmount(id: string, animate = false): void {
    const mounted = this.mounted.get(id);
    if (!mounted) return;
    this.mounted.delete(id);
    this.detachEditor(mounted);
    mounted.lifecycle.destroy();
    const actor = mounted.view.actor;
    const leave = (): void => {
      if (mounted.foreground) Main.layoutManager.removeChrome(actor);
      else actor.get_parent()?.remove_child(actor);
      actor.destroy();
    };
    if (animate) disappear(actor, leave);
    else leave();
  }

  private clear(): void {
    for (const id of [...this.mounted.keys()]) this.unmount(id);
    for (const grid of this.grids) grid.destroy();
    this.grids = [];
    this.gridKey = '';
  }
}
