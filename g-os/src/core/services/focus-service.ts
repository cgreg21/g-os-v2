import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import { ResourceScope, connectGObjectSignal, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';

export interface Focus {
  /** Focused window, null on the desktop. */
  readonly window: Meta.Window | null;
  readonly app: Shell.App | null;
  /** Name shown in the panel: the application, or "Bureau". */
  readonly appName: string;
}

/** The focused window and its application, followed by the panel title, the global menu and the Dock. */
export class FocusService implements Service {
  private readonly current = signal<Focus>({ window: null, app: null, appName: 'Bureau' });
  private readonly scope = new ResourceScope();
  readonly focus: ReadonlySignal<Focus> = this.current;

  start(): void {
    connectGObjectSignal(global.display, 'notify::focus-window', () => this.refresh(), this.scope);
    this.refresh();
  }

  stop(): void {
    this.scope.dispose();
  }

  private refresh(): void {
    const focused = global.display.focus_window;
    const window = focused && focused.get_window_type() !== Meta.WindowType.DESKTOP ? focused : null;
    const app = window ? Shell.WindowTracker.get_default().get_window_app(window) : null;
    this.current.set({ window, app, appName: app?.get_name() ?? 'Bureau' });
  }
}
