import { ResourceScope, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { AccessibilityBus } from './accessibility-menus.ts';
import type { GlobalMenuSources } from './global-menu.ts';
import { DbusMenuRegistrar } from './menu-registrar.ts';
import { MenubarHider } from './menubar-hider.ts';

const ENABLED = 'global-menu-enabled';
const DBUS = 'global-menu-dbus-enabled';
const WINDOWS = 'global-menu-read-windows';
const COMPOSED = 'global-menu-composed';
const HIDDEN = 'global-menu-hide-in-window';

/** Where the bars of every screen read the menus of applications, and the bars hidden in the windows meanwhile. */
export class GlobalMenuService implements Service {
  private readonly scope = new ResourceScope();
  private readonly current = signal<GlobalMenuSources | null>(null);
  private readonly hider: MenubarHider;
  /** Null while the global menu is off. */
  readonly sources: ReadonlySignal<GlobalMenuSources | null> = this.current;

  constructor(private readonly settings: SettingsService) {
    this.hider = new MenubarHider(settings);
  }

  start(): void {
    this.settings.watch([ENABLED, DBUS, WINDOWS, COMPOSED], () => this.sync(), this.scope);
    this.settings.watch([ENABLED, WINDOWS, HIDDEN], () => this.syncHidden(), this.scope);
    this.sync();
    this.syncHidden();
  }

  stop(): void {
    this.scope.dispose();
    this.replace(null);
    this.hider.stop();
  }

  private sync(): void {
    const { settings } = this;
    const previous = this.current.get();
    if (!settings.bool(ENABLED)) {
      this.replace(null);
      return;
    }
    // What is kept is not started again: applications registered their menus once.
    let registrar = settings.bool(DBUS) ? previous?.registrar ?? null : null;
    if (settings.bool(DBUS) && !registrar) {
      registrar = new DbusMenuRegistrar();
      registrar.start();
    }
    const accessibility = settings.bool(WINDOWS) ? previous?.accessibility ?? new AccessibilityBus() : null;
    this.replace({ registrar, accessibility, composed: settings.bool(COMPOSED) });
  }

  /** Only what is shown in the bar is hidden in the windows. */
  private syncHidden(): void {
    this.hider.sync([ENABLED, WINDOWS, HIDDEN].every((key) => this.settings.bool(key)));
  }

  private replace(next: GlobalMenuSources | null): void {
    const previous = this.current.get();
    this.current.set(next);
    if (previous?.registrar !== next?.registrar) previous?.registrar?.destroy();
    if (previous?.accessibility !== next?.accessibility) previous?.accessibility?.destroy();
  }
}
