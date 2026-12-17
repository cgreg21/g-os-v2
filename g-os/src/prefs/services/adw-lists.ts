import Gtk from 'gi://Gtk';

/**
 * GEF renders the children of an element, an `@for` and an `@if` into a plain Gtk.Box. Adw lists (a page of
 * groups, a group or an expander of rows) only accept their own children, so this adapter "opens" those boxes:
 * their widgets are added to the Adw list itself, in template order, and kept in sync when the `@for` or `@if`
 * changes. Only exact Gtk.Box instances are opened (GEF fragments); write rows, not GtkBox/Flex, in Adw lists.
 */
const opened = new WeakMap<Gtk.Widget, Gtk.Widget[]>();

const isFragment = (widget: Gtk.Widget): boolean => (widget as any).constructor === Gtk.Box;

function leaves(widget: Gtk.Widget): Gtk.Widget[] {
    const children = opened.get(widget);
    return children ? children.flatMap(leaves) : [widget];
}

/** Takes the children out of a GEF box and redirects its later changes to `changed`. */
function open(box: Gtk.Widget, changed: () => void): void {
    if (!isFragment(box) || opened.has(box))
        return;
    const target = box as any;
    const children: Gtk.Widget[] = [];
    for (let child = box.get_first_child(); child; child = box.get_first_child()) {
        Gtk.Box.prototype.remove.call(box, child);
        children.push(child);
    }
    opened.set(box, children);
    const place = (child: Gtk.Widget, sibling: Gtk.Widget | null) => {
        const index = children.indexOf(child);
        if (index >= 0)
            children.splice(index, 1);
        children.splice(sibling ? children.indexOf(sibling) + 1 : 0, 0, child);
        open(child, changed);
        changed();
    };
    target.append = (child: Gtk.Widget) => place(child, children[children.length - 1] ?? null);
    target.insert_child_after = place;
    target.reorder_child_after = place;
    target.remove = (child: Gtk.Widget) => {
        const index = children.indexOf(child);
        if (index >= 0)
            children.splice(index, 1);
        changed();
    };
    for (const child of children)
        open(child, changed);
}

/** Makes `list` accept GEF boxes through its `addName` method (`add`, or `add_suffix` for an expander). */
export function adwList<T extends Gtk.Widget>(list: T, addName: 'add' | 'add_suffix', add: (row: Gtk.Widget) => void,
    remove: (row: Gtk.Widget) => void): T {
    const target = list as any;
    const roots: Gtk.Widget[] = [];
    let shown: Gtk.Widget[] = [];
    const sync = () => {
        const next = roots.flatMap(leaves);
        let same = 0;
        while (same < shown.length && same < next.length && shown[same] === next[same])
            same += 1;
        for (const row of shown.slice(same)) {
            if (row.get_parent())
                remove(row);
        }
        for (const row of next.slice(same))
            add(row);
        shown = next;
    };
    target[addName] = (child: Gtk.Widget) => {
        roots.push(child);
        open(child, sync);
        sync();
    };
    target.remove = (child: Gtk.Widget) => {
        const index = roots.indexOf(child);
        if (index >= 0)
            roots.splice(index, 1);
        sync();
    };
    if (addName === 'add_suffix') {
        // An Adw row is a Gtk.ListBoxRow: GEF would replace its content with set_child.
        target.set_child = target.add_suffix;
        target.remove_suffix = target.remove;
    }
    return list;
}

/**
 * Template children of an Adw row are its suffixes, or prefixes when created with `prefix: true` (see
 * `markPrefix`). GEF would otherwise call Gtk.ListBoxRow.set_child and replace the row's content.
 */
export function suffixRow<T extends Gtk.Widget>(row: T): T {
    const proto = Object.getPrototypeOf(row);
    return adwList(row, 'add_suffix',
        child => ((child as any)[PREFIX] ? proto.add_prefix : proto.add_suffix).call(row, child),
        child => proto.remove.call(row, child));
}

const PREFIX = Symbol('prefix');

/** Shows a widget before the title of its row. */
export function markPrefix<T extends Gtk.Widget>(widget: T): T {
    (widget as any)[PREFIX] = true;
    return widget;
}
