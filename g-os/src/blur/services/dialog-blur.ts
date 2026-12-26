import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ModalDialog, State } from 'resource:///org/gnome/shell/ui/modalDialog.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { RoundedBackdrop } from '../../core/services/rounded-backdrop.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { createBackdrop } from '../components/backdrop.ts';

/** As long as GNOME takes to show or hide a dialog. */
const FADE = 100;

/**
 * Blurs the screen behind the dialogs of GNOME that darken it: password, shutdown, command, new network… (`dialog-blur`,
 * `dialog-blur-radius`). One layer for all of them, under the lowest one. It is not in the dialog: while this fades, it is
 * painted in a picture of its own, where nothing is behind it. GNOME stops g-os on the lock screen.
 */
export class DialogBlur {
  private readonly scope = new ResourceScope();
  private readonly dialogs = new Map<ModalDialog, ResourceScope>();
  private layer: St.Widget | null = null;
  /** A dialog that closes says so several times: the layer only starts to fade at the first one. */
  private leaving = false;
  private readonly group = Main.layoutManager.modalDialogGroup;

  constructor(private readonly settings: SettingsService) {
    this.scope.connect(this.group, 'child-added', (_group: unknown, child: unknown) => this.watch(child));
    for (const child of this.group.get_children()) this.watch(child);
    this.sync();
  }

  sync(): void {
    const lowest = this.settings.bool('dialog-blur') ? this.group.get_children().find((child) => this.isShown(child)) : undefined;
    if (!lowest) return this.hide();
    const layer = this.layer ?? this.createLayer();
    this.leaving = false;
    this.group.set_child_below_sibling(layer, lowest);
    const blur = layer.get_effects()[0] as RoundedBackdrop;
    blur.blurRadius = this.settings.int('dialog-blur-radius');
    blur.queue_repaint();
    layer.remove_all_transitions();
    layer.ease({ opacity: 255, duration: FADE, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
  }

  destroy(): void {
    this.scope.dispose();
    for (const scope of this.dialogs.values()) scope.dispose();
    this.dialogs.clear();
    this.layer?.destroy();
    this.layer = null;
  }

  private watch(child: unknown): void {
    if (!(child instanceof ModalDialog)) return;
    const scope = new ResourceScope();
    this.dialogs.set(child, scope);
    scope.connect(child, 'notify::state', () => this.sync());
    scope.connect(child, 'destroy', () => {
      this.dialogs.delete(child);
      this.sync();
    });
  }

  /** A dialog that lets the Shell be used does not darken it either. */
  private isShown(child: unknown): boolean {
    return child instanceof ModalDialog && this.dialogs.has(child) && Boolean((child as any)._lightbox)
      && child.state !== State.CLOSED && child.state !== State.CLOSING;
  }

  private createLayer(): St.Widget {
    const layer = this.layer = createBackdrop({ name: 'g-os-dialog-blur' });
    layer.opacity = 0;
    layer.add_constraint(new Clutter.BindConstraint({ source: global.stage, coordinate: Clutter.BindCoordinate.ALL }));
    layer.add_effect(new RoundedBackdrop());
    this.group.add_child(layer);
    return layer;
  }

  private hide(): void {
    const { layer } = this;
    if (!layer || this.leaving) return;
    this.leaving = true;
    layer.remove_all_transitions();
    layer.ease({ opacity: 0, duration: FADE, mode: Clutter.AnimationMode.EASE_OUT_QUAD, onComplete: () => {
      layer.destroy();
      this.layer = null;
    } });
  }
}
