import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, effect } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { readSnippets } from '../../common/models/snippets.ts';
import { PICKED_COLORS } from '../../common/models/colors.ts';
import type { RemindersService } from '../../reminders/services/reminders-service.ts';
import { ClipboardHistory } from '../models/clipboard-history.ts';
import { copyEntry, pasteSoon } from './clipboard-paste.ts';
import { ClipboardPopup } from './clipboard-popup.ts';
import { ClipboardReader } from './clipboard-reader.ts';
import { bindClipboardShortcut } from './clipboard-shortcut.ts';

const ENABLED = 'clipboard-enabled';
const BINDING = 'clipboard-history';
const SIZE = 'clipboard-size';
const PASTE = 'clipboard-paste';
const SNIPPETS = 'clipboard-snippets';

/** Outside the service: locking the screen stops the extension, but must not lose the copies. Never written to disk. */
const history = new ClipboardHistory();

/** The history of the clipboard: keeps the copied texts and images, and shows them with a shortcut. */
export class ClipboardService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();

  constructor(private readonly settings: SettingsService, private readonly reminders: RemindersService) {}

  start(): void {
    this.settings.watch([ENABLED, BINDING], () => this.sync(), this.scope);
    this.settings.watch([SIZE], () => history.trim(this.settings.int(SIZE)), this.scope);
    this.settings.watch([SNIPPETS, PICKED_COLORS], () => this.read(), this.scope);
    this.read();
    // The list removes and adds some too. Nothing is written when it only shows what was read.
    this.scope.add(effect(() => this.settings.setString(SNIPPETS, JSON.stringify(history.snippets()))));
    this.scope.add(effect(() => this.settings.setStrv(PICKED_COLORS, history.colors())));
    this.sync();
  }

  private read(): void {
    history.snippets.set(readSnippets(this.settings.string(SNIPPETS)));
    history.colors.set(this.settings.strv(PICKED_COLORS));
  }

  stop(): void {
    this.scope.dispose();
    this.active.dispose();
    if (Main.sessionMode.currentMode !== 'unlock-dialog') this.forget();
  }

  private forget(): void {
    history.entries.set([]);
  }

  private sync(): void {
    this.active.dispose();
    this.active = new ResourceScope();
    if (!this.settings.bool(ENABLED)) {
      this.forget();
      return;
    }
    const reader = new ClipboardReader((copy) => history.add(copy, this.settings.int(SIZE)));
    this.active.add(() => reader.dispose());
    let cancelPaste = () => {};
    this.active.add(() => cancelPaste());
    const popup = new ClipboardPopup(history, (entry) => {
      copyEntry(entry);
      cancelPaste();
      if (this.settings.bool(PASTE)) cancelPaste = pasteSoon();
    }, (entry) => this.reminders.writeFrom(entry.text), (panel) => syncGalleryBlur(panel, this.settings));
    this.active.add(() => popup.close());
    this.active.add(bindClipboardShortcut(BINDING, this.settings.settings, () => popup.toggle()));
  }
}
