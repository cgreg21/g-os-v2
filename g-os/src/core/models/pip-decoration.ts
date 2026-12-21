import Meta from 'gi://Meta';
import St from 'gi://St';
import { ResourceScope, connectGObjectSignal } from 'gnome-extension-framework/runtime';
import { pipCornerRadius, pipShadowStyle, type PipLook } from './pip-window.ts';
import { PipCornerEffect } from './pip-corner-effect.ts';

const EFFECT_NAME = 'g-os-pip-corners';

/**
 * The rounded corners and drop shadow of one Firefox PiP window. The shadow is a sibling placed just below the
 * window actor, and both follow the actor's geometry, visibility and minimized state until `destroy`.
 */
export class PipDecoration {
  private readonly scope = new ResourceScope();
  private readonly shadow = new St.Widget({ name: 'g-os-pip-shadow', reactive: false, visible: false });
  private readonly effect = new PipCornerEffect();
  private look: PipLook | null = null;
  private corners = false;
  private destroyed = false;

  constructor(private readonly actor: Meta.WindowActor, private readonly window: Meta.Window) {
    actor.get_parent()?.insert_child_below(this.shadow, actor);
    for (const signal of ['notify::visible', 'notify::position', 'notify::size'])
      connectGObjectSignal(actor, signal, () => this.render(), this.scope);
    connectGObjectSignal(window, 'notify::minimized', () => this.render(), this.scope);
  }

  update(look: PipLook): void {
    this.look = look;
    this.render();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scope.dispose();
    if (this.corners) this.actor.remove_effect(this.effect);
    this.corners = false;
    this.shadow.destroy();
  }

  private render(): void {
    const { look, destroyed } = this;
    if (destroyed || !look) return;
    const { actor } = this;
    const width = actor.get_width();
    const height = actor.get_height();
    const radius = pipCornerRadius(look.radius, width, height);

    if (look.roundCorners) {
      this.effect.set_uniform_value('pip_width', width);
      this.effect.set_uniform_value('pip_height', height);
      this.effect.set_uniform_value('pip_radius', radius);
      if (!this.corners) {
        actor.add_effect_with_name(EFFECT_NAME, this.effect);
        this.corners = true;
      }
    } else if (this.corners) {
      actor.remove_effect(this.effect);
      this.corners = false;
    }

    const parent = actor.get_parent();
    if (look.shadow && parent) {
      this.shadow.set_style(pipShadowStyle(look.shadowStrength, radius));
      this.shadow.set_position(actor.get_x(), actor.get_y());
      this.shadow.set_size(width, height);
      parent.set_child_below_sibling(this.shadow, actor);
      this.shadow.visible = actor.visible && !this.window.minimized;
    } else {
      this.shadow.visible = false;
    }
  }
}
