import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { addShortcut } from 'gnome-extension-framework/ui';
import { foldableIds, wholeLayout } from '../../panel/models/panel-fold.ts';
import type { Service } from '../../app/service.ts';
import { inPeriod } from '../../common/models/day-time.ts';
import { CONCENTRATION } from '../models/concentration.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { AppRulesService } from '../../app-rules/services/app-rules-service.ts';
import type { WorkspacesService } from '../../workspaces/services/workspaces-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { PanelDataService } from '../../panel/services/panel-data-service.ts';

const BINDING = 'concentration-toggle';
const SCHEDULED = 'concentration-scheduled';
const FROM = 'concentration-from';
const TO = 'concentration-to';
const WEEKDAYS = 'concentration-weekdays';
const POMODORO = 'concentration-pomodoro';
/** What the hours, the Pomodoro, the rules of the applications and the workspace asked for last: the mode only follows them when they change, so a choice made by hand stays. */
const AUTOMATIC = 'concentration-automatic';
/** What the mode turned off itself, to be given back at its end. */
const UNDO = 'concentration-undo';
const COLLAPSED = 'panel-collapsed';
const BANNERS = 'show-banners';

/** The concentration mode: no notifications, no badges on the Dock, and a folded bar. */
export class ConcentrationService implements Service {
  private readonly scope = new ResourceScope();
  /** While the workspace turns the mode on or off. */
  private entering = false;
  private readonly notifications = new Gio.Settings({ schema_id: 'org.gnome.desktop.notifications' });

  constructor(private readonly settings: SettingsService, private readonly clock: ClockService, private readonly data: PanelDataService,
    private readonly rules: AppRulesService, private readonly workspaces: WorkspacesService) {}

  start(): void {
    const { settings, scope } = this;
    settings.watch([CONCENTRATION], () => {
      this.sync();
      // The popup of the workspaces says it, at the same place.
      if (this.entering) return;
      const active = settings.bool(CONCENTRATION);
      (Main.osdWindowManager as any).showAll(Gio.ThemedIcon.new(active ? 'notifications-disabled-symbolic' : 'preferences-system-notifications-symbolic'),
        active ? 'Mode concentration' : 'Fin du mode concentration');
    }, scope);
    settings.watch([SCHEDULED, FROM, TO, WEEKDAYS, POMODORO], () => this.follow(), scope);
    scope.connect(this.clock.time!, 'notify::clock', () => this.follow());
    scope.add(this.data.utility.subscribe(() => this.follow()));
    scope.add(this.rules.concentration.subscribe(() => this.follow()));
    scope.add(this.workspaces.concentration.subscribe(() => {
      this.entering = true;
      this.follow();
      this.entering = false;
    }));
    addShortcut(scope, settings.settings, BINDING, Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
      () => settings.setBool(CONCENTRATION, !settings.bool(CONCENTRATION)));
    this.sync();
    this.follow();
  }

  stop(): void {
    this.scope.dispose();
    // Without g-os, nothing else would turn the notifications on again.
    if (Main.sessionMode.currentMode !== 'unlock-dialog') this.giveBack();
  }

  private follow(): void {
    const { settings } = this;
    const { phase, running } = this.data.utility.timer;
    const wanted = (settings.bool(SCHEDULED) && inPeriod(new Date(), settings.int(FROM), settings.int(TO), settings.bool(WEEKDAYS)))
      || (settings.bool(POMODORO) && phase === 'work' && running) || this.rules.concentration.get() || this.workspaces.concentration.get();
    if (wanted === settings.bool(AUTOMATIC)) return;
    settings.setBool(AUTOMATIC, wanted);
    settings.setBool(CONCENTRATION, wanted);
  }

  private sync(): void {
    const { settings, notifications } = this;
    if (!settings.bool(CONCENTRATION)) {
      this.giveBack();
      return;
    }
    if (settings.strv(UNDO).length > 0) return;
    const undo: string[] = [];
    if (notifications.get_boolean(BANNERS)) undo.push(BANNERS);
    if (!settings.bool(COLLAPSED) && foldableIds(wholeLayout(settings.strv('panel-layout'))).length > 0) undo.push(COLLAPSED);
    // Written first: whatever happens next, what was changed is known.
    settings.setStrv(UNDO, undo);
    if (undo.includes(BANNERS)) notifications.set_boolean(BANNERS, false);
    if (undo.includes(COLLAPSED)) settings.setBool(COLLAPSED, true);
  }

  private giveBack(): void {
    const undo = this.settings.strv(UNDO);
    if (undo.includes(BANNERS)) this.notifications.set_boolean(BANNERS, true);
    if (undo.includes(COLLAPSED)) this.settings.setBool(COLLAPSED, false);
    this.settings.setStrv(UNDO, []);
  }
}
