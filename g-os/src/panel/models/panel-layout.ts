import {PANEL_INDICATOR_REGISTRY} from './panel-indicator-registry.ts';

/**
 * Order of the topbar items: which zone each one sits in, and in which order.
 *
 * A layout is a list of `zone:id` entries, stored as is in the `panel-layout`
 * setting. Pure data handling, no GNOME dependency.
 */

export const PANEL_LAYOUT_GROUPS = ['left', 'center', 'right'];

/**
 * `tray` is not an item: it marks where the icon of a tray or background
 * application appears until the user moves it. Each of those icons then has its
 * own entry, `tray-<name>` or `background-<application id>`.
 */
export const TRAY_ANCHOR = 'tray';

export const DEFAULT_PANEL_LAYOUT = PANEL_INDICATOR_REGISTRY.map(({zone, id}) => `${zone}:${id}`);

const DEFAULT_IDS = new Set(DEFAULT_PANEL_LAYOUT.map(entry => entry.split(':')[1]));
const APP_ICON_ID = /^(?:tray|background)-[A-Za-z0-9._-]+$/;
const WIDGET_ID = /^widget-[A-Za-z0-9-]+$/;

/** Layout id of a widget of the top bar, from the id of its instance. */
export function widgetLayoutId(instanceId: string): string {
    return `widget-${idPart(instanceId)}`;
}

/** Whether a layout id belongs to a top bar widget. */
export function isWidgetLayoutId(id: string): boolean {
    return WIDGET_ID.test(id);
}

function idPart(name: string | undefined): string {
    return (name ?? '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
}

export interface TrayItemIdentity {
    /** Name the application gives its tray item; the same from one session to the next. */
    Id?: string;
    Title?: string;
    /** D-Bus object path of the item, used when it names itself in no other way. */
    path?: string;
}

/**
 * Layout id of each tray item, in the order given. It derives from what the
 * application calls itself rather than from its D-Bus address, which changes at
 * every launch, so an icon finds its place again. Items sharing a name are numbered.
 */
export function trayLayoutIds(items: readonly TrayItemIdentity[]): string[] {
    const used = new Map<string, number>();
    return items.map(({Id, Title, path}) => {
        const name = [Id, Title, path?.split('/').pop()].map(idPart).find(Boolean) ?? 'app';
        const count = (used.get(name) ?? 0) + 1;
        used.set(name, count);
        return `tray-${name}${count > 1 ? `-${count}` : ''}`;
    });
}

/** Layout id of the icon of an application GNOME reports as running in the background. */
export function backgroundAppLayoutId(appId: string): string {
    return `background-${idPart(appId) || 'app'}`;
}

function entryId(entry: string): string {
    return entry.slice(entry.indexOf(':') + 1);
}

/**
 * Layout to apply from the saved one: invalid and duplicate entries are dropped,
 * items the saved layout does not know take their default place, and application
 * icons (`appIconIds`, tray and background) without a saved place line up at the
 * tray anchor. Saved places of applications that are not running are kept for
 * their return. Top bar widgets are the exception: a saved widget is kept only while
 * `appIconIds` lists it, that is while its instance exists.
 */
export function normalizePanelLayout(saved: readonly string[], appIconIds: readonly string[] = []): string[] {
    const layout: string[] = [];
    const seen = new Set<string>();
    for (const entry of saved) {
        const [group, id, ...extra] = entry.split(':');
        if (!group || !id || extra.length || !PANEL_LAYOUT_GROUPS.includes(group) || seen.has(id) ||
            !(DEFAULT_IDS.has(id) || APP_ICON_ID.test(id) || WIDGET_ID.test(id)))
            continue;
        if (WIDGET_ID.test(id) && !appIconIds.includes(id))
            continue;
        layout.push(`${group}:${id}`);
        seen.add(id);
    }
    for (const entry of DEFAULT_PANEL_LAYOUT) {
        if (!seen.has(entryId(entry)))
            layout.push(entry);
    }
    for (const id of appIconIds) {
        if (seen.has(id) || !(APP_ICON_ID.test(id) || WIDGET_ID.test(id)))
            continue;
        const anchor = layout.findIndex(entry => entryId(entry) === TRAY_ANCHOR);
        layout.splice(anchor, 0, `${layout[anchor]!.split(':')[0]}:${id}`);
        seen.add(id);
    }
    return layout;
}

/**
 * Layout with `id` moved to `group`, right before the item `beforeId`, or at
 * the end of the group without one.
 */
export function placePanelLayoutEntry(layout: readonly string[], id: string, group: string,
    beforeId: string | null): string[] {
    const entries = layout.filter(entry => entryId(entry) !== id);
    let index = beforeId === null ? -1 : entries.indexOf(`${group}:${beforeId}`);
    if (index < 0) {
        const last = entries.reduce((found, entry, position) =>
            entry.startsWith(`${group}:`) ? position : found, -1);
        index = last + 1;
    }
    entries.splice(index, 0, `${group}:${id}`);
    return entries;
}

/**
 * Restore one item without reordering the others. Static items use their nearest
 * default neighbours still in the default zone; if those neighbours were
 * reordered, the following neighbour takes precedence. Dynamic icons return
 * immediately before the current tray anchor.
 *
 * The layout must contain a tray anchor when resetting a dynamic icon.
 */
export function resetPanelLayoutEntry(layout: readonly string[], id: string): string[] {
    const defaultIndex = DEFAULT_PANEL_LAYOUT.findIndex(entry => entryId(entry) === id);
    if (defaultIndex < 0 && !APP_ICON_ID.test(id))
        throw new Error(`Unknown panel layout item: ${id}`);

    const originalIndex = layout.findIndex(entry => entryId(entry) === id);
    const entries = layout.filter(entry => entryId(entry) !== id);
    if (defaultIndex < 0) {
        const anchor = entries.findIndex(entry => entryId(entry) === TRAY_ANCHOR);
        if (anchor < 0)
            throw new Error('Cannot reset an application icon without the tray anchor');
        const group = entries[anchor]!.split(':')[0];
        entries.splice(anchor, 0, `${group}:${id}`);
        return entries;
    }

    const defaultEntry = DEFAULT_PANEL_LAYOUT[defaultIndex]!;
    const group = defaultEntry.split(':')[0]!;
    let before = -1;
    let after = -1;
    for (let i = defaultIndex + 1; i < DEFAULT_PANEL_LAYOUT.length; i++) {
        const candidate = DEFAULT_PANEL_LAYOUT[i]!;
        if (candidate.startsWith(`${group}:`) && (before = entries.indexOf(candidate)) >= 0)
            break;
    }
    for (let i = defaultIndex - 1; i >= 0; i--) {
        const candidate = DEFAULT_PANEL_LAYOUT[i]!;
        if (candidate.startsWith(`${group}:`) && (after = entries.indexOf(candidate)) >= 0)
            break;
    }
    if (originalIndex >= 0 && layout[originalIndex] === defaultEntry &&
        (after < 0 || originalIndex > after) && (before < 0 || originalIndex <= before)) {
        entries.splice(originalIndex, 0, defaultEntry);
    } else if (before >= 0) {
        entries.splice(before, 0, defaultEntry);
    } else if (after >= 0) {
        entries.splice(after + 1, 0, defaultEntry);
    } else {
        return placePanelLayoutEntry(entries, id, group, null);
    }
    return entries;
}
