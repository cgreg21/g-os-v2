import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';
import { ResourceScope, signal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { APP_RULES, readRules, wantedNow, type AppRule } from '../../common/models/app-rules.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { SleepInhibitor } from '../../core/services/sleep-inhibitor.ts';
import { showOnWorkspace } from '../../core/services/window-workspace.ts';
import { isAppStream } from '../../panel/models/app-volumes.ts';
import { originOf } from '../../panel/services/app-volumes.ts';
import { appOf } from '../../core/services/window-app.ts';
import type { HandyWindowService } from '../../handy-window/services/handy-window-service.ts';
import type { TilingService } from '../../tiling/services/tiling-service.ts';

/** A rule stays on for this time after its moment, so that a glance at another window does not stop it. */
const GRACE = 3000;
/** Some players set their own volume just after they start: the one of the rule is given again after this time. */
const PLAYER = 300;

/** Applies the rules of the applications: concentration, no sleep, workspace and volume. */
export class AppRulesService implements Service {
  /** Whether a rule asks for the concentration mode, which has its own service. */
  readonly concentration = signal(false);
  private readonly scope = new ResourceScope();
  /** What runs only while there are rules. */
  private active = new ResourceScope();
  private readonly inhibitor = new SleepInhibitor((error) => console.warn('g-os: app rules:', error));
  private rules: readonly AppRule[] = [];
  private awake = false;
  /** The last application in front: the panel, the Dock and the overview do not count. */
  private front: string | null = null;
  /** The applications whose volume was set, or that were already open: it is only set once, and can then be changed. */
  private started = new Set<string>();

  constructor(private readonly settings: SettingsService, private readonly tiling: TilingService,
    private readonly handy: HandyWindowService) {}

  start(): void {
    this.settings.watch([APP_RULES], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.active.dispose();
    this.apply({ concentration: false, awake: false });
  }

  /** The workspace the windows of an application open on; 0 without any. */
  workspaceOf(app: string): number {
    return this.rules.find((rule) => rule.app === app)?.workspace ?? 0;
  }

  private sync(): void {
    this.active.dispose();
    const active = this.active = new ResourceScope();
    this.rules = readRules(this.settings.string(APP_RULES));
    if (this.rules.length === 0) {
      this.apply({ concentration: false, awake: false });
      return;
    }
    const tasks = createGLibTaskScheduler();
    active.add(() => tasks.destroy());
    const check = () => {
      const wanted = this.wanted();
      const [concentration, awake] = [this.concentration.get(), this.awake];
      // A rule starts at once, and stops a little later.
      this.apply({ concentration: concentration || wanted.concentration, awake: awake || wanted.awake });
      if (this.concentration.get() === wanted.concentration && this.awake === wanted.awake) tasks.cancel('stop');
      else tasks.timeout('stop', GRACE, () => this.apply(this.wanted()));
    };
    const apps = Shell.AppSystem.get_default();
    this.started = new Set(apps.get_running().map((app) => app.get_id()));
    active.connect(apps, 'app-state-changed', (_system: unknown, app: unknown) => {
      const { state } = app as Shell.App;
      if (state === Shell.AppState.STOPPED) this.started.delete((app as Shell.App).get_id());
      check();
    });
    active.connect(global.display, 'notify::focus-window', check);
    active.connect(global.display, 'in-fullscreen-changed', check);
    active.connect(global.window_manager, 'map', (_manager: unknown, actor: unknown) => {
      const window = (actor as Meta.WindowActor).meta_window;
      const app = window && window.window_type === Meta.WindowType.NORMAL && !window.skip_taskbar && !window.get_transient_for() ? appOf(window) : null;
      const workspace = app && !this.tiling.awaits(app) && !this.handy.awaits(app) ? this.workspaceOf(app) : 0;
      // The window is only given the keyboard after this signal.
      if (window && workspace > 0) tasks.idleOnce(`move-${window.get_id()}`, () => window.get_compositor_private() && showOnWorkspace(window, workspace));
    });
    const mixer = Volume.getMixerControl();
    active.connect(mixer, 'stream-added', (_control: unknown, id: unknown) => {
      const stream = mixer.lookup_stream_id(id as number);
      const volume = stream && mixer.get_sink_inputs().includes(stream) && isAppStream(stream) ? this.firstVolume(originOf(stream).key) : -1;
      if (volume < 0) return;
      const set = () => {
        const playing = mixer.lookup_stream_id(id as number);
        playing?.set_volume(Math.round(mixer.get_vol_max_norm() * volume / 100));
        playing?.push_volume();
        playing?.change_is_muted(volume === 0);
      };
      set();
      tasks.timeout(`volume-${id}`, PLAYER, set);
    });
    // The rules may have changed: what they no longer ask for stops at once.
    this.apply(this.wanted());
  }

  private wanted(): { concentration: boolean; awake: boolean } {
    const running = Shell.AppSystem.get_default().get_running();
    const focused = global.display.focus_window;
    const open = new Set(running.map((app) => app.get_id()));
    if (focused) this.front = appOf(focused);
    const fullscreen = running.filter((app) => app.get_windows().some((window) => window.fullscreen && !window.minimized
      && global.display.get_monitor_in_fullscreen(window.get_monitor()) && window.located_on_workspace(global.workspace_manager.get_active_workspace())));
    return wantedNow(this.rules, {
      open, front: this.front && open.has(this.front) ? this.front : null, fullscreen: new Set(fullscreen.map((app) => app.get_id())),
    });
  }

  private apply({ concentration, awake }: { concentration: boolean; awake: boolean }): void {
    this.concentration.set(concentration);
    if (awake === this.awake) return;
    this.awake = awake;
    if (awake) this.inhibitor.hold('Règle d’une application').catch((error) => console.warn('g-os: app rules:', error));
    else this.inhibitor.release();
  }

  /** The volume an application starts with; -1 without any, or once it was given. */
  private firstVolume(app: string): number {
    const volume = this.rules.find((rule) => rule.app === app)?.volume ?? -1;
    if (volume < 0 || this.started.has(app)) return -1;
    this.started.add(app);
    return volume;
  }
}
