import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import { AppFolderDialog } from 'resource:///org/gnome/shell/ui/appDisplay.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { folderSize, ICON_SIZES, type FolderSize } from '../models/folder-size.ts';

/** How long an open folder takes to fit its new number of applications, in ms. */
const DURATION = 200;

/**
 * Gives the folders of the applications the size of what they hold. GNOME opens them all at the size of nine applications,
 * and keeps a place for the arrows of the pages in those that have only one.
 */
export class AppFolderSizeService implements Service {
  private scope = new ResourceScope();
  private readonly dialogs = new Set<any>();

  start(): void {
    const { overviewGroup } = Main.layoutManager;
    // GNOME makes the window of a folder when it is first opened.
    this.scope.connect(overviewGroup, 'child-added', (_group: unknown, child: unknown) => this.watch(child));
    for (const child of overviewGroup.get_children()) this.watch(child);
  }

  stop(): void {
    this.scope.dispose();
    this.scope = new ResourceScope();
    for (const dialog of this.dialogs) {
      dialog.disconnectObject(this);
      dialog._view.disconnectObject(this);
      release(dialog);
    }
    this.dialogs.clear();
  }

  private watch(dialog: any): void {
    if (!(dialog instanceof AppFolderDialog)) return;
    this.dialogs.add(dialog);
    (dialog as any).connectObject(
      // Shown, but not laid out yet: it has its size from its first frame.
      'open-state-changed', (_dialog: unknown, open: boolean) => { if (open) fit(dialog, false); },
      'destroy', () => this.dialogs.delete(dialog), this);
    (dialog as any)._view.connectObject('view-loaded', () => { if ((dialog as any)._isOpen) fit(dialog, true); }, this);
  }
}

function fit(dialog: any, animate: boolean): void {
  const { _viewBox: panel, _view: view } = dialog;
  const layout = view._grid.layout_manager;
  const found = measure(dialog);
  if (!found) return;
  const { icon, size } = found;
  // GNOME would choose the icons for three rows, and centre them as if these were there.
  Object.assign(layout, { fixed_icon_size: icon, page_halign: Clutter.ActorAlign.START, page_valign: Clutter.ActorAlign.START });
  const arrows = view._appGridLayout;
  delete arrows._getIndicatorsWidth;
  const native = arrows._getIndicatorsWidth;
  const paged = isPaged(view);
  // The place on each side of the applications: for the arrows, or what a long title leaves.
  arrows._getIndicatorsWidth = (box: Clutter.ActorBox) => Math.max(paged ? native.call(arrows, box) : 0, Math.floor((box.get_width() - size.grid) / 2));
  view._grid.queue_relayout();
  const { width, height } = size;
  if (animate) panel.ease({ width, height, duration: DURATION, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
  else panel.set_size(width, height);
}

/** The largest icons with which the folder is not larger than the one of the theme, nor than the screen. */
function measure({ _viewBox: panel, _view: view, _entryBox: header, child: container }: any): { icon: number; size: FolderSize } | null {
  const items: any[] = view._orderedItems;
  const monitor = Main.layoutManager.primaryMonitor;
  if (!items.length || !monitor) return null;
  const { columns_per_page: columnsPerPage, rows_per_page: rowsPerPage, column_spacing: columnSpacing, row_spacing: rowSpacing } = view._grid.layout_manager;
  const [node, around, grid]: St.ThemeNode[] = [panel, container, view._grid].map((widget) => widget.get_theme_node());
  const [themeWidth, themeHeight] = [node.get_width(), node.get_height()];
  const free = [monitor.width - around.get_horizontal_padding(), monitor.height - around.get_vertical_padding()];
  const limit = [themeWidth, themeHeight].map((theme, axis) => theme > 0 ? Math.min(theme, free[axis]) : free[axis]);
  const [, , headerWidth, headerHeight] = header.get_preferred_size();
  const [, dots] = view._pageIndicators.get_preferred_height(-1);
  const arrow = Math.max(...[view._nextPageArrow, view._prevPageArrow].map((button) => button.get_preferred_width(-1)[0]));
  const [left, right, top, bottom] = ['left', 'right', 'top', 'bottom'].map((side) => grid.get_length(`page-padding-${side}`));
  let found: { icon: number; size: FolderSize } | null = null;
  for (const icon of ICON_SIZES) {
    for (const item of items) item.icon.setIconSize(icon);
    const size = folderSize({
      count: items.length, columnsPerPage, rowsPerPage, columnSpacing, rowSpacing, arrow, dots,
      item: Math.max(...items.flatMap((item) => item.get_preferred_size().slice(0, 2))),
      marginX: left + right, marginY: top + bottom, header: { width: headerWidth, height: headerHeight },
    });
    found = { icon, size: {
      grid: size.grid,
      width: Math.min(size.width + node.get_horizontal_padding(), limit[0]),
      height: Math.min(size.height + node.get_vertical_padding(), limit[1]),
    } };
    if (size.grid <= limit[0] && size.height <= limit[1]) break;
  }
  return found;
}

const isPaged = ({ _orderedItems: items, _grid: { layout_manager: layout } }: any): boolean => items.length > layout.columns_per_page * layout.rows_per_page;

/** Back to the folder of GNOME. */
function release({ _viewBox: panel, _view: view }: any): void {
  panel.remove_all_transitions();
  panel.set_size(-1, -1);
  delete view._appGridLayout._getIndicatorsWidth;
  Object.assign(view._grid.layout_manager, { fixed_icon_size: -1, page_halign: Clutter.ActorAlign.CENTER, page_valign: Clutter.ActorAlign.CENTER });
  view._grid.queue_relayout();
}
