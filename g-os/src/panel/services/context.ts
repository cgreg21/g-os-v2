import type Gio from 'gi://Gio';
import type { ExtensionInfo } from '../../core/services/tokens.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { LayoutService } from '../../core/services/layout-service.ts';
import type { FocusService } from '../../core/services/focus-service.ts';
import type { DesktopToggleService } from '../../core/services/desktop-toggle-service.ts';
import type { DesktopMenuService } from '../../core/services/desktop-menu-service.ts';
import type { WidgetApiExtensions } from '../../widget-system/models/api-extensions.ts';
import type { WidgetCatalogService } from '../../widget-system/services/catalog-service.ts';
import type { WidgetFactory } from '../../widget-system/services/widget-factory.ts';
import type { WidgetInstancesService } from '../../widget-system/services/instances-service.ts';
import type { MiniWindowService } from '../../mini-window/services/mini-window-service.ts';
import type { SearchService } from '../../search/services/search-service.ts';
import type { AutoRotationService } from '../../rotation/services/auto-rotation-service.ts';
import type { RemindersService } from '../../reminders/services/reminders-service.ts';
import type { TilingService } from '../../tiling/services/tiling-service.ts';
import type { WorkspacesService } from '../../workspaces/services/workspaces-service.ts';
import type { WidgetManagerBridge } from '../../widget-system/models/manager-bridge.ts';
import type { PanelDataService } from './panel-data-service.ts';
import type { TrayService } from './tray-service.ts';
import type { GlobalMenuService } from './global-menu-service.ts';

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
  readonly globalMenu: GlobalMenuService;
  readonly extensions: WidgetApiExtensions;
  /** Top bar widgets: their views, their instances and the gallery that adds them. */
  readonly factory: WidgetFactory;
  readonly instances: WidgetInstancesService;
  readonly catalog: WidgetCatalogService;
  readonly manager: WidgetManagerBridge;
  readonly tiling: TilingService;
  readonly reminders: RemindersService;
  readonly search: SearchService;
  readonly rotation: AutoRotationService;
  readonly miniWindow: MiniWindowService;
  readonly workspaces: WorkspacesService;
  /** Cache of decoded tray icons, shared by the panels. */
  readonly cache: unknown;
  launcherIcon(): Gio.Icon;
  gnomeLogo(): Gio.Icon;
}
