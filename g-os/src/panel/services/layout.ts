import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import {
  getActorParent, removeActorFromParent, PlaceholderDragSession, registerShadowDragSource,
} from 'gnome-extension-framework/ui';
import { errorMessage, resolveLinearInsertion, ownPopupMenu, bindContextMenu } from 'gnome-extension-framework/runtime';
import { PANEL_LAYOUT_GROUPS, isWidgetLayoutId, normalizePanelLayout, placePanelLayoutEntry, resetPanelLayoutEntry, widgetLayoutId } from '../models/panel-layout.ts';
import { ARROW, foldableIds, placeByArrow } from '../models/panel-fold.ts';
import type { PanelBar } from './panel-bar.ts';
import { createPanelZone } from '../components/panel-zone.ts';
import { attachBarMenu, attachItemMenu } from './bar-menus.ts';

/**
 * Left, center and right zones of the bar. Every item has a layout id; panel-layout saves their order, and in
 * "Modifier la disposition" mode items are dragged between zones.
 */
export function initializeLayout(bar: PanelBar): void {
  const dnd = bar.dnd();
  bar.layout = loadLayout(bar);
  bar.zones = new Map();
  for (const group of PANEL_LAYOUT_GROUPS) {
    const {zone, content} = createPanelZone(group);
    dnd?.registerTarget(zone as any, {
      handleDragOver: (source: any, _dragActor: unknown, x: number) => {
        const accepted = Boolean(layoutItemOf(bar, source));
        if (accepted) movePlaceholder(bar, group, x);
        return accepted ? DND.DragMotionResult.MOVE_DROP : DND.DragMotionResult.CONTINUE;
      },
      acceptDrop: (source: any, _dragActor: unknown, x: number) => {
        const id = layoutItemOf(bar, source);
        return id ? moveItem(bar, id, group, x) : false;
      },
    });
    attachBarMenu(bar, zone);
    bar.zones.set(group, { zone, content });
  }
  for (const child of bar.panel.get_children()) removeActorFromParent(child, bar.panel);
  for (const group of PANEL_LAYOUT_GROUPS) bar.panel.add_child(bar.zones.get(group)!.zone);
  for (const [id, actor] of bar.items) attachLayoutItem(bar, id, actor);
  // Registered last so cancellation runs before DND signals are disconnected.
  bar.scope.add(() => finishDrag(bar, false));
  applyLayout(bar);
}

/** The saved layout, completed with the application icons shown on this monitor. */
export function loadLayout(bar: PanelBar): string[] {
  const appIcons = [...bar.trayButtons.values(), ...bar.backgroundButtons.values()].map((button: any) => button._panelLayoutItemId);
  // A top bar widget keeps its place while its instance exists, whichever monitor it is on.
  const widgets = bar.deps.instances.instances.get()
    .filter((instance) => instance.target === 'topbar')
    .map((instance) => widgetLayoutId(instance.id));
  return normalizePanelLayout(bar.deps.settings.strv('panel-layout'), [...appIcons, ...widgets]);
}

export function reloadLayout(bar: PanelBar): void {
  bar.layout = loadLayout(bar);
  applyLayout(bar);
}

export function attachLayoutItem(bar: PanelBar, id: string, item: any): void {
  if (!item) return;
  item._panelLayoutItemId = id;
  const actor = bar.collapse?.slot(id, item) ?? item;
  const dnd = bar.dnd();
  if (!dnd || dnd.hasSource(actor)) return;
  actor._panelLayoutItemId = id;
  actor._panelLayoutItem = { bar, id };
  registerShadowDragSource({
    controller: dnd, actor, options: { requiresLayoutEditing: true }, St, Clutter,
    delegate: {
      panelLayoutItem: { bar, id },
      // Keep the real item as the snap-back source. The visual clone remains in the layout until the drag is
      // committed or cancelled.
      getDragActorSource: () => actor,
    },
    onDragActor: (dragActor: any) => beginDrag(bar, id, actor, dragActor),
    callbacks: {
      onMotion: (event: any) => followDragTarget(bar, event.targetActor),
      onEnd: (success: boolean) => finishDrag(bar, success),
      onCancelled: () => finishDrag(bar, false),
      onDestroy: () => {
        if (bar.dragState?.actor === actor) finishDrag(bar, false);
      },
    },
  } as any);
  if (!bar.nativeItems?.has(id)) attachItemMenu(bar, id, actor);
}

function beginDrag(bar: PanelBar, id: string, actor: any, dragActor: any): void {
  if (bar.dragState) finishDrag(bar, false);
  bar.dragPreview ??= new PlaceholderDragSession(Clutter);
  const state = bar.dragPreview.begin(actor, dragActor);
  if (!state) return;
  bar.dragState = { id, ...state };
  actor._panelCollapseDragging = true;
}

export function finishDrag(bar: PanelBar, _success: boolean): void {
  const state = bar.dragState;
  if (!state) return;
  // Clear state first: destroy/remove signals may re-enter this function.
  bar.dragState = null;
  state.actor._panelCollapseDragging = false;
  bar.dragPreview.finish();
  bar.glide.drop(state.actor);
  if (bar.collapse) syncCollapse(bar);
}

/**
 * Where a drop at `x`, relative to the zone, falls among the items of that zone, `excluded` actors aside. Hidden
 * items stay in the list but are not measured.
 */
function resolveInsertion(target: { zone: any; content: any }, x: number, excluded: unknown[]) {
  const dropX = target.zone.get_transformed_position()[0] + x;
  return resolveLinearInsertion<any>(target.content.get_children(), dropX, 0, excluded as any);
}

/** Outside the zones a release cancels the drag: the placeholder goes back to the item's own slot. */
function followDragTarget(bar: PanelBar, targetActor: any): void {
  if (!bar.dragState || !targetActor) return;
  for (const { zone } of bar.zones?.values() ?? []) {
    if (zone === targetActor || zone.contains(targetActor)) return;
  }
  bar.dragPreview.returnHome();
  showFoldable(bar);
}

function movePlaceholder(bar: PanelBar, group: string, x: number): void {
  const target = bar.zones?.get(group);
  if (!bar.dragState || !target) return;
  const { index } = resolveInsertion(target, x, [bar.dragState.placeholder]);
  bar.dragPreview.move(target.content, index);
  showFoldable(bar);
}

function layoutItemOf(bar: PanelBar, source: any): string | null {
  const item = source?._panelLayoutItem ?? source?.panelLayoutItem ?? source?._delegate?.panelLayoutItem ??
    source?.actor?._panelLayoutItem ?? source?.actor?._delegate?.panelLayoutItem;
  return item?.bar === bar && bar.items.has(item.id) ? item.id : null;
}

/** Puts every item in its zone, in the saved order. A zone already in order is left alone. */
export function applyLayout(bar: PanelBar): void {
  if (!bar.zones) return;
  syncCollapse(bar);
  const layout = bar.folding.length ? placeByArrow(bar.layout, bar.folding, true) : bar.layout;
  for (const group of PANEL_LAYOUT_GROUPS) {
    const content = bar.zones.get(group)!.content;
    const actors = layout
      .filter((entry: string) => entry.startsWith(`${group}:`))
      .map((entry: string) => {
        const id = entry.slice(group.length + 1);
        const actor = bar.items.get(id);
        return actor ? bar.collapse?.slot(id, actor) ?? actor : null;
      })
      .filter(Boolean);
    const current = content.get_children().filter((child: any) => child._panelLayoutItemId);
    if (current.length === actors.length && current.every((child: unknown, index: number) => child === actors[index])) continue;
    actors.forEach((actor: any, index: number) => {
      const parent = getActorParent(actor);
      if (parent === content) {
        content.set_child_at_index(actor, index);
        return;
      }
      if (parent) removeActorFromParent(actor, parent);
      content.insert_child_at_index(actor, index);
    });
  }
  showFoldable(bar);
}

function moveItem(bar: PanelBar, id: string, group: string, x: number): boolean {
  const raw = bar.deps.settings.settings;
  if (!raw.is_writable('panel-layout')) return false;
  const source = bar.items.get(id);
  const actor = source ? bar.collapse?.slot(id, source) ?? source : null;
  const target = bar.zones?.get(group);
  if (!actor || !target) return false;
  const { siblings, index } = resolveInsertion(target, x, [actor, bar.dragState?.placeholder]);
  const before = siblings.slice(index).find((child: any) => child._panelLayoutItemId) ?? null;
  const entries = placePanelLayoutEntry(bar.layout, id, group, before?._panelLayoutItemId ?? null);
  if (!raw.set_strv('panel-layout', entries)) return false;
  bar.layout = entries;
  applyLayout(bar);
  return true;
}

/** Folds what comes before the arrow, or shows it: always while the layout is edited, to choose what goes there. */
export function syncCollapse(bar: PanelBar): void {
  if (!bar.collapse) return;
  const raw = bar.deps.settings.settings;
  const collapsed = raw.get_boolean('panel-collapsed') && !bar.deps.layout.editing.get();
  const button = bar.collapseButton;
  button.reactive = raw.is_writable('panel-collapsed');
  button.can_focus = button.reactive;
  button.panelIcon.icon_name = collapsed ? 'pan-start-symbolic' : 'pan-end-symbolic';
  const label = collapsed ? 'Afficher les icônes repliées' : 'Replier les icônes placées avant la flèche';
  button.accessible_name = label;
  button.tooltip_text = label;
  bar.collapse.configure(foldableIds(bar.layout), collapsed, bar.items);
  showFoldable(bar);
  bar.publishDetected();
}

const FOLDABLE_OPACITY = 120;

/** While the layout is edited, what the arrow folds is dimmed, and follows the arrow as it is dragged. */
export function showFoldable(bar: PanelBar, editing = bar.deps.layout.editing.get()): void {
  const held = bar.dragState?.id === ARROW ? bar.dragState.placeholder : null;
  for (const { content } of bar.zones?.values() ?? []) {
    const children = content.get_children();
    const arrow = children.findIndex((child: any) => held ? child === held : child._panelLayoutItemId === ARROW);
    children.forEach((child: any, index: number) => {
      const item = bar.items.get(child._panelLayoutItemId);
      if (!item || child._panelLayoutItemId === ARROW) return;
      const opacity = editing && index < arrow ? FOLDABLE_OPACITY : 255;
      if (item.opacity !== opacity) item.opacity = opacity;
    });
  }
}
