import type { Provider, Token } from 'gnome-extension-framework/runtime';
import { EXTENSION } from '../core/services/tokens.ts';
import { SettingsService } from '../core/services/settings-service.ts';
import { ScreensService } from '../core/services/screens-service.ts';
import { ClockService } from '../core/services/clock-service.ts';
import { LayoutService } from '../core/services/layout-service.ts';
import { WidgetInstancesService } from '../widget-system/services/instances-service.ts';
import { WidgetApiExtensions } from '../widget-system/models/api-extensions.ts';
import { WidgetCatalogService } from '../widget-system/services/catalog-service.ts';
import { WidgetFactory } from '../widget-system/services/widget-factory.ts';
import { WidgetManagerBridge } from '../widget-system/models/manager-bridge.ts';
import { DesktopWidgetsService } from '../widget-system/services/desktop-widgets-service.ts';
import { FocusService } from '../core/services/focus-service.ts';
import { DesktopToggleService } from '../core/services/desktop-toggle-service.ts';
import { DesktopMenuService } from '../core/services/desktop-menu-service.ts';
import { NotificationSourcesService } from '../core/services/notification-sources-service.ts';
import { WindowButtonsService } from '../core/services/window-buttons-service.ts';
import { PipWindowService } from '../core/services/pip-window-service.ts';
import { SearchActions } from '../search/services/search-actions.ts';
import { SearchService } from '../search/services/search-service.ts';
import { SearchShortcutService } from '../search/services/search-shortcut-service.ts';
import { DropTerminalService } from '../terminal/services/drop-terminal-service.ts';
import { ClipboardService } from '../clipboard/services/clipboard-service.ts';
import { ShortcutsHelpService } from '../shortcuts-help/services/shortcuts-help-service.ts';
import { BackdropService } from '../wallpaper/services/backdrop-service.ts';
import { GameModeService } from '../core/services/game-mode-service.ts';
import { LivingWallpaperService } from '../wallpaper/services/living-wallpaper-service.ts';
import { WallpaperService } from '../wallpaper/services/wallpaper-service.ts';
import { AccessoryBatteryService } from '../accessories/services/accessory-battery-service.ts';
import { ConcentrationService } from '../concentration/services/concentration-service.ts';
import { ThemeScheduleService } from '../appearance/services/theme-schedule-service.ts';
import { WallpaperAccentService } from '../appearance/services/wallpaper-accent-service.ts';
import { ScreenToolsService } from '../screen-tools/services/screen-tools-service.ts';
import { TilingService } from '../tiling/services/tiling-service.ts';
import { AppRulesService } from '../app-rules/services/app-rules-service.ts';
import { WindowMemoryService } from '../window-memory/services/window-memory-service.ts';
import { ShelfService } from '../shelf/services/shelf-service.ts';
import { WorkspacesService } from '../workspaces/services/workspaces-service.ts';
import { HandyWindowService } from '../handy-window/services/handy-window-service.ts';
import { MiniWindowService } from '../mini-window/services/mini-window-service.ts';
import { RemindersService } from '../reminders/services/reminders-service.ts';
import { IcloudRemindersService } from '../reminders/services/icloud-reminders-service.ts';
import { PanelDataService } from '../panel/services/panel-data-service.ts';
import { TrayService } from '../panel/services/tray-service.ts';
import { GlobalMenuService } from '../panel/services/global-menu-service.ts';
import { PanelService } from '../panel/services/panel-service.ts';
import { NotificationPositionService } from '../panel/services/notification-position-service.ts';
import { OsdService } from '../osd/services/osd-service.ts';
import { FilesExtensionService } from '../dock/services/files-extension-service.ts';
import { DockService } from '../dock/services/dock-service.ts';
import { MediaService } from '../media/services/media-service.ts';
import { DesktopIconsService } from '../desktop-icons/services/desktop-icons-service.ts';
import { CoverflowService } from '../switcher/services/coverflow-service.ts';
import { ExternalBrightnessService } from '../brightness/services/external-brightness-service.ts';
import { ScreenChangesService } from '../screen-changes/services/screen-changes-service.ts';
import { KeyboardLayoutsService } from '../keyboards/services/keyboard-layouts-service.ts';
import { CompanionService } from '../companion/services/companion-service.ts';
import { AutoRotationService } from '../rotation/services/auto-rotation-service.ts';
import { BlurService } from '../blur/services/blur-service.ts';
import { DebugRuntimeService } from '../debug/services/debug-runtime-service.ts';
import { MenuStylesService } from '../core/services/menu-styles-service.ts';
import { DesktopReachService } from '../overview/services/desktop-reach-service.ts';
import { AppFolderSizeService } from '../overview/services/app-folder-size-service.ts';
import { AppGridService } from '../overview/services/app-grid-service.ts';
import type { Service } from './service.ts';

interface ServiceEntry {
  readonly name: string;
  readonly provide: Token<Service>;
  readonly deps: readonly Token[];
}

/**
 * Every g-os service, in start order. Each entry is a gef provider; `deps` lists the services its constructor
 * receives. Adding a feature means adding one line here, never touching another service.
 */
export const SERVICES: readonly ServiceEntry[] = [
  { name: 'settings', provide: SettingsService, deps: [EXTENSION] },
  { name: 'screens', provide: ScreensService, deps: [] },
  { name: 'clock', provide: ClockService, deps: [] },
  { name: 'layout', provide: LayoutService, deps: [ScreensService] },
  { name: 'focus', provide: FocusService, deps: [] },
  { name: 'desktop-toggle', provide: DesktopToggleService, deps: [] },
  { name: 'desktop-menu', provide: DesktopMenuService, deps: [] },
  { name: 'notification-sources', provide: NotificationSourcesService, deps: [] },
  { name: 'window-buttons', provide: WindowButtonsService, deps: [SettingsService] },
  { name: 'pip-window', provide: PipWindowService, deps: [SettingsService] },
  { name: 'drop-terminal', provide: DropTerminalService, deps: [EXTENSION, SettingsService] },
  { name: 'shortcuts-help', provide: ShortcutsHelpService, deps: [SettingsService] },
  { name: 'game-mode', provide: GameModeService, deps: [SettingsService] },
  { name: 'wallpaper', provide: WallpaperService, deps: [SettingsService, ClockService, GameModeService] },
  { name: 'theme-schedule', provide: ThemeScheduleService, deps: [SettingsService, ClockService] },
  { name: 'wallpaper-accent', provide: WallpaperAccentService, deps: [SettingsService] },
  { name: 'screen-tools', provide: ScreenToolsService, deps: [SettingsService] },
  { name: 'reminders', provide: RemindersService, deps: [SettingsService, ClockService] },
  { name: 'icloud-reminders', provide: IcloudRemindersService, deps: [EXTENSION, SettingsService, ClockService] },
  { name: 'clipboard', provide: ClipboardService, deps: [SettingsService, RemindersService] },
  { name: 'shelf', provide: ShelfService, deps: [EXTENSION, SettingsService] },
  { name: 'mini-window', provide: MiniWindowService, deps: [SettingsService] },
  { name: 'accessory-battery', provide: AccessoryBatteryService, deps: [SettingsService] },
  { name: 'workspaces', provide: WorkspacesService, deps: [SettingsService] },
  { name: 'tiling', provide: TilingService, deps: [SettingsService] },
  { name: 'handy-window', provide: HandyWindowService, deps: [SettingsService] },
  { name: 'app-rules', provide: AppRulesService, deps: [SettingsService, TilingService, HandyWindowService] },
  { name: 'window-memory', provide: WindowMemoryService, deps: [SettingsService, TilingService, AppRulesService, HandyWindowService] },
  { name: 'widget-instances', provide: WidgetInstancesService, deps: [SettingsService] },
  { name: 'widget-api-extensions', provide: WidgetApiExtensions, deps: [] },
  { name: 'backdrop', provide: BackdropService, deps: [WidgetApiExtensions] },
  { name: 'living-wallpaper', provide: LivingWallpaperService, deps: [SettingsService, BackdropService, GameModeService] },
  { name: 'widget-catalog', provide: WidgetCatalogService, deps: [EXTENSION, SettingsService, WidgetInstancesService] },
  { name: 'widget-factory', provide: WidgetFactory, deps: [SettingsService, ClockService, WidgetCatalogService, WidgetInstancesService, WidgetApiExtensions, LayoutService] },
  { name: 'widget-manager', provide: WidgetManagerBridge, deps: [EXTENSION, SettingsService, WidgetApiExtensions] },
  { name: 'media', provide: MediaService, deps: [SettingsService, WidgetInstancesService, WidgetApiExtensions] },
  { name: 'panel-data', provide: PanelDataService, deps: [SettingsService, WidgetApiExtensions, ClockService] },
  { name: 'concentration', provide: ConcentrationService, deps: [SettingsService, ClockService, PanelDataService, AppRulesService, WorkspacesService] },
  { name: 'search-actions', provide: SearchActions,
    deps: [EXTENSION, SettingsService, LayoutService, DesktopToggleService, ScreenToolsService, RemindersService, MiniWindowService, TilingService, PanelDataService] },
  { name: 'search', provide: SearchService, deps: [SettingsService, ClipboardService, WidgetInstancesService, SearchActions] },
  { name: 'search-shortcut', provide: SearchShortcutService, deps: [SettingsService, SearchService] },
  { name: 'external-brightness', provide: ExternalBrightnessService, deps: [SettingsService] },
  { name: 'screen-changes', provide: ScreenChangesService, deps: [] },
  { name: 'keyboard-layouts', provide: KeyboardLayoutsService, deps: [SettingsService] },
  { name: 'auto-rotation', provide: AutoRotationService, deps: [SettingsService] },
  { name: 'companion', provide: CompanionService,
    deps: [EXTENSION, SettingsService, MediaService, PanelDataService, DesktopToggleService, ScreenToolsService, TilingService, SearchService] },
  { name: 'tray', provide: TrayService, deps: [GameModeService] },
  { name: 'global-menu', provide: GlobalMenuService, deps: [SettingsService] },
  { name: 'panel', provide: PanelService,
    deps: [EXTENSION, SettingsService, ScreensService, LayoutService, FocusService, DesktopToggleService, DesktopMenuService,
      NotificationSourcesService, PanelDataService, TrayService, GlobalMenuService, WidgetApiExtensions, WidgetFactory, WidgetInstancesService, WidgetManagerBridge,
      WidgetCatalogService, TilingService, RemindersService, MiniWindowService, WorkspacesService, SearchService, AutoRotationService] },
  { name: 'notification-position', provide: NotificationPositionService, deps: [SettingsService] },
  { name: 'dock', provide: DockService,
    deps: [EXTENSION, SettingsService, ScreensService, LayoutService, FocusService, DesktopToggleService, NotificationSourcesService,
      WidgetInstancesService, WidgetCatalogService, WidgetFactory, WidgetManagerBridge, WidgetApiExtensions, PanelDataService] },
  { name: 'files-extension', provide: FilesExtensionService, deps: [EXTENSION, SettingsService] },
  { name: 'osd', provide: OsdService, deps: [SettingsService, DockService] },
  { name: 'desktop-widgets', provide: DesktopWidgetsService,
    deps: [SettingsService, ScreensService, LayoutService, ClockService, WidgetCatalogService, WidgetInstancesService, WidgetFactory, WidgetManagerBridge] },
  { name: 'coverflow', provide: CoverflowService, deps: [SettingsService, DockService] },
  { name: 'desktop-icons', provide: DesktopIconsService,
    deps: [SettingsService, ScreensService, LayoutService, DesktopMenuService, DockService, DesktopWidgetsService] },
  { name: 'menu-styles', provide: MenuStylesService, deps: [] },
  { name: 'desktop-reach', provide: DesktopReachService, deps: [] },
  { name: 'app-folder-size', provide: AppFolderSizeService, deps: [] },
  { name: 'app-grid', provide: AppGridService, deps: [] },
  { name: 'debug-runtime', provide: DebugRuntimeService, deps: [] },
  { name: 'blur', provide: BlurService, deps: [SettingsService, DesktopWidgetsService, GameModeService, BackdropService] },
];

export function serviceProviders(): Provider[] {
  return SERVICES.map(({ provide, deps }) => ({ provide, useClass: provide as new (...args: any[]) => Service, deps }));
}
