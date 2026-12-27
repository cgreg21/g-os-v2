import { ResourceScope } from 'gnome-extension-framework/runtime';
import { accentColor, onAccentColor } from '../../common/services/accent-color.ts';
import { parseCustomColor } from '../../common/services/custom-color.ts';
import { glassLook, PLAIN_GLASS, TINT } from '../../core/models/glass-look.ts';
import { setGlassLook } from '../../core/services/backdrop-registry.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { Rgb } from '../../wallpaper/models/backdrop.ts';
import type { BackdropService } from '../../wallpaper/services/backdrop-service.ts';

/** The tint, the light, the grain and the rim of every blur of g-os (`glass-*`). */
export class GlassStyle {
  private readonly scope = new ResourceScope();
  /** What follows the source of the tint, for as long as it is this one. */
  private source = new ResourceScope();
  private choice: number | null = null;
  private wallpaper: Rgb | null = null;

  constructor(private readonly settings: SettingsService, private readonly backdrop: BackdropService) {
    settings.watch((key) => key.startsWith('glass-'), () => this.sync(), this.scope);
    this.sync();
  }

  destroy(): void {
    this.scope.dispose();
    this.source.dispose();
    setGlassLook(PLAIN_GLASS);
  }

  private sync(): void {
    const choice = this.settings.int('glass-tint');
    if (choice !== this.choice) this.follow(choice);
    this.apply();
  }

  private follow(choice: number): void {
    this.choice = choice;
    this.source.dispose();
    const source = this.source = new ResourceScope();
    if (choice === TINT.ACCENT) source.add(onAccentColor(() => this.apply()));
    if (choice !== TINT.WALLPAPER) return;
    let alive = true;
    let turn = 0;
    const read = async () => {
      const mine = ++turn;
      const color = await this.backdrop.mainColor();
      if (!alive || mine !== turn) return;
      this.wallpaper = color;
      this.apply();
    };
    source.add(() => { alive = false; });
    source.add(this.backdrop.watch(() => void read()));
    void read();
  }

  private apply(): void {
    const { settings } = this;
    const chosen = parseCustomColor(settings.string('glass-tint-color'));
    const strength = settings.int('glass-tint-strength');
    setGlassLook(glassLook({
      // The colour chosen by hand has a transparency of its own.
      strength: this.choice === TINT.CHOSEN && chosen ? strength * chosen.alpha / 255 : strength,
      brightness: settings.int('glass-brightness'), saturation: settings.int('glass-saturation'), grain: settings.int('glass-grain'),
    }, this.tint(chosen), settings.bool('glass-liquid') ? {
      strength: settings.int('glass-liquid-strength') / 100, width: settings.int('glass-liquid-width'), shine: settings.int('glass-liquid-shine') / 100,
      blur: settings.int('glass-liquid-blur') / 100,
    } : null));
  }

  private tint(chosen: { red: number; green: number; blue: number } | null): Rgb | null {
    if (this.choice === TINT.WALLPAPER) return this.wallpaper;
    const color = this.choice === TINT.ACCENT ? accentColor() : this.choice === TINT.CHOSEN ? chosen : null;
    return color && [color.red, color.green, color.blue];
  }
}
