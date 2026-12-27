import { accessibleProperties } from '../models/accessible-menu.ts';
import type { MenuNode } from '../models/menu-tree.ts';
import { reportAccessibility, type Accessible, type AccessibilityBus } from './accessibility-menus.ts';
import { MenuTreeClient } from './menu-tree-client.ts';

/** Entries read at most: beyond, a menu is only read when it opens. */
const MOST = 1500;

/** The menu bar of a window, read on the accessibility bus: its names at first, each menu when it is needed. */
export class AccessibilityMenuClient extends MenuTreeClient {
  private readonly numbers = new Map<string, number>();
  private readonly refs = new Map<number, Accessible>();
  private readonly reading = new Set<number>();
  private root: MenuNode = { id: 0, properties: {}, children: [] };

  constructor(private readonly bus: AccessibilityBus, bar: Accessible) {
    super();
    this.refs.set(0, bar);
  }

  /** Reads the names of the menus. Returns false when the bar is empty. */
  async load(): Promise<boolean> {
    await this.read(0);
    return this.root.children.length > 0;
  }

  /** Reads the menus ahead, one after the other, so that they open filled. */
  async readAhead(): Promise<void> {
    for (const { id } of this.root.children) {
      if (this.disposed || this.numbers.size >= MOST) return;
      if (!this.find(id)?.children.length) await this.read(id);
    }
  }

  /** States and names may have changed since the last reading. */
  aboutToShow(id: number): void { void this.read(id); }

  event(id: number): void {
    const ref = this.refs.get(id);
    if (ref) this.bus.press(ref);
  }

  private find(id: number, from = this.root): MenuNode | null {
    if (from.id === id) return from;
    for (const child of from.children) {
      const found = this.find(id, child);
      if (found) return found;
    }
    return null;
  }

  private number(ref: Accessible): number {
    const key = ref.join('');
    let id = this.numbers.get(key);
    if (id === undefined) {
      this.numbers.set(key, id = this.numbers.size + 1);
      this.refs.set(id, ref);
    }
    return id;
  }

  private async read(id: number): Promise<void> {
    const ref = this.refs.get(id);
    if (!ref || this.disposed || this.reading.has(id)) return;
    this.reading.add(id);
    try {
      const entries = await Promise.all((await this.bus.children(ref)).map((child) => this.bus.describe(child)));
      const node = this.find(id);
      if (!node || this.disposed) return;
      const known = new Map(node.children.map((child) => [child.id, child.children]));
      const children: MenuNode[] = [];
      for (const entry of entries) {
        const properties = accessibleProperties(entry);
        if (!properties) continue;
        const number = this.number(entry.ref);
        children.push({ id: number, properties, children: known.get(number) ?? [] });
      }
      node.children = children;
      this.apply(this.root);
    } catch (error) {
      reportAccessibility(error);
    } finally {
      this.reading.delete(id);
    }
  }
}
