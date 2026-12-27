import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import { readTopMenus, type TopMenu } from '../models/menu-entries.ts';
import { reportAccessibility, type Accessible, type AccessibilityBus } from './accessibility-menus.ts';
import { AccessibilityMenuClient } from './accessibility-menu-client.ts';
import { AppMenuClient } from './app-menu-client.ts';
import { DbusMenuClient } from './dbus-menu-client.ts';
import { GlobalMenuView, type GlobalMenuViewOptions } from './global-menu-view.ts';
import type { DbusMenuRegistrar } from './menu-registrar.ts';
import type { MenuTreeClient } from './menu-tree-client.ts';

export interface GlobalMenuSources {
  readonly registrar: DbusMenuRegistrar | null;
  readonly accessibility: AccessibilityBus | null;
  /** Whether an application that gives no menu gets a composed one. */
  readonly composed: boolean;
}

const GTK_SIGNALS = ['gtk-unique-bus-name', 'gtk-menubar-object-path', 'gtk-app-menu-object-path', 'gtk-application-object-path', 'gtk-window-object-path'];
const ACTION_SIGNALS = ['action-added', 'action-removed', 'action-enabled-changed', 'action-state-changed'];
/** Menus nested in the models of a GTK application that are followed. */
const MOST_MODELS = 256;
/** The previous menus stay this long at most while those of the new window are read. */
const PATIENCE = 200;
/** A window that has just opened may not have its menu bar yet. */
const RETRIES = [700, 2500];
const READ_AHEAD = 400;

/** Menu bars already found, or known to be missing (null): a window keeps its own. */
const menuBars = new WeakMap<Meta.Window, Accessible | null>();

/**
 * The menus of the focused window, in a bar. They come from the first source that has some: the models GTK
 * applications and LibreOffice export, DBusMenu (Qt, Electron), the menu bar read on the accessibility bus, and
 * for the others a menu composed from what the application can do.
 */
export class GlobalMenu {
  private readonly view: GlobalMenuView;
  private readonly tasks = createTaskScheduler();
  private readonly registrarScope = new ResourceScope();
  private windowScope = new ResourceScope();
  private source = new ResourceScope();
  private window: Meta.Window | null = null;
  private entry: unknown = null;
  private generation = 0;
  private disposed = false;

  constructor(options: GlobalMenuViewOptions, private readonly sources: GlobalMenuSources) {
    this.view = new GlobalMenuView(options);
    const { registrar } = sources;
    if (registrar) {
      this.registrarScope.connect(registrar as any, 'changed', () => {
        if (this.window && registrar.getForWindow(this.window) !== this.entry) this.load();
      });
    }
  }

  get buttons(): readonly { readonly menu: any }[] { return this.view.buttons; }

  setWindow(focused: Meta.Window | null): void {
    // The menus of a dialog are those of the window it belongs to.
    const window = focused?.get_transient_for() ? focused.find_root_ancestor() : focused;
    if (this.disposed || this.window === window) return;
    this.windowScope.dispose();
    this.windowScope = new ResourceScope();
    this.window = window;
    if (window) {
      for (const name of GTK_SIGNALS) this.windowScope.connect(window, `notify::${name}`, () => this.load());
      this.windowScope.connect(window, 'unmanaged', () => this.setWindow(null));
    }
    this.load();
  }

  private leaveSource(): void {
    this.generation++;
    for (const task of ['refresh', 'retry', 'ahead', 'patience']) this.tasks.cancel(task);
    this.source.dispose();
    this.source = new ResourceScope();
    this.entry = null;
  }

  private load(): void {
    this.leaveSource();
    const { window } = this;
    if (!window) {
      this.view.clear();
      return;
    }
    const bus = window.get_gtk_unique_bus_name();
    const menubar = window.get_gtk_menubar_object_path();
    const applicationMenu = window.get_gtk_app_menu_object_path();
    if (bus && (menubar || applicationMenu)) {
      this.showModels(window, bus, applicationMenu, menubar);
      return;
    }
    const entry = this.sources.registrar?.getForWindow(window);
    if (entry) {
      this.entry = entry;
      this.showClient(new DbusMenuClient(entry.bus, entry.path, { timestamp: () => global.get_current_time() }));
      return;
    }
    // The buttons of the previous window stay until these are ready: the bar does not blink.
    this.tasks.timeout('patience', PATIENCE, () => this.view.clear());
    void this.findMenuBar(window, 0);
  }

  private async findMenuBar(window: Meta.Window, attempt: number): Promise<void> {
    const { accessibility } = this.sources;
    const { generation } = this;
    let bar = menuBars.get(window);
    if (accessibility && bar === undefined) {
      bar = null;
      try {
        bar = await accessibility.findMenuBar(window);
      } catch (error) {
        reportAccessibility(error);
      }
      if (this.disposed || generation !== this.generation) return;
      if (bar || attempt === RETRIES.length) menuBars.set(window, bar);
      else this.tasks.timeout('retry', RETRIES[attempt]!, () => void this.findMenuBar(window, attempt + 1));
    }
    if (accessibility && bar) {
      const client = new AccessibilityMenuClient(accessibility, bar);
      const found = await client.load();
      if (this.disposed || generation !== this.generation || !found) client.destroy();
      if (this.disposed || generation !== this.generation) return;
      if (found) {
        this.source.dispose();
        this.source = new ResourceScope();
        this.showClient(client);
        this.tasks.timeout('ahead', READ_AHEAD, () => void client.readAhead());
        return;
      }
      menuBars.delete(window);
    }
    if (attempt === 0) this.compose(window);
  }

  private compose(window: Meta.Window): void {
    const app = this.sources.composed ? Shell.WindowTracker.get_default().get_window_app(window) : null;
    if (app) this.showClient(new AppMenuClient(window, app));
    else this.view.clear();
    this.tasks.cancel('patience');
  }

  private showClient(client: MenuTreeClient): void {
    this.source.add(() => client.destroy());
    const refresh = () => this.show([client.model], { dbus: client.actions });
    this.source.connect(client.model as any, 'items-changed', () => this.tasks.idleOnce('refresh', refresh));
    refresh();
  }

  private showModels(window: Meta.Window, bus: string, applicationMenu: string | null, menubar: string | null): void {
    const { source } = this;
    const groups: Record<string, Gio.DBusActionGroup> = {};
    const paths = { app: window.get_gtk_application_object_path(), win: window.get_gtk_window_object_path() };
    for (const [prefix, path] of Object.entries(paths)) {
      if (!path) continue;
      const group = Gio.DBusActionGroup.get(Gio.DBus.session, bus, path);
      groups[prefix] = group;
      for (const signal of ACTION_SIGNALS) source.connect(group, signal, () => this.tasks.idleOnce('rows', () => this.view.refreshOpen()));
      group.list_actions();
    }
    const model = (path: string | null) => path ? Gio.DBusMenuModel.get(Gio.DBus.session, bus, path) : null;
    const application = model(applicationMenu), bar = model(menubar);
    const watched = new Set<Gio.MenuModel>();
    const refresh = () => {
      for (const root of [application, bar]) if (root) this.watch(root, watched, () => this.tasks.idleOnce('refresh', refresh));
      this.show(bar ? [bar] : [], groups, application);
    };
    refresh();
  }

  /** The content of a GTK model comes later, a menu at a time: each one is followed. */
  private watch(model: Gio.MenuModel, watched: Set<Gio.MenuModel>, changed: () => void): void {
    if (!watched.has(model)) {
      if (watched.size >= MOST_MODELS) return;
      watched.add(model);
      this.source.connect(model, 'items-changed', changed);
    }
    for (let index = 0; index < model.get_n_items(); index++) {
      for (const link of ['section', 'submenu']) {
        const nested = model.get_item_link(index, link);
        if (nested) this.watch(nested, watched, changed);
      }
    }
  }

  private show(menubars: readonly any[], groups: Readonly<Record<string, any>>, application: Gio.MenuModel | null = null): void {
    if (this.disposed) return;
    const menus: TopMenu[] = menubars.flatMap((menubar) => readTopMenus(menubar));
    if (application?.get_n_items()) menus.unshift({ key: 'application', label: 'Application', enabled: true, model: application, openAction: '' });
    // Still empty: its answer is on its way.
    if (!menus.length) {
      if (this.view.buttons.length) this.tasks.timeout('patience', PATIENCE, () => this.view.clear());
      return;
    }
    this.tasks.cancel('patience');
    this.view.show(menus, groups);
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.leaveSource();
    this.tasks.destroy();
    this.registrarScope.dispose();
    this.windowScope.dispose();
    this.view.clear();
    this.window = null;
  }
}
