import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Mtk from 'gi://Mtk';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { Injector } from 'gnome-extension-framework/runtime';
import { configureShell } from 'gnome-extension-framework/ui';
import { ServiceHost } from './app/service.ts';
import { SERVICES, serviceProviders } from './app/services.ts';
import { EXTENSION } from './core/services/tokens.ts';

/** g-os 2: creates the services with the gef Injector, starts them in order and stops them in reverse. */
export default class GOsExtension extends Extension {
  private injector: Injector | undefined;
  private host: ServiceHost | undefined;

  override enable(): void {
    if (this.host) return;
    configureShell({ St, Clutter, Cogl, GObject, Gio, GLib, Pango, Meta, Mtk, DND, Main, PopupMenu, global });
    const injector = new Injector([{ provide: EXTENSION, useValue: this }, ...serviceProviders()]);
    const host = new ServiceHost(
      SERVICES.map(({ name, provide }) => [name, () => injector.get(provide)] as const),
      ({ service, phase, error }) => console.error(`g-os: ${service} (${phase}):`, error),
    );
    this.injector = injector;
    this.host = host;
    host.start();
  }

  override disable(): void {
    this.host?.stop();
    this.injector?.destroy();
    this.host = undefined;
    this.injector = undefined;
  }
}
