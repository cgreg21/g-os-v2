import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, effect } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { ScreensService, Screen } from '../../core/services/screens-service.ts';
import type { LayoutService } from '../../core/services/layout-service.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import { registerShadowDragSource } from 'gnome-extension-framework/ui';
import { PositionDragSession } from 'gnome-extension-framework/runtime';
import { LifecycleScope } from 'gnome-extension-framework/runtime';
import { DelegateManager } from 'gnome-extension-framework/runtime';
import type { WidgetCatalogService } from './catalog-service.ts';
import type { WidgetInstancesService } from './instances-service.ts';
import type { WidgetFactory, WidgetView } from './widget-factory.ts';
import type { WidgetManagerBridge } from '../models/manager-bridge.ts';
import { widgetGridPlacement, widgetMinimumSize, WIDGET_GRID_SIZE, type Area, type WidgetInstance } from '../models/instances.ts';
import { createDesktopGrid } from '../components/desktop-grid.ts';
import { attachWidgetMenu, DesktopBackgroundMenu } from './widget-menus.ts';

interface Mounted {
  readonly signature: string;
  readonly view: WidgetView;
  readonly foreground: boolean;
  readonly lifecycle: LifecycleScope;
}

const DISPLAY_KEYS = ['widget-grid-size', 'widget-show-grid'];

/**
 * Desktop widgets: each enabled desktop instance is placed on the grid of its monitor's work area, in the
 * background layer or, "Au premier plan", above windows. Only instances whose placement, configuration or
 * catalog entry changed are recreated; a state change recreates nothing.
 */
export class DesktopWidgetsService implements Service {
  private readonly mounted = new Map<string, Mounted>();
  private grids: St.DrawingArea[] = [];
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  private backgroundMenu: DesktopBackgroundMenu | undefined;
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
  ) {}

  start(): void {
    this.acceptWidgetDrops();
    this.backgroundMenu = new DesktopBackgroundMenu(this.manager, this.layout);
    this.scope.add(() => this.backgroundMenu?.destroy());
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
    this.layout.onRestored(() => this.tasks.idle('sync', () => this.sync(true)), this.scope);
    const clock = this.clock.full!;
    const id = clock.connect('notify::clock', () => {
      for (const { view } of this.mounted.values()) view.update?.();
    });
    this.scope.add(() => clock.disconnect(id));
  }

  /** The desktop and the stage accept the drop of a dragged desktop widget; other drags keep their handlers. */
  private acceptWidgetDrops(): void {
    const delegates = new DelegateManager<any>();
    for (const actor of [(Main.layoutManager as any)._backgroundGroup, Main.uiGroup].filter(Boolean)) {
      const previous = actor._delegate;
      this.scope.add(delegates.add(actor, {
        handleDragOver: (source: any, ...args: unknown[]) => (source?.widgetDesktopPlacement ? DND.DragMotionResult.MOVE_DROP
          : previous?.handleDragOver?.(source, ...args) ?? DND.DragMotionResult.CONTINUE),
        acceptDrop: (source: any, ...args: unknown[]) => (source?.widgetDesktopPlacement ? true : previous?.acceptDrop?.(source, ...args) ?? false),
      }));
    }
  }

  stop(): void {
    this.tasks.destroy();
    this.scope.dispose();
    this.clear();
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
    this.syncGrids([...screens.values()], grid, editing || this.settings.bool('widget-show-grid'));
    const wanted = new Map<string, { instance: WidgetInstance; screen: Screen; signature: string }>();
    for (const stored of this.instances.instances.get()) {
      const screen = screens.get(stored.monitor);
      const entry = this.catalog.entry(stored.widget);
      if (!stored.enabled || stored.target !== 'desktop' || !screen) continue;
      const instance = widgetMinimumSize(stored, entry?.manifest.minimum, grid);
      const signature = JSON.stringify([instance, screen.workArea, grid, editing, entry?.manifest.version, entry?.directory, this.catalog.creator(instance.widget) !== undefined]);
      wanted.set(instance.id, { instance, screen, signature });
    }
    let changed = false;
    for (const [id, mounted] of this.mounted) {
      if (rebuild || wanted.get(id)?.signature !== mounted.signature) {
        this.unmount(id);
        changed = true;
      }
    }
    for (const { instance, screen, signature } of wanted.values()) {
      if (this.mounted.has(instance.id)) continue;
      const view = this.factory.create(instance, screen as any);
      if (!view) continue;
      this.mount(instance, screen, view, signature, grid);
      changed = true;
    }
    if (changed) for (const listener of [...this.listeners]) listener();
  }

  /** Monitors for the widget manager in the preferences, which cannot read them itself. */
  private publishMonitors(screens: readonly Screen[]): void {
    this.settings.setString('widget-monitors', JSON.stringify(screens.map((screen) => ({
      id: screen.id, index: screen.index, width: screen.width, height: screen.height, x: screen.x, y: screen.y,
      name: screen.id.startsWith('monitor-') ? `Ecran ${screen.index + 1}` : screen.id, workArea: screen.workArea,
    }))));
  }

  private syncGrids(screens: readonly Screen[], cell: number, visible: boolean): void {
    for (const grid of this.grids) grid.destroy();
    this.grids = visible ? screens.map((screen) => createDesktopGrid(screen.workArea, cell)) : [];
  }

  private mount(instance: WidgetInstance, screen: Screen, view: WidgetView, signature: string, grid: number): void {
    const actor = view.actor;
    const area = screen.workArea;
    const placement = widgetGridPlacement(instance, area, grid);
    actor.set_size(placement.width, placement.height);
    actor.set_position(placement.x, placement.y);
    if (instance.foreground) Main.layoutManager.addChrome(actor, { trackFullscreen: true });
    else (Main.layoutManager as any)._backgroundGroup.add_child(actor);
    const lifecycle = new LifecycleScope();
    this.mounted.set(instance.id, { signature, view, foreground: instance.foreground, lifecycle });
    attachWidgetMenu(actor, view.dragHandle, instance, this.instances, this.manager, this.layout, this.settings.settings.is_writable('widget-instances'));
    const dnd = this.layout.dnd(screen.id);
    if (!instance.locked && dnd) this.attachDrag(dnd, view.dragHandle ?? actor, actor, instance, area, grid, lifecycle);
  }

  private attachDrag(dnd: any, handle: St.Widget, actor: St.Widget, instance: WidgetInstance, area: Area, grid: number, lifecycle: LifecycleScope): void {
    handle.reactive = true;
    const drag = new PositionDragSession(actor as any, () => global.get_pointer() as any, () => ({
      minX: area.x, minY: area.y, maxX: area.x + area.width - actor.width, maxY: area.y + area.height - actor.height,
    }), (position: number[]) => {
      this.instances.update(instance.id, {
        column: Math.max(0, Math.round((position[0]! - area.x) / grid)),
        row: Math.max(0, Math.round((position[1]! - area.y) / grid)),
      });
    });
    registerShadowDragSource({
      controller: dnd, actor: handle, visualActor: actor, St, Clutter,
      options: { requiresLayoutEditing: true },
      delegate: { widgetDesktopPlacement: true, widgetInstance: instance, getDragActorSource: () => actor },
      callbacks: {
        onBegin: () => drag.begin(),
        onMotion: (event: any) => drag.motion(event),
        onCancelled: () => drag.finish(false),
        onEnd: (success: boolean) => drag.finish(success),
        onDestroy: () => drag.finish(false),
      },
      lifecycle,
    } as any);
    lifecycle.add(() => drag.dispose());
  }

  private unmount(id: string): void {
    const mounted = this.mounted.get(id);
    if (!mounted) return;
    this.mounted.delete(id);
    mounted.lifecycle.destroy();
    if (mounted.foreground) Main.layoutManager.removeChrome(mounted.view.actor);
    else mounted.view.actor.get_parent()?.remove_child(mounted.view.actor);
    mounted.view.actor.destroy();
  }

  private clear(): void {
    for (const id of [...this.mounted.keys()]) this.unmount(id);
    for (const grid of this.grids) grid.destroy();
    this.grids = [];
  }
}
