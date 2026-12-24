import Gio from 'gi://Gio';
import { computed, ResourceScope, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { GameModeMonitor } from './game-mode.ts';
import type { SettingsService } from './settings-service.ts';

const OPTION = 'game-mode-light';

/** The games that asked for GameMode, and whether g-os leaves them the computer (`game-mode-light`). */
export class GameModeService implements Service {
  private readonly scope = new ResourceScope();
  private readonly games = signal(0);
  private readonly wanted = signal(false);
  readonly count: ReadonlySignal<number> = this.games;
  /** True during a game: no blur, and nothing that can wait. */
  readonly light: ReadonlySignal<boolean> = computed(() => this.wanted.get() && this.games.get() > 0);

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    const monitor = new GameModeMonitor(Gio, () => this.games.set(monitor.clientCount()));
    monitor.start();
    this.scope.add(() => monitor.destroy());
    const sync = () => this.wanted.set(this.settings.bool(OPTION));
    this.settings.watch([OPTION], sync, this.scope);
    sync();
  }

  stop(): void {
    this.scope.dispose();
    this.games.set(0);
  }
}
