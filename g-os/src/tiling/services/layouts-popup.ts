import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import { ensureActorVisibleInScrollView } from 'resource:///org/gnome/shell/misc/animationUtils.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { effect } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import { WORKSPACE_NAMES, readWorkspaces } from '../../common/models/workspace-names.ts';
import { ModalLayer } from '../../common/services/modal-layer.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { LayoutsView } from '../components/layouts-view.ts';
import { LayoutsState } from '../models/layouts-state.ts';
import { readLayouts, withLayout, type WindowLayout } from '../models/window-layouts.ts';
import { connectedScreens } from './connected-screens.ts';
import { appIcon, currentLayout } from './layout-windows.ts';

export const SAVED = 'tiling-saved-layouts';
const WIDTH = 840;
const COLUMNS = 3;
/** The padding and the border of the panel. */
const PADDING = 19;
/** The key above the letters that stands for 1, whatever the keyboard writes with it. */
const FIRST_DIGIT = 10;

/** The saved layouts, in the middle of the screen in use. */
export class LayoutsPopup {
  private readonly layer = new ModalLayer((event) => this.key(event));
  private state: LayoutsState | null = null;
  private name: St.Entry | null = null;

  constructor(
    private readonly settings: SettingsService,
    private readonly picked: (layout: WindowLayout) => void,
    private readonly decorate: (actor: St.Widget) => void,
  ) {}

  toggle(): void {
    if (this.layer.isOpen) this.close();
    else this.open();
  }

  close(): void {
    this.layer.close();
  }

  private open(): void {
    const layouts = readLayouts(this.settings.string(SAVED));
    const area = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
    const width = Math.min(WIDTH, area.width);
    const state = this.state = new LayoutsState(layouts, width - 2 * PADDING, COLUMNS, connectedScreens(), (changed) => this.write(changed));
    const view = mountShellView(LayoutsView, { state, width, named: readWorkspaces(this.settings.string(WORKSPACE_NAMES)), suggestion: currentLayout('')?.name ?? '', iconOf: appIcon });
    view.instance.picked.subscribe((layout) => this.pick(layout));
    view.instance.saved.subscribe(() => this.save());
    const panel = view.view.node as St.BoxLayout;
    this.layer.open(panel);
    const height = Math.min(panel.get_preferred_height(width)[1]!, area.height);
    panel.height = height;
    panel.set_position(Math.round(area.x + (area.width - width) / 2), Math.round(area.y + (area.height - height) / 2));
    this.decorate(panel);
    const { name, scroll } = view.refs<{ name: St.Entry; scroll: St.ScrollView }>();
    this.name = name;
    if (layouts.length === 0) name.grab_key_focus();
    view.onDestroy(effect(() => {
      const card = view.instance.selectedCard();
      if (card?.has_allocation()) ensureActorVisibleInScrollView(scroll, card);
    }));
  }

  private write(layouts: readonly WindowLayout[]): void {
    this.settings.setString(SAVED, JSON.stringify(layouts));
  }

  private save(): void {
    const layout = currentLayout(this.name!.text);
    if (!layout) return;
    this.close();
    this.write(withLayout(readLayouts(this.settings.string(SAVED)), layout));
    Main.notify('Disposition enregistrée', layout.name);
  }

  private pick(layout: WindowLayout): void {
    this.close();
    this.picked(layout);
  }

  private key(event: Clutter.Event): boolean {
    const state = this.state!;
    const typing = global.stage.get_key_focus() === this.name!.clutter_text;
    const symbol = event.get_key_symbol();
    const enter = symbol === Clutter.KEY_Return || symbol === Clutter.KEY_KP_Enter;
    if (symbol === Clutter.KEY_Tab || symbol === Clutter.KEY_ISO_Left_Tab) {
      if (typing) global.stage.set_key_focus(this.name!.get_parent());
      else if (this.name!.mapped) this.name!.grab_key_focus();
      return true;
    }
    if (typing) {
      if (enter) this.save();
      return enter;
    }
    const selected = state.selected();
    const pad = symbol - Clutter.KEY_KP_1;
    const digit = pad >= 0 && pad < 9 ? pad : event.get_key_code() - FIRST_DIGIT;
    const layout = digit >= 0 && digit < 9 ? state.layouts.get()[digit] : enter ? selected : null;
    if (layout) {
      this.pick(layout);
      return true;
    }
    switch (symbol) {
      case Clutter.KEY_Left: state.move(-1); return true;
      case Clutter.KEY_Right: state.move(1); return true;
      case Clutter.KEY_Up: state.move(-state.columns); return true;
      case Clutter.KEY_Down: state.move(state.columns); return true;
      case Clutter.KEY_Delete: if (selected) state.remove(selected); return true;
      case Clutter.KEY_e:
      case Clutter.KEY_E: if (selected) state.turnWorkspace(selected); return true;
      case Clutter.KEY_d:
      case Clutter.KEY_D: if (selected) state.toggleStartup(selected); return true;
      case Clutter.KEY_a:
      case Clutter.KEY_A: if (selected) state.toggleAuto(selected); return true;
      default: return false;
    }
  }
}
