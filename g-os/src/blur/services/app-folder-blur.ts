import Cogl from 'gi://Cogl';
import St from 'gi://St';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { AppFolderDialog } from 'resource:///org/gnome/shell/ui/appDisplay.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { backdropsPaused } from '../../core/services/backdrop-registry.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { syncWidgetBlur } from './widget-blur.ts';

/** The most opaque that the fill of the theme stays: the blur would not show through the usual one. */
const FILL = 0.55;
/** GNOME darkens what is around an open folder by 80 %, which leaves nearly nothing to blur. */
const SHADE = new Cogl.Color({ red: 0, green: 0, blue: 0, alpha: 102 });

/** Blurs what is behind the open folders of the applications (`app-folder-blur`, `app-folder-blur-radius`). */
export class AppFolderBlur {
  private readonly scope = new ResourceScope();
  private readonly injections = new InjectionManager();
  /** The panels of the folders, which GNOME makes when they are first opened. */
  private readonly panels = new Set<St.Widget>();

  constructor(private readonly settings: SettingsService) {
    const { overviewGroup } = Main.layoutManager;
    this.scope.connect(overviewGroup, 'child-added', (_group: unknown, child: unknown) => this.watch(child));
    this.scope.connect(St.ThemeContext.get_for_stage(global.stage), 'changed', () => this.sync());
    for (const child of overviewGroup.get_children()) this.watch(child);
    const lighten = (dialog: any) => {
      if (this.enabled) dialog.get_transition('background-color')?.set_to(SHADE);
    };
    const folders = AppFolderDialog.prototype as any;
    this.injections.overrideMethod(folders, '_zoomAndFadeIn', (original: any) => function (this: any) {
      original.call(this);
      lighten(this);
    } as any);
    this.injections.overrideMethod(folders, '_setLighterBackground', (original: any) => function (this: any, lighter: boolean) {
      original.call(this, lighter);
      if (!lighter) lighten(this);
    } as any);
  }

  sync(): void {
    for (const panel of this.panels) this.apply(panel, this.enabled);
  }

  destroy(): void {
    this.scope.dispose();
    this.injections.clear();
    for (const panel of this.panels) {
      (panel as any).disconnectObject(this);
      this.apply(panel, false);
    }
    this.panels.clear();
  }

  private get enabled(): boolean {
    return this.settings.bool('app-folder-blur') && !backdropsPaused();
  }

  private watch(child: unknown): void {
    if (!(child instanceof AppFolderDialog)) return;
    const panel = (child as any)._viewBox as St.Widget;
    this.panels.add(panel);
    (panel as any).connectObject('destroy', () => this.panels.delete(panel), this);
    this.apply(panel, this.enabled);
  }

  private apply(panel: St.Widget, enabled: boolean): void {
    panel.set_style(enabled ? translucentFill(panel) : null);
    syncWidgetBlur(panel, enabled, this.settings.int('app-folder-blur-radius'));
  }
}

/** The fill that the theme gives to a panel, made translucent. A theme that already does so keeps its own. */
function translucentFill(panel: St.Widget): string | null {
  panel.set_style(null);
  const node = panel.get_theme_node();
  const [gradient] = node.get_background_gradient();
  const { red, green, blue, alpha } = node.get_background_color();
  if (gradient !== St.GradientType.NONE || node.get_background_image() || alpha <= FILL * 255) return null;
  return `background-color: rgba(${red}, ${green}, ${blue}, ${FILL});`;
}
