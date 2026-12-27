import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { getKeyboardManager } from 'resource:///org/gnome/shell/misc/keyboardManager.js';
import * as InputSources from 'resource:///org/gnome/shell/ui/status/keyboard.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { keyboardOf, layoutFor, readKeyboards, rememberKeyboards, type Keyboard, type KeyboardLayouts } from '../models/keyboards.ts';
import { deviceFacts } from './device-facts.ts';

const LAYOUTS = 'keyboard-layouts';
const KNOWN = 'keyboards-known';

/** The switcher of GNOME chooses once Super is up, which comes as a change of state of the keys. */
const { KEY_PRESS, KEY_RELEASE, KEY_STATE } = Clutter.EventType as any;
const KEY_EVENTS = [KEY_PRESS, KEY_RELEASE, KEY_STATE];

const nameOf = ({ type, id }: any): string => `${type}:${id}`;

/**
 * "Une disposition par clavier" (`keyboard-auto`): GNOME has one layout for all the keyboards. Here each one keeps the
 * layout last chosen with it, and gets it back as soon as it is used. The Shell only names the keyboard once a key is
 * down: that first key still has the former layout.
 */
export class KeyboardLayoutsService implements Service {
  private scope = new ResourceScope();
  private choices = new ResourceScope();
  private readonly manager = (InputSources as any).getInputSourceManager();
  private readonly gnome = new Gio.Settings({ schema_id: 'org.gnome.desktop.input-sources' });
  private keyboards = new WeakMap<object, { keyboard: Keyboard | null }>();
  /** The keyboard typed on last. */
  private current: Keyboard | null = null;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    const seat = this.seat;
    this.listen(global.backend, 'last-device-changed', (_backend, device) => this.use(this.identify(device)));
    this.listen(seat, 'device-added', () => this.remember());
    this.listen(seat, 'device-removed', () => this.leave());
    this.listen(this.manager, 'sources-changed', () => this.followChoices());
    this.settings.watch(['keyboard-auto', LAYOUTS], () => {
      if (this.current) this.use(this.current);
    }, this.scope);
    this.followChoices();
    this.remember();
  }

  /** The keyboard in use is kept: the session may only be locked. */
  stop(): void {
    this.choices.dispose();
    this.choices = new ResourceScope();
    this.scope.dispose();
    this.scope = new ResourceScope();
  }

  /** These objects live as long as the Shell and have no `destroy` signal, which `ResourceScope.connect` waits for. */
  private listen(object: any, name: string, callback: (...args: any[]) => void, scope = this.scope): void {
    const id = object.connect(name, callback);
    scope.add(() => object.disconnect(id));
  }

  private get seat(): any { return (global.stage as any).context.get_backend().get_default_seat(); }
  private get sources(): any[] { return Object.values(this.manager.inputSources); }
  private get layouts(): KeyboardLayouts { return this.settings.settings.get_value(LAYOUTS).deepUnpack() as KeyboardLayouts; }

  /** GNOME can also keep a layout for each window: the two would fight. */
  private get active(): boolean { return this.settings.bool('keyboard-auto') && !this.gnome.get_boolean('per-window'); }

  private identify(device: any): Keyboard | null {
    if (!device) return null;
    let entry = this.keyboards.get(device);
    if (!entry) {
      const facts = deviceFacts(device);
      entry = { keyboard: facts && keyboardOf(facts) };
      this.keyboards.set(device, entry);
    }
    return entry.keyboard;
  }

  private connected(): Keyboard[] {
    return rememberKeyboards([], this.seat.list_devices().map((device: any) => this.identify(device)).filter(Boolean));
  }

  /** The preferences offer the keyboards met until now. */
  private remember(): void {
    const known = readKeyboards(this.settings.string(KNOWN));
    this.settings.setString(KNOWN, JSON.stringify(rememberKeyboards(known, this.connected())));
  }

  private use(keyboard: Keyboard | null): void {
    if (!keyboard) return;
    const { layouts, sources } = this;
    const layout = layoutFor(keyboard, layouts, sources.map(nameOf));
    // A mouse that says it is a keyboard has been moved.
    if (keyboard.pointer && !layout) return;
    this.current = keyboard;
    if (!this.active || !layout || getKeyboardManager().isLocked()) return;
    const { currentSource } = this.manager;
    if (!currentSource || nameOf(currentSource) !== layout) sources.find((source) => nameOf(source) === layout)?.activate(false);
  }

  /** The keyboard in use is unplugged: when only one is left, it is the next one. */
  private leave(): void {
    const keyboards = this.connected().filter(({ pointer }) => !pointer);
    if (this.current && keyboards.length === 1 && keyboards[0]!.id !== this.current.id) this.use(keyboards[0]!);
  }

  private followChoices(): void {
    this.choices.dispose();
    this.choices = new ResourceScope();
    for (const source of this.sources) {
      this.listen(source, 'activate', (_source, byUser) => {
        if (byUser && this.active) this.learn(nameOf(source));
      }, this.choices);
    }
  }

  /** The user has chosen a layout: with a key, it is for the keyboard of that key; with the mouse, for the last one used. */
  private learn(layout: string): void {
    const event = Clutter.get_current_event() as any;
    const typed = KEY_EVENTS.includes(event?.type()) ? this.identify(event.get_source_device()) : null;
    const keyboards = this.connected().filter(({ pointer }) => !pointer);
    const keyboard = typed ?? this.current ?? (keyboards.length === 1 ? keyboards[0]! : null);
    if (!keyboard) return;
    this.current = keyboard;
    const { settings } = this.settings;
    if (this.layouts[keyboard.id] !== layout && settings.is_writable(LAYOUTS))
      settings.set_value(LAYOUTS, new GLib.Variant('a{ss}', { ...this.layouts, [keyboard.id]: layout }));
  }
}
