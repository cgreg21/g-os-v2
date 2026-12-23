import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import { ModalLayer } from '../../common/services/modal-layer.ts';
import { appear, disappear } from '../../common/services/motion.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { COLUMN_WIDTH, ShortcutsSheet } from '../components/shortcuts-sheet.ts';
import { inColumns } from '../models/shortcut-list.ts';
import { readShortcuts } from './read-shortcuts.ts';
import { SuperHold } from './super-hold.ts';

const ENABLED = 'shortcuts-help-enabled';
const HOLD = 'shortcuts-help-hold';
const BINDING = 'shortcuts-help';
const MODES = Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP;
/** The most columns, when the screen has room for them. */
const COLUMNS = 3;

/** Shows the shortcuts in use: as long as Super is held, or until the next click when the shortcut is pressed. */
export class ShortcutsHelpService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();
  private readonly layer = new ModalLayer(() => false);
  /** The sheet shown while Super is held. It takes neither the keyboard nor the pointer. */
  private glance: St.Widget | null = null;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch([ENABLED, HOLD], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.active.dispose();
  }

  private sync(): void {
    this.active.dispose();
    const active = this.active = new ResourceScope();
    if (!this.settings.bool(ENABLED)) return;
    Main.wm.addKeybinding(BINDING, this.settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, MODES, () => this.toggle());
    active.add(() => {
      Main.wm.removeKeybinding(BINDING);
      this.layer.close();
      this.hideGlance();
    });
    if (!this.settings.bool(HOLD)) return;
    const hold = new SuperHold(() => this.showGlance(), () => this.hideGlance());
    active.add(() => hold.dispose());
  }

  private toggle(): void {
    this.hideGlance();
    if (this.layer.isOpen) {
      this.layer.close();
      return;
    }
    const sheet = this.createSheet();
    this.layer.open(sheet);
    this.place(sheet);
  }

  /** Returns false where the sheet would be in the way. */
  private showGlance(): boolean {
    if (Main.modalCount > 0 || Main.overview.visible || Main.layoutManager.currentMonitor!.inFullscreen) return false;
    const sheet = this.glance = this.createSheet();
    sheet.reactive = false;
    Main.layoutManager.uiGroup.add_child(sheet);
    this.place(sheet);
    appear(sheet);
    return true;
  }

  private hideGlance(): void {
    const sheet = this.glance;
    this.glance = null;
    if (sheet) disappear(sheet, () => sheet.destroy());
  }

  private createSheet(): St.Widget {
    const room = Math.floor(this.area().width / (COLUMN_WIDTH + 40));
    const columns = inColumns(readShortcuts(this.settings), Math.min(COLUMNS, room));
    return mountShellView(ShortcutsSheet, { columns }).view.node as St.Widget;
  }

  private area() {
    return Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
  }

  /** In the middle of the screen in use. The size is known once the theme applies to the sheet. */
  private place(sheet: St.Widget): void {
    const area = this.area();
    const [, , width, height] = sheet.get_preferred_size();
    sheet.set_position(Math.round(area.x + (area.width - width!) / 2), Math.round(area.y + Math.max(0, (area.height - height!) / 2)));
    syncGalleryBlur(sheet, this.settings);
  }
}
