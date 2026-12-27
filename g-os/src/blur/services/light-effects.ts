import Gio from 'gi://Gio';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { GameModeService } from '../../core/services/game-mode-service.ts';
import { PowerSupply } from '../../core/services/power-supply.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';

/** The choices of `light-effects`; 1 is the power saver mode alone. */
const NEVER = 0;
const ON_BATTERY = 2;

/** "Couper les flous": tells when the blurs have to be put aside, to save energy or for a game, and when they can come back. */
export class LightEffects {
  private readonly scope = new ResourceScope();
  private readonly profiles = Gio.PowerProfileMonitor.dup_default();
  private power: PowerSupply | null = null;

  constructor(private readonly settings: SettingsService, private readonly games: GameModeService,
    private readonly changed: (light: boolean) => void) {
    this.scope.add(games.light.subscribe(() => this.sync()));
    this.scope.connect(this.profiles, 'notify::power-saver-enabled', () => this.sync());
    this.power = new PowerSupply(this.scope, () => this.sync());
    this.sync();
  }

  sync(): void {
    const choice = this.settings.int('light-effects');
    const onBattery = choice === ON_BATTERY && this.power?.onBattery === true;
    this.changed(this.games.light.get() || choice !== NEVER && (this.profiles.power_saver_enabled || onBattery));
  }

  destroy(): void {
    this.scope.dispose();
  }
}
