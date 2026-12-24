import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { computed, effect, ResourceScope, signal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import type { ClipboardService } from '../../clipboard/services/clipboard-service.ts';
import { readLaunchers, type Launcher } from '../../common/models/launchers.ts';
import { runProgram } from '../../common/services/run-program.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { SmartStackReader, type SmartStackEntry } from '../../dock/services/smart-stacks.ts';
import type { WidgetInstancesService } from '../../widget-system/services/instances-service.ts';
import { launchItems } from '../../widget-system/services/launch-items.ts';
import { SearchList } from '../models/search-list.ts';
import { expressionOf } from '../models/search-text.ts';
import type { SearchActions } from './search-actions.ts';
import { SearchPopup } from './search-popup.ts';
import { applications, calculation, copies, inGnome, launchable, openWindows, recentFiles, settingsPanels, type Answer } from './sources.ts';
import { userFolders } from './user-folders.ts';

const ENABLED = 'enable-spotlight';
/** How far back the recent files go, in days. */
const RECENT_DAYS = 90;

/** The quick search: applications, windows, actions, shortcuts, folders, files, settings, copies and calculations in one window. */
export class SearchService implements Service {
  private readonly popup: SearchPopup;

  constructor(private readonly settings: SettingsService, private readonly clipboard: ClipboardService, private readonly instances: WidgetInstancesService,
    private readonly actions: SearchActions) {
    this.popup = new SearchPopup((panel) => syncGalleryBlur(panel, settings));
  }

  start(): void {}

  stop(): void {
    this.popup.close();
  }

  /** Opens the quick search, or closes it; the search of GNOME when the option is off. */
  toggle(): void {
    if (this.popup.isOpen) this.popup.close();
    else if (this.settings.bool(ENABLED)) this.open();
    else Main.overview.focusSearch();
  }

  /** Everything is read when the window opens, and forgotten with it. */
  private open(): void {
    const scope = new ResourceScope();
    const files = signal<readonly SmartStackEntry[]>([]);
    const answer = signal<Answer | null>(null);
    const leave = () => Main.overview.hide();
    const launchers = this.launchers();
    const shortcuts = launchItems(launchers, leave);
    const folders = signal<readonly Launcher[]>([]);
    const known = new Set(launchers.map(({ target }) => target));
    const places = computed(() => launchItems(folders.get().filter(({ target }) => !known.has(target)), leave));
    const list = new SearchList([
      calculation(() => answer.get(), (text) => St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text)),
      applications(), openWindows(), this.actions.source(), launchable('Raccourcis', () => shortcuts), launchable('Dossiers', () => places.get()),
      recentFiles(() => files.get()), settingsPanels(), copies(this.clipboard), inGnome(),
    ]);
    this.readFiles(scope).then((found) => files.set(found), (error) => {
      if (!scope.disposed) console.error(`g-os: fichiers récents : ${error}`);
    });
    void userFolders().then((found) => { if (!scope.disposed) folders.set(found); });
    scope.add(this.followCalculation(list, (found) => answer.set(found)));
    this.popup.open(list, () => scope.dispose());
  }

  private async readFiles(scope: ResourceScope): Promise<readonly SmartStackEntry[]> {
    const cancellable = new Gio.Cancellable();
    scope.add(() => cancellable.cancel());
    const privacy = new Gio.Settings({ schema_id: 'org.gnome.desktop.privacy' });
    return (await new SmartStackReader({ Gio, GLib, privacy }).read('recent', RECENT_DAYS, cancellable)).files;
  }

  /** What the shortcuts widgets open, once each. */
  private launchers(): Launcher[] {
    const all = this.instances.instances.get().filter(({ widget }) => widget === 'shortcuts')
      .flatMap(({ config }) => readLaunchers(config['launchers'])).filter(({ kind }) => kind !== 'app');
    return [...new Map(all.map((launcher) => [launcher.target, launcher])).values()];
  }

  /** Asks GNOME Calculator at each change. The last result stays until the next one, so that the lines do not jump. */
  private followCalculation(list: SearchList, show: (answer: Answer | null) => void): () => void {
    let running: Gio.Cancellable | null = null;
    const stop = effect(() => {
      const expression = expressionOf(list.query.get());
      running?.cancel();
      running = null;
      if (!expression) return show(null);
      const cancellable = running = new Gio.Cancellable();
      const done = (answer: Answer | null) => { if (!cancellable.is_cancelled()) show(answer); };
      // An unfinished calculation, or no GNOME Calculator: there is nothing to show.
      runProgram(['gnome-calculator', '--solve', expression], cancellable)
        .then((output) => done(output.trim() ? { expression, value: output.trim() } : null), () => done(null));
    });
    return () => {
      stop();
      running?.cancel();
    };
  }
}
