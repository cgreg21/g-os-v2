import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { treeSignature, type MenuNode } from '../models/menu-tree.ts';
import { gtkAccelerator } from '../models/accelerator-label.ts';
import { MenuSignals } from './menu-signals.ts';

/** A menu of a tree, read the way a `Gio.MenuModel` is. */
export class MenuTreeModel extends MenuSignals {
  constructor(client: MenuTreeClient, id: number, items: MenuNode[] = []) {
    super();
    Object.assign(this, { client, id, items });
  }

  get_n_items(): number { return this.items.length; }

  get_item_link(index: number, name: string): MenuTreeModel | null {
    const node: MenuNode = this.items[index];
    return name === 'submenu' && (node.children.length > 0 || node.properties['children-display'] === 'submenu') ? node.model : null;
  }

  get_item_attribute_value(index: number, name: string): GLib.Variant | null {
    const { id, properties }: MenuNode = this.items[index];
    switch (name) {
      case 'x-dbusmenu-enabled': return new GLib.Variant('b', properties.enabled !== false);
      case 'x-dbusmenu-type': return new GLib.Variant('s', properties.type ?? '');
      case 'x-dbusmenu-toggle-type': return new GLib.Variant('s', properties['toggle-type'] ?? '');
      case 'action': return new GLib.Variant('s', `dbus.${id}`);
      case 'label': return new GLib.Variant('s', typeof properties.label === 'string'
        ? properties.label.replace(/&(&?)/g, '$1') : '');
      case 'accel': return new GLib.Variant('s', properties.accel ??
        (Array.isArray(properties.shortcut?.[0]) ? gtkAccelerator(properties.shortcut[0]) : ''));
      default: return null;
    }
  }

  aboutToShow(): void { this.client.aboutToShow(this.id); }
}

/** The entries of a tree, read and run the way a `Gio.ActionGroup` is: the action of an entry is its number. */
class MenuTreeActions extends MenuSignals {
  constructor(private readonly tree: MenuTreeClient) { super(); }

  private node(name: string): MenuNode | undefined { return /^\d+$/.test(name) ? this.tree.nodes.get(Number(name)) : undefined; }
  has_action(name: string): boolean { return Boolean(this.node(name)); }

  get_action_enabled(name: string): boolean {
    const node = this.node(name);
    return Boolean(node && node.properties.enabled !== false && node.properties.visible !== false &&
      node.properties.type !== 'separator' && node.children.length === 0 && node.properties['children-display'] !== 'submenu');
  }

  get_action_state(name: string): GLib.Variant | null {
    const properties = this.node(name)?.properties;
    return ['checkmark', 'radio'].includes(properties?.['toggle-type']) ? new GLib.Variant('b', properties!['toggle-state'] === 1) : null;
  }

  get_action_parameter_type(): null { return null; }

  activate_action(name: string): void {
    if (!this.tree.disposed && this.get_action_enabled(name)) this.tree.event(Number(name));
  }
}

/** Menus held here as a tree, whatever gives them. `model` stays the same object: it says when its items change. */
export abstract class MenuTreeClient {
  nodes = new Map<number, MenuNode>();
  readonly model = new MenuTreeModel(this, 0);
  readonly actions = new MenuTreeActions(this);
  protected readonly token = new Gio.Cancellable();
  private signature = '';
  disposed = false;

  /** The user opens the menu of an entry. */
  abstract aboutToShow(id: number): void;
  /** The user chooses an entry. */
  abstract event(id: number): void;

  protected apply(root: MenuNode): void {
    const signature = treeSignature(root);
    if (this.disposed || signature === this.signature) return;
    this.signature = signature;
    this.clearModels();
    const nodes = new Map<number, MenuNode>();
    const visit = (node: MenuNode) => {
      nodes.set(node.id, node);
      node.model = new MenuTreeModel(this, node.id, node.children.filter((child) => child.properties.visible !== false));
      node.children.forEach(visit);
    };
    visit(root);
    this.nodes = nodes;
    this.model.id = root.id;
    this.model.items = root.model.items;
    this.model.emit('items-changed');
  }

  protected clearTree(): void { this.apply({ id: 0, properties: {}, children: [] }); }

  private clearModels(): void {
    for (const node of this.nodes.values()) node.model?.clear();
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.token.cancel();
    this.clearModels();
    this.nodes.clear();
    this.model.items = [];
    this.model.clear();
    this.actions.clear();
  }
}
