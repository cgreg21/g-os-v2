import type Meta from 'gi://Meta';
import Shell from 'gi://Shell';

/** The desktop file of the application of a window; null when it has none, and could not be opened again. */
export function appOf(window: Meta.Window): string | null {
  const app = Shell.WindowTracker.get_default().get_window_app(window);
  return app && !app.is_window_backed() ? app.get_id() : null;
}
