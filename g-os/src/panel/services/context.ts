import type Gio from 'gi://Gio';
import type { ExtensionInfo } from '../../core/services/tokens.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { LayoutService } from '../../core/services/layout-service.ts';
import type { FocusService } from '../../core/services/focus-service.ts';
import type { DesktopToggleService } from '../../core/services/desktop-toggle-service.ts';
import type { DesktopMenuService } from '../../core/services/desktop-menu-service.ts';
import type { WidgetApiExtensions } from '../../widget-system/models/api-extensions.ts';
import type { PanelDataService } from './panel-data-service.ts';
import type { TrayService } from './tray-service.ts';

/** Everything a panel of one monitor needs from the rest of g-os. */
export interface PanelDependencies {
  readonly extension: ExtensionInfo;
  readonly settings: SettingsService;
  readonly layout: LayoutService;
  readonly focus: FocusService;
  readonly desktop: DesktopToggleService;
  readonly desktopMenu: DesktopMenuService;
  readonly data: PanelDataService;
  readonly tray: TrayService;
  readonly extensions: WidgetApiExtensions;
  /** Cache of decoded tray icons, shared by the panels. */
  readonly cache: unknown;
  launcherIcon(): Gio.Icon;
  gnomeLogo(): Gio.Icon;
}
