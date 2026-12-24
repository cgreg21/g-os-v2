import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { syncWidgetBlur } from '../../blur/services/widget-blur.ts';
import { placeOnScreen } from '../../common/services/screen-position.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { DockService } from '../../dock/services/dock-service.ts';
import { bubbleMargins } from '../models/bubble-margins.ts';

const STYLE = 'g-os-osd';
const BLUR = 24;

/** The parts of the bubble of GNOME that are dressed. */
interface Bubble extends Clutter.Actor {
  _monitorIndex: number;
  _hbox: St.BoxLayout;
  _level: Clutter.Actor & { value: number };
}

/**
 * "Bulle de volume et de luminosité": gives the look of g-os to the bubble of GNOME, and a place on the screen.
 * GNOME still fills and shows it, so everything that uses it follows: volume, brightness, microphone, g-os itself.
 */
export class OsdService implements Service {
  private readonly scope = new ResourceScope();
  /** The bubbles that are dressed, and what was added to each. */
  private readonly dressed = new Map<Bubble, ResourceScope>();

  constructor(private readonly settings: SettingsService, private readonly dock: DockService) {}

  start(): void {
    this.scope.add(() => this.undress());
    // GNOME makes the bubbles of new screens before this.
    this.scope.connect(Main.layoutManager, 'monitors-changed', () => this.sync());
    this.settings.watch(['osd-custom', 'osd-position', 'osd-percent', 'osd-blur'], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
  }

  private sync(): void {
    this.undress();
    if (this.settings.bool('osd-custom')) for (const bubble of (Main.osdWindowManager as any)._osdWindows) this.dress(bubble);
  }

  private dress(bubble: Bubble): void {
    const scope = new ResourceScope();
    const box = bubble._hbox;
    this.dressed.set(bubble, scope);
    // With the screen it belongs to.
    scope.connect(bubble, 'destroy', () => this.dressed.delete(bubble));

    box.add_style_class_name(STYLE);
    scope.add(() => box.remove_style_class_name(STYLE));
    syncWidgetBlur(box, this.settings.bool('osd-blur'), BLUR);
    scope.add(() => syncWidgetBlur(box, false, 0));

    placeOnScreen(bubble, this.settings.int('osd-position'));
    this.avoidEdges(bubble);
    scope.connect(bubble, 'notify::visible', () => this.avoidEdges(bubble));
    scope.add(() => bubble.set({ x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.END,
      margin_top: 0, margin_right: 0, margin_bottom: 0, margin_left: 0 }));

    if (this.settings.bool('osd-percent')) scope.add(this.addPercent(bubble));
  }

  /** The Dock is asked where it is: it does not always keep its place, as in the overview. */
  private avoidEdges(bubble: Bubble): void {
    const index = bubble._monitorIndex;
    const screen = Main.layoutManager.monitors[index];
    if (screen && bubble.visible) bubble.set(bubbleMargins(screen, Main.layoutManager.getWorkAreaForMonitor(index), this.dock.shownOn(index)));
  }

  private addPercent({ _hbox: box, _level: level }: Bubble): () => void {
    const percent = new St.Label({ style_class: `${STYLE}-percent`, y_align: Clutter.ActorAlign.CENTER });
    box.add_child(percent);
    level.bind_property('visible', percent, 'visible', 2 /* SYNC_CREATE */);
    const show = (): void => { percent.text = `${Math.round(level.value * 100)} %`; };
    const id = level.connect('notify::value', show);
    show();
    return () => {
      level.disconnect(id);
      percent.destroy();
    };
  }

  private undress(): void {
    for (const scope of this.dressed.values()) scope.dispose();
    this.dressed.clear();
  }
}
