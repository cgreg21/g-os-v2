import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { confirm, knownFar, merge, readLinks, type Merged } from '../models/icloud-merge.ts';
import { ICLOUD, ICLOUD_FOLDER, ICLOUD_STATE, needsUser, stateText, waitAfter } from '../models/icloud-state.ts';
import { readReminders } from '../models/reminder-list.ts';
import { BridgeRefusal, IcloudBridge } from './icloud-bridge.ts';

const REMINDERS = 'reminders';
const LINKS = 'reminders-icloud-links';
/** Several reminders answered in a row are sent together. */
const PAUSE = 4000;

/**
 * The reminders of g-os and those of the list "g-os" of iCloud are the same ones (`reminders-icloud`). They meet every
 * few minutes, and shortly after one changes here. Apart from RemindersService: both only share the settings.
 */
export class IcloudRemindersService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  private readonly folder = GLib.build_filenamev([GLib.get_user_data_dir(), ...ICLOUD_FOLDER]);
  private readonly network = Gio.NetworkMonitor.get_default();
  private bridge: IcloudBridge | null = null;
  /** Something changed here during an exchange. */
  private again = false;
  /** The reminders are being written by this service. */
  private writing = false;
  private failures = 0;
  /** The minutes left before the next exchange. */
  private wait = 0;

  constructor(private readonly extension: Extension, private readonly settings: SettingsService, private readonly clock: ClockService) {}

  start(): void {
    this.settings.watch([ICLOUD], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.rest();
    this.tasks.destroy();
  }

  private sync(): void {
    this.rest();
    if (!this.settings.bool(ICLOUD)) return;
    const { active } = this;
    // The clock tells every minute, and when the computer wakes up.
    active.connect(this.clock.time!, 'notify::clock', () => {
      if (--this.wait <= 0) this.exchange();
    });
    this.settings.watch([REMINDERS], () => {
      if (!this.writing) this.soon();
    }, active);
    // The user has just signed in, in a terminal.
    const account = Gio.File.new_for_path(GLib.build_filenamev([this.folder, 'account'])).monitor_file(Gio.FileMonitorFlags.WATCH_MOVES, null);
    const signed = account.connect('changed', () => {
      this.settings.setString(ICLOUD_STATE, '');
      this.failures = 0;
      this.soon();
    });
    const online = (this.network as any).connect('network-changed', (_network: unknown, available: boolean) => {
      if (available && this.failures) this.soon();
    });
    active.add(() => {
      account.disconnect(signed);
      account.cancel();
      this.network.disconnect(online);
    });
    this.soon();
  }

  private rest(): void {
    this.active.dispose();
    this.active = new ResourceScope();
    this.tasks.cancel('soon');
    this.bridge?.end();
    this.bridge = null;
    this.again = false;
  }

  private soon(): void {
    if (this.bridge) this.again = true;
    else this.tasks.timeout('soon', PAUSE, () => this.exchange());
  }

  private exchange(): void {
    this.wait = waitAfter(this.failures);
    if (this.bridge || needsUser(this.settings.string(ICLOUD_STATE)) || !this.network.get_network_available()) return;
    const python = GLib.build_filenamev([this.folder, 'venv', 'bin', 'python']);
    // Not signed in yet.
    if (![python, GLib.build_filenamev([this.folder, 'account'])].every((path) => GLib.file_test(path, GLib.FileTest.EXISTS))) return;
    this.tasks.cancel('soon');
    try {
      this.bridge = new IcloudBridge(python, `${this.extension.path}/icloud/icloud.py`, this.folder);
    } catch (error) {
      this.ended('failed', error);
      return;
    }
    void this.talk(this.bridge);
  }

  private async talk(bridge: IcloudBridge): Promise<void> {
    let state = 'connected';
    let failure: unknown = null;
    try {
      const snapshot = await bridge.read(knownFar(this.reminders, this.links));
      // The option was turned off, or the screen locked, in the meantime.
      if (this.bridge !== bridge) return;
      const merged = merge(this.reminders, this.links, snapshot, new Date());
      this.write(merged);
      const results = await bridge.write(merged.changes);
      if (this.bridge !== bridge) return;
      this.write(confirm(this.reminders, this.links, merged.changes, results));
      state = results.find(({ error }) => error)?.error ?? state;
    } catch (error) {
      if (this.bridge !== bridge) return;
      failure = error instanceof BridgeRefusal ? null : error;
      state = error instanceof BridgeRefusal ? error.message : 'failed';
    } finally {
      bridge.close();
    }
    this.bridge = null;
    this.ended(state, failure);
  }

  private ended(state: string, failure: unknown = null): void {
    if (failure) console.error('g-os: icloud-reminders:', failure);
    this.failures = state === 'connected' || state === 'list' ? 0 : this.failures + 1;
    this.wait = waitAfter(this.failures);
    if (needsUser(state) && this.settings.string(ICLOUD_STATE) !== state) Main.notify('Rappels iCloud', stateText(state));
    this.settings.setString(ICLOUD_STATE, state);
    if (this.again && state === 'connected') this.soon();
    this.again = false;
  }

  private get reminders() { return readReminders(this.settings.string(REMINDERS)); }
  private get links() { return readLinks(this.settings.string(LINKS)); }

  /** The reminders first: a link left without its reminder would mean that it was answered here. */
  private write({ reminders, links }: Omit<Merged, 'changes'>): void {
    this.writing = true;
    this.settings.setString(REMINDERS, JSON.stringify(reminders));
    this.settings.setString(LINKS, JSON.stringify(links));
    this.writing = false;
  }
}
