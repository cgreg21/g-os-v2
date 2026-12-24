import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { gioIcon } from 'gnome-extension-framework/ui';
import { previewText, type ClipboardEntry } from '../../clipboard/models/clipboard-history.ts';
import type { ClipboardService } from '../../clipboard/services/clipboard-service.ts';
import type { Launcher } from '../../common/models/launchers.ts';
import { activateApp, lookupApp, openLocation } from '../../core/services/apps.ts';
import type { SmartStackEntry } from '../../dock/services/smart-stacks.ts';
import { launchItems } from '../../widget-system/services/launch-items.ts';
import type { SearchResult, SearchSource } from '../models/search-list.ts';
import { matching } from '../models/search-text.ts';

/** The panels of GNOME Settings are launchers that the menu of the applications hides. */
const SETTINGS_PANEL = /^gnome-.+-panel\.desktop$/;
/** Nearly every copy holds any given letter. */
const COPY_LETTERS = 2;

const appResult = (app: Shell.App, detail: string): SearchResult =>
  ({ key: app.get_id(), title: app.get_name(), detail, icon: app.get_icon(), run: () => { activateApp(app.get_id()); } });

/** The applications GNOME finds, by name or by keyword, the most used first among equals. */
function findApps(query: string, accepts: (id: string, app: Shell.App) => boolean): Shell.App[] {
  const usage = Shell.AppUsage.get_default();
  return (Shell.AppSystem.search(query) as string[][]).flatMap((group) => group
    .filter((id) => { const app = lookupApp(id); return app && accepts(id, app); })
    .sort((a, b) => usage.compare(a, b))).map((id) => lookupApp(id)!);
}

/** Without a word, the ones that are used the most. */
export const applications = (): SearchSource => ({
  title: 'Applications', limit: 5,
  find: (_words, query) => (query ? findApps(query, (_id, app) => app.get_app_info()?.should_show() ?? false)
    : (Shell.AppUsage.get_default().get_most_used() as Shell.App[]).filter((app) => app.get_app_info()?.should_show()))
    .map((app) => appResult(app, '')),
});

export const settingsPanels = (): SearchSource => ({
  title: 'Réglages', limit: 3,
  find: (_words, query) => (query ? findApps(query, (id) => SETTINGS_PANEL.test(id)) : [])
    .map((app) => ({ ...appResult(app, 'Paramètres'), symbolic: true })),
});

/** The windows as they are when the search opens. */
export function openWindows(): SearchSource {
  const tracker = Shell.WindowTracker.get_default();
  const windows = global.display.get_tab_list(Meta.TabList.NORMAL_ALL, null)
    .map((window) => ({ window, title: window.get_title() ?? '', app: tracker.get_window_app(window) }));
  return {
    title: 'Fenêtres ouvertes', limit: 4,
    find: (words) => matching(windows, words, ({ title, app }) => `${title} ${app?.get_name() ?? ''}`).map(({ window, title, app }) => ({
      key: String(window.get_id()), title: title || (app?.get_name() ?? ''), detail: app?.get_name() ?? '',
      icon: app?.get_icon() ?? gioIcon('application-x-executable'), run: () => Main.activateWindow(window),
    })),
  };
}

/** The folders, the sites and the commands of the shortcuts widgets; their applications are found among the others. */
export const shortcuts = (launchers: readonly Launcher[]): SearchSource => {
  const items = launchItems(launchers, () => Main.overview.hide());
  return {
    title: 'Raccourcis', limit: 4,
    find: (words) => matching(items, words, ({ name }) => name).map(({ key, name, gicon, run }) => ({ key, title: name, detail: '', icon: gicon, run })),
  };
};

/** Without a word, the last ones. `files` is read again at each search: they arrive once the window is open. */
export const recentFiles = (files: () => readonly SmartStackEntry[]): SearchSource => ({
  title: 'Fichiers récents', limit: 4,
  find: (words) => (words.length ? matching(files(), words, ({ name }) => name) : files()).map(({ name, uri, icon }) => ({
    key: uri, title: name, detail: Gio.File.new_for_uri(uri).get_parent()?.get_basename() ?? '', icon: icon ?? gioIcon('text-x-generic'),
    run: () => {
      Main.overview.hide();
      openLocation(uri);
    },
  })),
});

const isImage = ({ image }: ClipboardEntry): boolean => image !== null;

export const copies = (clipboard: ClipboardService): SearchSource => ({
  title: 'Presse-papiers', limit: 3,
  find: (words, query) => (query.length < COPY_LETTERS ? [] : matching(clipboard.kept().filter((entry) => !isImage(entry)), words,
    ({ title, text }) => `${title} ${text}`)).map((entry, index) => ({
    key: String(index), title: entry.title || previewText(entry.text).split('\n')[0]!, detail: '',
    icon: gioIcon('edit-paste-symbolic'), symbolic: true, run: () => clipboard.use(entry),
  })),
});

/** What was calculated, and its result. */
export interface Answer {
  readonly expression: string;
  readonly value: string;
}

export const calculation = (answer: () => Answer | null, copy: (text: string) => void): SearchSource => ({
  title: 'Calcul', limit: 1, place: 'first',
  find: () => {
    const found = answer();
    return found ? [{ key: 'answer', title: found.value, detail: `${found.expression} =`, icon: gioIcon('accessories-calculator-symbolic'), symbolic: true, run: () => copy(found.value) }] : [];
  },
});

/** The rest is for GNOME: files that are not recent, contacts, clocks… */
export const inGnome = (): SearchSource => ({
  title: '', limit: 1, place: 'last',
  find: (_words, query) => (query ? [{
    key: 'gnome', title: `Chercher « ${query} » dans GNOME`, detail: '', icon: gioIcon('system-search-symbolic'), symbolic: true,
    run: () => {
      Main.overview.focusSearch();
      Main.overview.searchEntry.text = query;
    },
  }] : []),
});
