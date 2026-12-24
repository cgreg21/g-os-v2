import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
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
  private logout = 0;

  override enable(): void {
    if (this.host) return;
    configureShell({ St, Clutter, GObject, Gio, GLib, Pango, DND, PopupMenu, Main, Shell, global });
    const injector = new Injector([{ provide: EXTENSION, useValue: this }, ...serviceProviders()]);
    const host = new ServiceHost(
      SERVICES.map(({ name, provide }) => [name, () => injector.get(provide)] as const),
      ({ service, phase, error }) => console.error(`g-os: ${service} (${phase}):`, error),
    );
    this.injector = injector;
    this.host = host;
    host.start();
    // At logout the Shell destroys its actors without disabling extensions: stop while they still exist.
    this.logout = Main.uiGroup.connect('destroy', () => {
      this.logout = 0;
      this.disable();
    });
  }

  override disable(): void {
    if (this.logout) Main.uiGroup.disconnect(this.logout);
    this.logout = 0;
    this.host?.stop();
    this.injector?.destroy();
    this.host = undefined;
    this.injector = undefined;
  }
}
