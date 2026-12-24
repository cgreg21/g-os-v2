import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { PickPixel, SelectArea } from 'resource:///org/gnome/shell/ui/screenshot.js';
import { ResourceScope, errorMessage } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { hexColor, PICKED_COLORS, withColor } from '../../common/models/colors.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { readScreenText, textReader } from './screen-text.ts';

const COLOR = 'color-picker';
const TEXT = 'screen-text';
const MODES = Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW;

/** What GNOME shows over the screen while the user aims at something. */
interface Aim { readonly _grabHelper: { grabbed: boolean; ungrab(): void } }

/** Two shortcuts that take something from the screen: a colour, and a text that cannot be selected. */
export class ScreenToolsService implements Service {
  private readonly scope = new ResourceScope();
  private aim: Aim | null = null;
  private reading: Gio.Cancellable | null = null;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    const { scope } = this;
    for (const [name, taken] of [[COLOR, 'color'], [TEXT, 'text']] as const) {
      Main.wm.addKeybinding(name, this.settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, MODES, () => this.take(taken));
      scope.add(() => Main.wm.removeKeybinding(name));
    }
    scope.add(() => {
      if (this.aim?._grabHelper.grabbed) this.aim._grabHelper.ungrab();
      this.reading?.cancel();
    });
  }

  stop(): void {
    this.scope.dispose();
  }

  /** Lets the user aim at a colour or at a text, and copies it. */
  take(what: 'color' | 'text'): void {
    if (this.aim) return;
    (what === 'color' ? this.pickColor() : this.copyText()).catch((error) => Main.notifyError('Outils d’écran', errorMessage(error)));
  }

  /** Waits for the user to aim; null when they gave up. */
  private async aimed<T>(aim: unknown, result: Promise<T>): Promise<T | null> {
    this.aim = aim as Aim;
    try {
      return await result;
    } catch {
      return null;
    } finally {
      this.aim = null;
    }
  }

  private async pickColor(): Promise<void> {
    const picker = new PickPixel(new Shell.Screenshot());
    const color = await this.aimed(picker, picker.pickAsync());
    if (!color) return;
    const text = hexColor(color.red, color.green, color.blue);
    this.settings.setStrv(PICKED_COLORS, withColor(this.settings.strv(PICKED_COLORS), text));
    this.copy(text, 'color-select-symbolic', `${text} copié`);
  }

  private async copyText(): Promise<void> {
    if (!textReader()) {
      Main.notify('Copier le texte à l’écran', 'Il faut Tesseract : sudo dnf install tesseract tesseract-langpack-fra');
      return;
    }
    const select = new SelectArea();
    const area = await this.aimed(select, select.selectAsync());
    if (!area) return;
    this.reading?.cancel();
    const reading = this.reading = new Gio.Cancellable();
    const text = await readScreenText(area, reading);
    if (reading.is_cancelled()) return;
    if (text) this.copy(text, 'edit-copy-symbolic', 'Texte copié');
    else this.tell('edit-find-symbolic', 'Aucun texte reconnu');
  }

  private copy(text: string, icon: string, message: string): void {
    St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text);
    this.tell(icon, message);
  }

  /** On the screen in use, and even when notifications are off. */
  private tell(icon: string, message: string): void {
    (Main.osdWindowManager as any).showOne(Main.layoutManager.currentMonitor!.index, Gio.ThemedIcon.new(icon), message);
  }
}
