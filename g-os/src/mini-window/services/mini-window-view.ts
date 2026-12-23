import Clutter from 'gi://Clutter';
import type Meta from 'gi://Meta';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import { disappear } from '../../common/services/motion.ts';
import { PipCornerEffect } from '../../core/models/pip-corner-effect.ts';
import type { PipRect } from '../../core/models/pip-window.ts';
import { MiniWindow } from '../components/mini-window.ts';
import { miniLayout, MiniWindowState } from '../models/mini-window.ts';

const FLY_MS = 260;
const RADIUS = 10;

/** Nothing when the animations are turned off. */
const animationTime = (): number => St.Settings.get().enable_animations ? FLY_MS : 0;

interface Actions {
  /** A click: back to the window. */
  readonly back: () => void;
  readonly close: () => void;
  /** The view was dragged there, on the stage. */
  readonly dropped: (view: PipRect) => void;
  /** The wheel asks for a larger view, or a smaller one, by so many steps. */
  readonly resized: (steps: number) => void;
}

/** The small view of one window, above the others. The copy it holds is what keeps a minimized window drawing. */
export class MiniWindowView {
  private readonly scope = new ResourceScope();
  private readonly state = new MiniWindowState();
  private readonly actor: St.Widget;
  private readonly corners = new PipCornerEffect();

  constructor(readonly window: Meta.Window, private readonly actions: Actions) {
    const view = mountShellView(MiniWindow, { state: this.state, source: window.get_compositor_private() as Meta.WindowActor });
    this.actor = view.view.node as St.Widget;
    view.instance.closed.subscribe(() => actions.close());
    view.refs<{ screen: St.Widget }>().screen.add_effect(this.corners);
    const named = () => this.state.title.set(window.title ?? '');
    this.scope.connect(window, 'notify::title', named);
    named();
    this.watchPointer();
    Main.layoutManager.addTopChrome(this.actor);
  }

  /** Gives its size to the view, and its place with `position`, without a move. */
  place(size: number, position: (view: { width: number; height: number }) => { x: number; y: number }): void {
    const layout = miniLayout(this.window.get_frame_rect(), this.window.get_buffer_rect(), size);
    this.state.layout.set(layout);
    this.corners.setShape(layout.width, layout.height, RADIUS);
    const { x, y } = position(layout);
    this.actor.set_position(x, y);
  }

  /** From the place of the window to its own. */
  flyIn(): void {
    this.actor.set({ ...this.overWindow() });
    this.settle();
  }

  /** Glides from where it was dropped to its place. */
  glideFrom(from: PipRect): void {
    this.actor.set({ translationX: from.x - this.actor.x, translationY: from.y - this.actor.y });
    this.settle();
  }

  /** Back to the place of the window, then `done`. */
  flyOut(done: () => void): void {
    this.actor.reactive = false;
    this.move(this.overWindow(), done);
  }

  /** Fades out of the way, and back. */
  setShown(shown: boolean): void {
    const { actor } = this;
    actor.reactive = shown;
    actor.show();
    actor.ease({ opacity: shown ? 255 : 0, duration: animationTime(), mode: Clutter.AnimationMode.EASE_OUT_QUAD, onComplete: () => { actor.visible = shown; } });
  }

  /** Leaves the screen: at once, or with a fade. */
  destroy(fade = false): void {
    this.scope.dispose();
    this.actor.reactive = false;
    if (fade) disappear(this.actor, () => this.actor.destroy());
    else this.actor.destroy();
  }

  private settle(): void {
    this.move({ translationX: 0, translationY: 0, scaleX: 1, scaleY: 1 });
  }

  private move(to: Partial<Clutter.Actor.ConstructorProps>, done?: () => void): void {
    this.actor.ease({ ...to, duration: animationTime(), mode: Clutter.AnimationMode.EASE_OUT_CUBIC, ...done && { onComplete: done } });
  }

  private overWindow() {
    const { x, y, width, height } = this.window.get_frame_rect();
    const layout = this.state.layout();
    return { translationX: x - this.actor.x, translationY: y - this.actor.y, scaleX: width / layout.width, scaleY: height / layout.height };
  }

  private watchPointer(): void {
    const { actor, actions } = this;
    const click = new Clutter.ClickGesture();
    click.connect('recognize', () => actions.back());
    const pan = new Clutter.PanGesture();
    pan.connect('pan-update', () => {
      const delta = pan.get_accumulated_delta_abs();
      actor.set({ translationX: delta.get_x(), translationY: delta.get_y() });
    });
    pan.connect('end', () => {
      const { x, y, translationX, translationY, width, height } = actor;
      actions.dropped({ x: x + translationX, y: y + translationY, width, height });
    });
    pan.connect('cancel', () => this.settle());
    actor.add_action(click);
    actor.add_action(pan);
    actor.connect('scroll-event', (_actor, event) => {
      // A step of the wheel comes twice: smooth and not, one of them being made from the other.
      if (event.get_flags() & Clutter.EventFlags.FLAG_POINTER_EMULATED) return Clutter.EVENT_STOP;
      const direction = event.get_scroll_direction();
      if (direction === Clutter.ScrollDirection.UP) actions.resized(1);
      else if (direction === Clutter.ScrollDirection.DOWN) actions.resized(-1);
      else if (direction === Clutter.ScrollDirection.SMOOTH) actions.resized(-event.get_scroll_delta()[1]);
      return Clutter.EVENT_STOP;
    });
  }
}
