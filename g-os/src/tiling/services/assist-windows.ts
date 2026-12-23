import type Clutter from 'gi://Clutter';
import type Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import { gioIcon } from 'gnome-extension-framework/ui';
import { canTile } from './window-tiles.ts';

/** A window offered for a free zone, with the size of its surface. */
export interface AssistWindow {
  readonly id: number;
  readonly window: Meta.Window;
  readonly title: string;
  readonly icon: Gio.Icon;
  readonly source: Clutter.Actor;
  readonly width: number;
  readonly height: number;
}

/** The windows of the workspace that can fill a zone, the last used first. */
export function assistWindows(placed: ReadonlySet<Meta.Window>): AssistWindow[] {
  const windows = global.display.get_tab_list(Meta.TabList.NORMAL_ALL, global.workspace_manager.get_active_workspace());
  return windows.filter((window) => canTile(window) && !placed.has(window)).flatMap((window) => {
    const source = window.get_compositor_private() as Meta.WindowActor | null;
    const [width, height] = source?.get_size() ?? [0, 0];
    if (!source || width <= 0 || height <= 0) return [];
    const app = Shell.WindowTracker.get_default().get_window_app(window);
    return [{
      id: window.get_id(), window, source, width, height, title: window.title || app?.get_name() || 'Fenêtre',
      icon: app?.get_icon() ?? gioIcon('application-x-executable-symbolic'),
    }];
  });
}
