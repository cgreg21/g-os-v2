import Gio from 'gi://Gio';
import type { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { gioIcon } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { CONCENTRATION } from '../../concentration/models/concentration.ts';
import type { DesktopToggleService } from '../../core/services/desktop-toggle-service.ts';
import { toggleLayoutEditing } from '../../core/services/layout-menu.ts';
import type { LayoutService } from '../../core/services/layout-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { MiniWindowService } from '../../mini-window/services/mini-window-service.ts';
import type { PanelDataService } from '../../panel/services/panel-data-service.ts';
import { momentText } from '../../reminders/models/reminder-list.ts';
import { readReminder } from '../../reminders/models/reminder-text.ts';
import type { RemindersService } from '../../reminders/services/reminders-service.ts';
import type { ScreenToolsService } from '../../screen-tools/services/screen-tools-service.ts';
import { readLayouts, SAVED_LAYOUTS } from '../../tiling/models/window-layouts.ts';
import type { TilingService } from '../../tiling/services/tiling-service.ts';
import type { SearchResult, SearchSource } from '../models/search-list.ts';
import { matching } from '../models/search-text.ts';
import { lengthText, reminderSentence, timerMinutes } from '../models/typed-actions.ts';

interface Action {
  readonly title: string;
  readonly icon: string;
  /** Other words that find it. */
  readonly words?: string;
  readonly run: () => void;
}

const ALARM = 'alarm-symbolic';
/** The timers offered without a length, in minutes. */
const TIMERS = [5, 10, 25];

const resultOf = ({ title, icon, run }: Action, detail = ''): SearchResult => ({ key: title, title, detail, icon: gioIcon(icon), symbolic: true, run });

/** What the search can do, besides opening things: what g-os and GNOME already offer elsewhere. */
export class SearchActions implements Service {
  constructor(
    private readonly extension: Extension, private readonly settings: SettingsService, private readonly layout: LayoutService,
    private readonly desktop: DesktopToggleService, private readonly screenTools: ScreenToolsService, private readonly reminders: RemindersService,
    private readonly miniWindow: MiniWindowService, private readonly tiling: TilingService, private readonly data: PanelDataService,
  ) {}

  start(): void {}

  stop(): void {}

  /** The actions as they are when the search opens. */
  source(): SearchSource {
    const actions = this.named();
    (SystemActions.getDefault() as any).forceUpdate();
    return {
      title: 'Actions', limit: 5,
      find: (words, query) => {
        const typed = [...this.timer(query), ...this.reminder(query)];
        const known = matching(actions, words, ({ title, words: others = '' }) => `${title} ${others}`).map((action) => resultOf(action));
        return [...typed, ...known.filter(({ key }) => !typed.some((result) => result.key === key)), ...this.session(query)];
      },
    };
  }

  private timer(query: string): SearchResult[] {
    const minutes = timerMinutes(query);
    return minutes ? [resultOf(this.timerOf(minutes))] : [];
  }

  private timerOf(minutes: number): Action {
    const title = `Minuteur de ${lengthText(minutes)}`;
    return { title, icon: ALARM, run: () => {
      this.data.utility.startTimer(minutes);
      (Main.osdWindowManager as any).showOne(Main.layoutManager.currentMonitor!.index, Gio.ThemedIcon.new(ALARM), title);
    } };
  }

  private reminder(query: string): SearchResult[] {
    const sentence = reminderSentence(query);
    if (!sentence) return [];
    const [now, icon] = [new Date(), ALARM];
    const found = readReminder(sentence, now);
    return [found ? resultOf({ title: `Rappel : ${found.text}`, icon, run: () => this.reminders.add(found) }, momentText(found, now))
      : resultOf({ title: `Rappel : ${sentence}`, icon, run: () => this.reminders.writeFrom(sentence) }, 'Quand ?')];
  }

  private named(): Action[] {
    const { settings, desktop, layout, miniWindow, reminders, screenTools, tiling, data: { utility } } = this;
    const concentration = settings.bool(CONCENTRATION);
    const { running, paused } = utility.timer;
    return [
      { title: concentration ? 'Arrêter le mode concentration' : 'Activer le mode concentration', icon: 'notifications-disabled-symbolic', words: 'ne pas deranger notifications',
        run: () => settings.setBool(CONCENTRATION, !concentration) },
      ...(running ? [{ title: 'Mettre le minuteur en pause', icon: 'media-playback-pause-symbolic', run: () => utility.pauseTimer() }] : []),
      ...(paused ? [{ title: 'Reprendre le minuteur', icon: 'media-playback-start-symbolic', run: () => utility.resumeTimer() }] : []),
      ...(running || paused ? [{ title: 'Annuler le minuteur', icon: 'edit-clear-symbolic', words: 'arreter', run: () => utility.cancelTimer() }] : TIMERS.map((minutes) => this.timerOf(minutes))),
      { title: 'Rappels', icon: ALARM, run: () => reminders.toggle() },
      ...(tiling.enabled ? [
        ...readLayouts(settings.string(SAVED_LAYOUTS)).map((saved) => ({ title: `Disposition « ${saved.name} »`, icon: 'view-grid-symbolic', words: 'fenetres', run: () => tiling.openLayout(saved) })),
        { title: 'Dispositions de fenêtres', icon: 'view-grid-symbolic', run: () => tiling.toggleLayouts() }] : []),
      { title: desktop.actionName(), icon: 'user-desktop-symbolic', words: 'reduire tout', run: () => desktop.toggle() },
      ...(miniWindow.active || miniWindow.candidate() ? [{ title: miniWindow.active ? 'Fermer la mini-fenêtre' : 'Réduire en mini-fenêtre', icon: 'view-restore-symbolic', run: () => miniWindow.toggle() }] : []),
      { title: 'Copier une couleur de l’écran', icon: 'color-select-symbolic', words: 'pipette', run: () => screenTools.take('color') },
      { title: 'Copier un texte de l’écran', icon: 'edit-copy-symbolic', words: 'ocr', run: () => screenTools.take('text') },
      { title: layout.editing.get() ? 'Terminer la modification' : 'Modifier la disposition', icon: 'document-edit-symbolic', words: 'personnaliser widgets', run: () => toggleLayoutEditing(layout) },
      { title: 'Préférences de g-os', icon: 'preferences-other-symbolic', words: 'reglages', run: () => { this.extension.openPreferences(); } },
    ];
  }

  /** Lock, suspend, log out, power off, take a screenshot…: GNOME knows which are allowed, and asks before it closes the session. */
  private session(query: string): SearchResult[] {
    const system = SystemActions.getDefault() as any;
    if (!query) return [];
    return (system.getMatchingActions(query.split(/\s+/)) as string[]).map((id) => resultOf({ title: system.getName(id), icon: system.getIconName(id), run: () => {
      Main.overview.hide();
      system.activateAction(id);
    } }));
  }
}
