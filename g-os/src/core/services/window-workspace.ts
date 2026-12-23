import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

/** Moves a window that has just opened to a workspace, by its number, and shows it if the window has the keyboard. */
export function showOnWorkspace(window: Meta.Window, number: number): void {
  const manager = global.workspace_manager;
  const current = manager.get_active_workspace();
  // Opened on another workspace, it was sent there by the user.
  if (window.is_on_all_workspaces() || window.get_workspace() !== current) return;
  const workspace = manager.get_workspace_by_index(Math.min(number, manager.n_workspaces) - 1)!;
  // GNOME removes the workspaces left empty, but those with a name: from one to another, nothing would change.
  const alone = [current, workspace].every((one) => !(one as any)._keepAliveId && one.list_windows().every((other) => other === window || other.is_on_all_workspaces()));
  if (workspace === current || (alone && Meta.prefs_get_dynamic_workspaces())) return;
  // The overview holds the keyboard while it is shown.
  const focused = window.has_focus() || Main.overview.visible;
  window.change_workspace(workspace);
  if (focused) workspace.activate_with_focus(window, global.get_current_time());
}
