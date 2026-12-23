import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { appear, disappear } from './motion.ts';

/**
 * Shows a panel above everything. It holds the keyboard and the pointer while it is open; Escape or a press elsewhere
 * closes it.
 */
export class ModalLayer {
  private layer: St.Widget | null = null;
  private grab: Clutter.Grab | null = null;

  /** `key` gets every key before the panel, and tells whether it used it. */
  constructor(private readonly key: (event: Clutter.Event) => boolean) {}

  get isOpen(): boolean {
    return this.layer !== null;
  }

  /** Opens a panel that already has its place. */
  open(panel: St.Widget): void {
    this.close();
    const layer = new St.Widget({ reactive: true, width: global.stage.width, height: global.stage.height });
    layer.add_child(panel);
    Main.layoutManager.uiGroup.add_child(layer);
    this.grab = Main.pushModal(layer, { actionMode: Shell.ActionMode.POPUP });
    this.layer = layer;
    layer.connect('captured-event', (_layer, event) => this.handle(event, panel));
    appear(panel);
  }

  close(): void {
    const { layer, grab } = this;
    if (!layer || !grab) return;
    this.layer = null;
    this.grab = null;
    Main.popModal(grab);
    layer.reactive = false;
    disappear(layer, () => layer.destroy());
  }

  private handle(event: Clutter.Event, panel: Clutter.Actor): boolean {
    const type = event.type();
    if (type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.TOUCH_BEGIN) {
      const target = global.stage.get_event_actor(event);
      if (target && panel.contains(target)) return Clutter.EVENT_PROPAGATE;
      this.close();
      return Clutter.EVENT_STOP;
    }
    if (type !== Clutter.EventType.KEY_PRESS) return Clutter.EVENT_PROPAGATE;
    if (event.get_key_symbol() !== Clutter.KEY_Escape) return this.key(event);
    this.close();
    return Clutter.EVENT_STOP;
  }
}
