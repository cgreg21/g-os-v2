import Gio from 'gi://Gio';
import { ResourceScope, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { StatusNotifierHost } from './status-notifier.ts';
import { BackgroundAppsMonitor } from './background-apps.ts';
import { GameModeMonitor } from './game-mode.ts';
import { DbusMenuRegistrar } from './menu-registrar.ts';

/**
 * Session sources of the panel items, shared by the panels of every monitor: application indicators
 * (StatusNotifierItem), applications running in the background, GameMode, and the D-Bus menu registrar of the
 * global menu. Each change bumps a revision signal; the panels then refresh their icons.
 */
export class TrayService implements Service {
  private readonly scope = new ResourceScope();
  private readonly trayRevision = signal(0);
  private readonly backgroundRevision = signal(0);
  private readonly gameModeRevision = signal(0);
  private readonly registrarSignal = signal<DbusMenuRegistrar | null>(null);
  readonly tray: ReadonlySignal<number> = this.trayRevision;
  readonly background: ReadonlySignal<number> = this.backgroundRevision;
  readonly gameMode: ReadonlySignal<number> = this.gameModeRevision;
  /** Present while the global menu reads application menus over D-Bus. */
  readonly registrar: ReadonlySignal<DbusMenuRegistrar | null> = this.registrarSignal;
  host!: StatusNotifierHost;
  backgroundApps!: BackgroundAppsMonitor;
  gameModeMonitor!: GameModeMonitor;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    const bump = (revision: typeof this.trayRevision) => () => revision.set(revision.get() + 1);
    this.host = new StatusNotifierHost({ onChanged: bump(this.trayRevision) });
    this.backgroundApps = new BackgroundAppsMonitor({ onChanged: bump(this.backgroundRevision) });
    this.gameModeMonitor = new GameModeMonitor(Gio, bump(this.gameModeRevision));
    for (const source of [this.host, this.backgroundApps, this.gameModeMonitor]) {
      source.start();
      this.scope.add(() => source.destroy());
    }
    this.settings.watch(['global-menu-enabled', 'global-menu-dbus-enabled'], () => this.syncRegistrar(), this.scope);
    this.syncRegistrar();
    this.scope.add(() => {
      this.registrarSignal.get()?.destroy();
      this.registrarSignal.set(null);
    });
  }

  stop(): void {
    this.scope.dispose();
  }

  private syncRegistrar(): void {
    const wanted = this.settings.bool('global-menu-enabled') && this.settings.bool('global-menu-dbus-enabled');
    const current = this.registrarSignal.get();
    if (wanted === Boolean(current)) return;
    current?.destroy();
    let registrar: DbusMenuRegistrar | null = null;
    if (wanted) {
      registrar = new DbusMenuRegistrar();
      registrar.start();
    }
    this.registrarSignal.set(registrar);
  }
}
