import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { mountShellView, appear, disappear, limitPanel, placePanel, ShellModal, addShortcut } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import { settleChildStyles } from '../../common/services/child-styles.ts';
import { rehearsePanel } from '../../common/services/menu-rehearsal.ts';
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
  private readonly modal = new ShellModal();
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
    addShortcut(active, this.settings.settings, BINDING, MODES, () => this.toggle());
    active.add(rehearsePanel(() => {
      const sheet = this.createSheet();
      limitPanel(sheet, this.area());
      return sheet;
    }));
    active.add(() => {
      this.modal.close();
      this.hideGlance();
    });
    if (!this.settings.bool(HOLD)) return;
    const hold = new SuperHold(() => this.showGlance(), () => this.hideGlance());
    active.add(() => hold.dispose());
  }

  private toggle(): void {
    this.hideGlance();
    if (this.modal.isOpen) {
      this.modal.close();
      return;
    }
    const sheet = this.createSheet();
    this.modal.open(sheet);
    syncGalleryBlur(sheet, this.settings);
  }

  /** Returns false where the sheet would be in the way. */
  private showGlance(): boolean {
    if (Main.modalCount > 0 || Main.overview.visible || Main.layoutManager.currentMonitor!.inFullscreen) return false;
    const sheet = this.glance = this.createSheet();
    sheet.reactive = false;
    // As in a `ShellModal`: the sheet has the same styles in both.
    limitPanel(sheet, this.area());
    const layer = new Clutter.Actor();
    layer.add_child(sheet);
    Main.layoutManager.uiGroup.add_child(layer);
    placePanel(sheet, this.area());
    syncGalleryBlur(sheet, this.settings);
    appear(sheet);
    return true;
  }

  private hideGlance(): void {
    const sheet = this.glance;
    this.glance = null;
    if (sheet) disappear(sheet, () => sheet.get_parent()!.destroy());
  }

  private createSheet(): St.Widget {
    const room = Math.floor(this.area().width / (COLUMN_WIDTH + 40));
    const columns = inColumns(readShortcuts(this.settings), Math.min(COLUMNS, room));
    const sheet = mountShellView(ShortcutsSheet, { columns }).view.node as St.Widget;
    settleChildStyles(sheet);
    return sheet;
  }

  private area() {
    return Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
  }
}
