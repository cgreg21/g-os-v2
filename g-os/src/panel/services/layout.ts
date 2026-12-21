import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import { getActorParent, removeActorFromParent } from 'gnome-extension-framework/ui';
import { appendLayoutActions } from '../../core/services/layout-menu.ts';
import { errorMessage } from 'gnome-extension-framework/runtime';
import { resolveLinearInsertion } from 'gnome-extension-framework/runtime';
import { PlaceholderDragSession } from 'gnome-extension-framework/ui';
import { ownPopupMenu } from 'gnome-extension-framework/runtime';
import { bindContextMenu } from 'gnome-extension-framework/runtime';
import { appendCustomizationActions } from 'gnome-extension-framework/ui';
import { registerShadowDragSource } from 'gnome-extension-framework/ui';
import { PANEL_LAYOUT_GROUPS, isWidgetLayoutId, normalizePanelLayout, placePanelLayoutEntry, resetPanelLayoutEntry, widgetLayoutId } from '../models/panel-layout.ts';
import { isCollapsiblePanelItem } from '../models/panel-collapse.ts';
import type { PanelBar } from './panel-bar.ts';
import { createPanelZone } from '../components/panel-zone.ts';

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
        if (bar.dropZone && bar.dropZone !== zone) bar.dropZone.remove_style_pseudo_class('drop');
        bar.dropZone = accepted ? zone : null;
        if (accepted) {
          zone.add_style_pseudo_class('drop');
          movePlaceholder(bar, group, x);
        }
        return accepted ? DND.DragMotionResult.MOVE_DROP : DND.DragMotionResult.CONTINUE;
      },
      acceptDrop: (source: any, _dragActor: unknown, x: number) => {
        zone.remove_style_pseudo_class('drop');
        bar.dropZone = null;
        const id = layoutItemOf(bar, source);
        return id ? moveItem(bar, id, group, x) : false;
      },
    });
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
  if (!bar.nativeItems?.has(id)) attachCustomization(bar, id, actor);
}

function attachCustomization(bar: PanelBar, id: string, actor: any): void {
  const { settings, extension, layout } = bar.deps;
  const raw = settings.settings;
  const menu = new PopupMenu.PopupMenu(actor, 0.5, St.Side.TOP);
  menu.actor.add_style_class_name('g-os-popup');
  const action = (callback: () => void) => () => {
    try {
      callback();
    } catch (error) {
      Main.notifyError('Personnalisation impossible', errorMessage(error));
    }
  };
  const canHide = isCollapsiblePanelItem(id) && raw.is_writable('panel-collapse-items') && raw.is_writable('panel-collapsed');
  appendCustomizationActions(menu, {
    configure: { label: 'Configurer la barre', activate: () => extension.openPreferences() },
    hide: canHide ? { label: 'Masquer cet élément', activate: action(() => {
      const writer = new Gio.Settings({ settings_schema: raw.settings_schema });
      writer.delay();
      try {
        if (!writer.set_strv('panel-collapse-items', [...new Set([...raw.get_strv('panel-collapse-items'), id])]) ||
          !writer.set_boolean('panel-collapsed', true)) throw new Error('Impossible de masquer cet élément');
        writer.apply();
      } catch (error) {
        writer.revert();
        throw error;
      }
    }) } : undefined,
    reset: raw.is_writable('panel-layout') ? { label: 'Réinitialiser la position', activate: action(() => {
      if (!raw.set_strv('panel-layout', resetPanelLayoutEntry(loadLayout(bar), id))) throw new Error('Impossible de restaurer la position');
    }) } : undefined,
  } as any);
  if (isWidgetLayoutId(id)) {
    const instanceId = id.slice('widget-'.length);
    menu.addAction('Retirer ce widget', action(() => {
      if (!bar.deps.instances.remove(instanceId)) throw new Error('Impossible de retirer ce widget');
    }));
  }
  menu.addAction('Ajouter un widget à la barre…', () => bar.deps.manager.openGallery('topbar', bar.screen.id));
  const removeLayoutActions = appendLayoutActions(menu, layout);
  actor.reactive = true;
  const unbind = bindContextMenu({ actor, menu, Clutter, keyboard: false } as any);
  ownPopupMenu({ source: actor, menu, uiGroup: Main.uiGroup, menuManager: Main.panel.menuManager,
    onDestroy: () => { removeLayoutActions(); unbind(); } } as any);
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
  clearDropZone(bar);
  state.actor._panelCollapseDragging = false;
  bar.dragPreview.finish();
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
  clearDropZone(bar);
  bar.dragPreview.returnHome();
}

function movePlaceholder(bar: PanelBar, group: string, x: number): void {
  const target = bar.zones?.get(group);
  if (!bar.dragState || !target) return;
  const { index } = resolveInsertion(target, x, [bar.dragState.placeholder]);
  bar.dragPreview.move(target.content, index);
}

function layoutItemOf(bar: PanelBar, source: any): string | null {
  const item = source?._panelLayoutItem ?? source?.panelLayoutItem ?? source?._delegate?.panelLayoutItem ??
    source?.actor?._panelLayoutItem ?? source?.actor?._delegate?.panelLayoutItem;
  return item?.bar === bar && bar.items.has(item.id) ? item.id : null;
}

function clearDropZone(bar: PanelBar): void {
  bar.dropZone?.remove_style_pseudo_class('drop');
  bar.dropZone = null;
}

/** Puts every item in its zone, in the saved order. A zone already in order is left alone. */
export function applyLayout(bar: PanelBar): void {
  if (!bar.zones) return;
  syncCollapse(bar);
  for (const group of PANEL_LAYOUT_GROUPS) {
    const content = bar.zones.get(group)!.content;
    const actors = bar.layout
      .filter((entry: string) => entry.startsWith(`${group}:`))
      .map((entry: string) => {
        const id = entry.slice(group.length + 1);
        const actor = bar.items.get(id);
        return actor ? bar.collapse?.slot(id, actor) ?? actor : null;
      })
      .filter(Boolean);
    const current = content.get_children().filter((child: any) => child._panelLayoutItemId);
    if (current.length === actors.length && current.every((child: unknown, index: number) => child === actors[index])) continue;
    for (const actor of actors) {
      const parent = getActorParent(actor);
      if (parent) removeActorFromParent(actor, parent);
    }
    actors.forEach((actor: any, index: number) => content.insert_child_at_index(actor, index));
  }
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

/** Collapsed items, the collapse button, and the list of tray icons offered by the preferences. */
export function syncCollapse(bar: PanelBar): void {
  if (!bar.collapse) return;
  const raw = bar.deps.settings.settings;
  const selected = raw.get_strv('panel-collapse-items').filter(isCollapsiblePanelItem);
  const collapsed = raw.get_boolean('panel-collapsed');
  const button = bar.collapseButton;
  button.visible = selected.length > 0;
  button.reactive = raw.is_writable('panel-collapsed');
  button.can_focus = button.reactive;
  button.panelIcon.icon_name = collapsed ? 'pan-start-symbolic' : 'pan-end-symbolic';
  const label = collapsed ? 'Afficher les icônes repliées' : 'Masquer les icônes sélectionnées';
  button.accessible_name = label;
  button.tooltip_text = label;
  bar.collapse.configure(selected, collapsed, bar.items);
  bar.publishDetected();
}

