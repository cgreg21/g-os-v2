import type {ExtensionInfo} from '../../core/services/tokens.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import type {LayoutService} from '../../core/services/layout-service.ts';
import type {FocusService} from '../../core/services/focus-service.ts';
import type {DesktopToggleService} from '../../core/services/desktop-toggle-service.ts';
import type {NotificationSourcesService} from '../../core/services/notification-sources-service.ts';
import type {WidgetInstancesService} from '../../widget-system/services/instances-service.ts';
import type {WidgetCatalogService} from '../../widget-system/services/catalog-service.ts';
import type {WidgetFactory} from '../../widget-system/services/widget-factory.ts';
import type {WidgetManagerBridge} from '../../widget-system/models/manager-bridge.ts';
import type {PanelDataService} from '../../panel/services/panel-data-service.ts';
import type {WidgetApiExtensions} from '../../widget-system/models/api-extensions.ts';

/** The services the Dock uses. */
export interface DockDependencies {
    readonly extension: ExtensionInfo;
    readonly settings: SettingsService;
    readonly layout: LayoutService;
    readonly focus: FocusService;
    readonly desktop: DesktopToggleService;
    readonly notifications: NotificationSourcesService;
    readonly instances: WidgetInstancesService;
    readonly catalog: WidgetCatalogService;
    readonly factory: WidgetFactory;
    readonly manager: WidgetManagerBridge;
    readonly extensions: WidgetApiExtensions;
    readonly data: PanelDataService;
}
