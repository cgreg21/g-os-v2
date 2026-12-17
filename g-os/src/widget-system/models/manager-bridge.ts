import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { ExtensionInfo } from '../../core/services/tokens.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { WidgetApiExtensions } from './api-extensions.ts';

/**
 * Opens the widget manager, which lives in the preferences: the request (surface and monitor) goes through
 * the `widget-manager-request` setting, then the preferences window opens on the Widgets page.
 */
export class WidgetManagerBridge implements Service {
  private readonly scope = new ResourceScope();

  constructor(private readonly extension: ExtensionInfo, private readonly settings: SettingsService, private readonly extensions: WidgetApiExtensions) {}

  start(): void {
    this.extensions.provide('openManager', (target, monitor) => this.open(target, monitor), this.scope);
  }

  stop(): void {
    this.scope.dispose();
  }

  open(target: string, monitor: string | null = null): void {
    this.settings.settings.set_string('widget-manager-request', JSON.stringify({ target, monitor }));
    this.extension.openPreferences();
  }
}
