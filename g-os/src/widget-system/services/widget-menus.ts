import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ResourceScope, removeAction, bindContextMenu, ownPopupMenu } from 'gnome-extension-framework/runtime';
import { appendCustomizationActions, createMenuAnchor } from 'gnome-extension-framework/ui';
import { appendLayoutActions } from '../../core/services/layout-menu.js';
import type { LayoutService } from '../../core/services/layout-service.js';
import type { WidgetInstancesService } from './instances-service.js';
import type { WidgetInstance } from '../models/instances.js';
import type { WidgetManagerBridge } from '../models/manager-bridge.js';

const MENU_TITLE = 'Configuration des widgets du bureau';

/** Right-click menu of a desktop widget: configure, hide, reset position, lock, layout actions. */
export function attachWidgetMenu(actor: St.Widget, handle: St.Widget | undefined, instance: WidgetInstance,
  instances: WidgetInstancesService, manager: WidgetManagerBridge, layout: LayoutService, stack: StackActions, writable: boolean): void {
  const menu = new PopupMenu.PopupMenu(actor, 0.5, St.Side.TOP);
  menu.actor.add_style_class_name('g-os-popup');
  appendCustomizationActions(menu, {
    configure: { label: 'Configurer ce widget', activate: () => manager.open(instance.target, instance.monitor, instance.id) },
    hide: writable ? { label: 'Masquer ce widget', activate: () => instances.update(instance.id, { enabled: false }) } : undefined,
    reset: writable ? { label: 'Réinitialiser la position', activate: () => instances.update(instance.id, { column: 0, row: 0 }) } : undefined,
  });
  const lock = new PopupMenu.PopupSwitchMenuItem('Verrouiller ce widget', instance.locked);
  lock.setSensitive(writable);
  lock.connect('toggled', (_item: unknown, checked: boolean) => instances.update(instance.id, { locked: checked }));
  menu.addMenuItem(lock);
  if (writable) appendStackActions(menu, stack);
  appendLayoutActions(menu, layout);
  const source = handle ?? actor;
  source.reactive = true;
  const unbind = bindContextMenu({ actor: source, menu, Clutter, keyboard: false });
  // A manager of its own: the one of the panel would open this menu when the pointer passes over the widget while another is open.
  ownPopupMenu({ source: actor, menu, uiGroup: Main.uiGroup, menuManager: new PopupMenu.PopupMenuManager(actor), onDestroy: unbind });
}

/** What the menu of a widget does with its stack. */
export interface StackActions {
  /** The other widgets of the screen, that can come here. */
  others(): readonly { id: string; name: string }[];
  isStacked(): boolean;
  add(id: string): void;
  leave(): void;
}

/** Brings another widget to the place of this one, or takes this one out. Both follow the desktop each time the menu opens. */
function appendStackActions(menu: PopupMenu.PopupMenu, stack: StackActions): void {
  const add = new PopupMenu.PopupSubMenuMenuItem('Empiler un widget ici', false);
  menu.addMenuItem(add);
  const leave = menu.addAction('Retirer de la pile', () => stack.leave());
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (!open) return undefined;
    const others = stack.others();
    add.menu.removeAll();
    for (const { id, name } of others) add.menu.addAction(name, () => stack.add(id));
    add.visible = others.length > 0;
    leave.visible = stack.isStacked();
    return undefined;
  });
}

type BackgroundManager = { backgroundActor?: { _backgroundMenu?: PopupMenu.PopupMenu }; connect(signal: 'changed', callback: () => void): number; disconnect(id: number): void };

/**
 * Adds "Configuration des widgets du bureau" and the layout actions to the GNOME desktop background menus.
 * When GNOME shows no background menu, a right click on the desktop opens a small menu of our own.
 */
export class DesktopBackgroundMenu {
  private readonly scope = new ResourceScope();
  /** Removes what was added to each GNOME background menu: these menus outlive g-os. */
  private readonly added = new Map<PopupMenu.PopupMenu, () => void>();
  private readonly managers = new Set<BackgroundManager>();
  private fallback: ResourceScope | undefined;

  constructor(private readonly manager: WidgetManagerBridge, private readonly layout: LayoutService) {}

  /** Attaches to the background menus of every monitor; call again when monitors change. */
  refresh(): void {
    const managers: BackgroundManager[] = (Main.layoutManager as any)._bgManagers ?? [];
    let attached = false;
    for (const [index, manager] of managers.entries()) {
      const attach = () => {
        const menu = manager.backgroundActor?._backgroundMenu;
        if (!menu) return;
        attached = true;
        if (this.added.has(menu)) return;
        const item = menu.addAction(MENU_TITLE, () => {
          const monitor = Main.layoutManager.monitors[index] as any;
          this.manager.open('desktop', monitor?.connector || `monitor-${index}`);
        });
        const removeLayoutActions = appendLayoutActions(menu, this.layout);
        const gone = item.connect('destroy', () => this.added.delete(menu));
        this.added.set(menu, () => {
          item.disconnect(gone);
          item.destroy();
          removeLayoutActions();
        });
      };
      attach();
      if (!this.managers.has(manager)) {
        const id = manager.connect('changed', attach);
        this.managers.add(manager);
        this.scope.add(() => {
          try {
            manager.disconnect(id);
          } catch {
            // The background manager may already be gone with its monitor.
          }
        });
      }
    }
    if (attached) {
      this.fallback?.dispose();
      this.fallback = undefined;
    } else if (!this.fallback) {
      this.fallback = this.createFallback();
    }
  }

  private createFallback(): ResourceScope {
    const scope = new ResourceScope();
    const background = (Main.layoutManager as any)._backgroundGroup;
    if (!background) return scope;
    const reactive = background.reactive;
    background.reactive = true;
    const anchor = createMenuAnchor();
    Main.layoutManager.addTopChrome(anchor);
    const menu = new PopupMenu.PopupMenu(anchor, 0.5, St.Side.TOP);
    menu.actor.add_style_class_name('g-os-popup');
    menu.addAction(MENU_TITLE, () => {
      const [x, y] = global.get_pointer();
      const monitor = Main.layoutManager.monitors.find((value: any) => x >= value.x && x < value.x + value.width && y >= value.y && y < value.y + value.height) as any;
      this.manager.open('desktop', monitor ? monitor.connector || `monitor-${monitor.index}` : null);
    });
    appendLayoutActions(menu, this.layout);
    Main.uiGroup.add_child(menu.actor);
    Main.panel.menuManager.addMenu(menu);
    const gesture = new Clutter.ClickGesture({ required_button: Clutter.BUTTON_SECONDARY, recognize_on_press: true });
    gesture.connect('recognize', () => {
      const [x, y] = global.get_pointer();
      anchor.set_position(x, y);
      menu.open();
    });
    background.add_action(gesture);
    scope.add(() => {
      removeAction(background, gesture);
      background.reactive = reactive;
      Main.panel.menuManager.removeMenu(menu);
      menu.destroy();
      anchor.destroy();
    });
    return scope;
  }

  destroy(): void {
    for (const remove of [...this.added.values()]) remove();
    this.added.clear();
    this.managers.clear();
    this.fallback?.dispose();
    this.fallback = undefined;
    this.scope.dispose();
  }
}
