import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ControlsState } from 'resource:///org/gnome/shell/ui/overviewControls.js';
import { settleChildStyles } from '../../common/services/child-styles.ts';

/** The part of the height that GNOME leaves between the rows of the overview. */
const SPACING = 0.02;
/** The largest part of it that GNOME gives to its Dash. It keeps this place even when the Dash is hidden. */
const DASH = 0.16;
/** The sizes that GNOME tries for the icons, the largest first. */
const ICON_SIZES = [96, 64, 48, 32, 24, 16];

/** The widgets shown under an actor, parents first: the style of a parent is part of the ones of its children. */
function* shownWidgets(actor: Clutter.Actor): Generator<St.Widget> {
  if (actor instanceof St.Widget) yield actor;
  for (const child of actor.get_children()) if (child.visible) yield* shownWidgets(child);
}

function* findStyles(root: Clutter.Actor): Generator<void> {
  for (const widget of [...shownWidgets(root)]) {
    // The list of applications may change between two slices.
    if (widget.get_stage()) widget.ensure_style();
    yield;
  }
}

/** The same with the keyboard focus on `focused` alone, which is put back after, even if the work stops there. */
function* findStylesFocused(root: Clutter.Actor, focused: St.Widget | null, among: readonly St.Widget[]): Generator<void> {
  const before = among.filter((widget) => widget.has_style_pseudo_class('focus'));
  const set = (wanted: readonly St.Widget[]) => {
    for (const widget of among) widget.remove_style_pseudo_class('focus');
    for (const widget of wanted) widget.add_style_pseudo_class('focus');
  };
  set(focused ? [focused] : []);
  try {
    yield* findStyles(root);
  } finally {
    set(before);
  }
}

/** The size that GNOME will give to the icons on this screen, which it only looks for once the grid is shown. */
function* iconSizeOf(controls: any): Generator<void, number | null> {
  const { appDisplay, layout_manager: rows } = controls;
  const grid = appDisplay._grid;
  const layout = grid.layout_manager;
  const monitor = Main.layoutManager.primaryMonitor;
  if (!monitor) return null;
  // What is measured below has its styles first, a few at a time.
  for (const measured of [controls._searchEntryBin, controls.dash, appDisplay._box]) yield* findStyles(measured);
  const top = rows._workAreaBox.y1;
  const box = new Clutter.ActorBox({ x1: 0, y1: top, x2: monitor.width, y2: monitor.height });
  const [width, height] = box.get_size();
  const spacing = Math.round(height * SPACING);
  const [search] = controls._searchEntryBin.get_preferred_height(width);
  const dash = Math.min(controls.dash.get_preferred_height(width)[1], Math.round(height * DASH));
  const windows = rows._computeWorkspacesBoxForState(ControlsState.APP_GRID, box, search, dash, 0, spacing);
  const page = rows._getAppDisplayBoxForState(ControlsState.APP_GRID, box, search, dash, windows, spacing);
  const pageHeight = page.get_height() - appDisplay._pageIndicators.get_preferred_height(width)[1];
  grid._findBestModeForSize(width, pageHeight);
  // The arrows of the pages have their place on each side.
  const arrows = appDisplay._appGridLayout._getIndicatorsWidth(page);
  grid.indicatorsPadding = new Clutter.Margin({ left: arrows, right: arrows });
  yield;
  return yield* largestIcon(layout, appDisplay._orderedItems[0], width, pageHeight);
}

/** As GNOME does it, but out of the screen: there, an application only has a size once its styles are known. */
function* largestIcon(layout: any, item: any, width: number, height: number): Generator<void, number | null> {
  if (!item) return null;
  if (layout.fixedIconSize !== -1) return layout.fixedIconSize;
  const { columnsPerPage, rowsPerPage, columnSpacing, rowSpacing, pagePadding } = layout;
  const freeWidth = width - columnSpacing * (columnsPerPage - 1) - pagePadding.left - pagePadding.right;
  const freeHeight = height - rowSpacing * (rowsPerPage - 1) - pagePadding.top - pagePadding.bottom;
  for (const size of ICON_SIZES) {
    if (!item.get_stage()) return null;
    item.icon.setIconSize(size);
    for (const widget of shownWidgets(item)) widget.ensure_style();
    const [, , itemWidth, itemHeight] = item.get_preferred_size();
    const side = Math.max(itemWidth, itemHeight);
    if (side * columnsPerPage <= freeWidth && side * rowsPerPage < freeHeight) return size;
    yield;
  }
  return ICON_SIZES.at(-1)!;
}

/**
 * Does, step by step, what the first opening of the applications does at once: the size of the icons, the styles in each
 * state that the keyboard focus goes through, and the windows of the folders.
 */
export function* prepareAppGrid(controls: any): Generator<void, void> {
  const { appDisplay } = controls;
  settleChildStyles(appDisplay);
  appDisplay._grid.ensure_style();
  yield;
  const size = yield* iconSizeOf(controls);
  if (size) {
    for (const item of [...appDisplay._orderedItems]) {
      if (item.get_stage()) item.icon.setIconSize(size);
      yield;
    }
    appDisplay._grid.layout_manager._iconSize = size;
  }
  // The focus goes to the overview, then to what it shows.
  const places = [controls, appDisplay];
  for (const focused of [null, controls]) {
    yield* findStylesFocused(controls, focused, places);
    yield* findStylesFocused(appDisplay, focused, places);
  }
  yield* findStylesFocused(appDisplay, appDisplay, places);
  for (const folder of [...appDisplay._folderIcons]) {
    if (!folder.get_stage()) continue;
    folder._ensureFolderDialog();
    settleChildStyles(folder._dialog);
    yield* findStyles(folder._dialog);
  }
}
