import { ResourceScope, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { GameModeService } from '../../core/services/game-mode-service.ts';
import { StatusNotifierHost } from './status-notifier.ts';
import { BackgroundAppsMonitor } from './background-apps.ts';

/**
 * Session sources of the panel items, shared by the panels of every monitor: application indicators
 * (StatusNotifierItem), applications running in the background and GameMode. Each change bumps a revision signal; the panels then refresh their icons.
 */
export class TrayService implements Service {
  private readonly scope = new ResourceScope();
  private readonly trayRevision = signal(0);
  private readonly backgroundRevision = signal(0);
  readonly tray: ReadonlySignal<number> = this.trayRevision;
  readonly background: ReadonlySignal<number> = this.backgroundRevision;
  /** How many games asked for GameMode. */
  readonly gameMode: ReadonlySignal<number>;
  host!: StatusNotifierHost;
  backgroundApps!: BackgroundAppsMonitor;

  constructor(games: GameModeService) {
    this.gameMode = games.count;
  }

  start(): void {
    const bump = (revision: typeof this.trayRevision) => () => revision.set(revision.get() + 1);
    this.host = new StatusNotifierHost({ onChanged: bump(this.trayRevision) });
    this.backgroundApps = new BackgroundAppsMonitor({ onChanged: bump(this.backgroundRevision) });
    for (const source of [this.host, this.backgroundApps]) {
      source.start();
      this.scope.add(() => source.destroy());
    }
  }

  stop(): void {
    this.scope.dispose();
  }
}
