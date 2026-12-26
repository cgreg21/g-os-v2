import type { SettingsService } from '../../core/services/settings-service.ts';
import { setIconShadow } from '../../common/services/icon-shadow.ts';
import { EXTRA_PANEL_INDICATORS } from '../models/indicator-types.ts';
import { applyMetrics } from '../models/metrics.ts';
import { finishDrag, reloadLayout, syncCollapse } from './layout.ts';
import { syncAppTitleVisibility, syncGlobalMenu } from './app-title.ts';
import { syncClockVisibility } from './clock.ts';
import { syncIndicators } from './indicators.ts';
import { updateNotifications } from './notifications.ts';
import { updateLauncherIcon } from './launcher.ts';
import { syncBackgroundItems } from './background-items.ts';
import { syncStatusButtons } from './status-buttons.ts';
import type { PanelBar } from './panel-bar.ts';

type Update = (bar: PanelBar) => void;

const moveFrame: Update = (bar) => bar.updateFrame();
const redrawBackground: Update = (bar) => bar.updateBackground();
const fadeBlur: Update = (bar) => bar.updateFade();
const showButtons: Update = (bar) => {
  const { settings } = bar.deps;
  bar.searchButton.visible = settings.bool('panel-show-search');
  bar.preferencesButton.visible = settings.bool('panel-show-preferences');
  syncStatusButtons(bar);
};
const shadeIcons: Update = (bar) => {
  const shadowed = bar.deps.settings.bool('panel-icons-shadow');
  for (const button of bar.sized) setIconShadow(button.panelIcon, shadowed);
};
const foldItems: Update = (bar) => { finishDrag(bar, false); syncCollapse(bar); };

/** What each key changes in a bar that is already there: a bar takes a third of a second to build again. */
const LIVE: Readonly<Record<string, Update>> = {
  'panel-height': (bar) => { applyMetrics(bar); bar.updateFade(); },
  'panel-text-scale': applyMetrics,
  'panel-font': applyMetrics,
  'panel-padding-horizontal': applyMetrics,
  'panel-padding-vertical': applyMetrics,
  'panel-icon-padding': applyMetrics,
  'panel-item-spacing': applyMetrics,
  'panel-shadow': applyMetrics,
  'panel-show-border': applyMetrics,
  'panel-border-color': applyMetrics,
  'panel-border-width': applyMetrics,
  'panel-border-radius': applyMetrics,
  'panel-background-color': applyMetrics,
  'panel-text-shadow': applyMetrics,
  'panel-icons-shadow': shadeIcons,
  'panel-background-mode': redrawBackground,
  'panel-blur': redrawBackground,
  'panel-blur-radius': redrawBackground,
  'panel-fade-blur': fadeBlur,
  'panel-fade-blur-radius': fadeBlur,
  'panel-fade-blur-reach': fadeBlur,
  'panel-floating': moveFrame,
  'panel-edge-margin': moveFrame,
  'panel-layout': reloadLayout,
  'panel-collapse-items': foldItems,
  'panel-collapsed': foldItems,
  'global-menu-enabled': (bar) => { syncGlobalMenu(bar); applyMetrics(bar); },
  'background-app-icon-overrides': syncBackgroundItems,
  'show-active-app': syncAppTitleVisibility,
  'panel-show-clock': syncClockVisibility,
  'panel-show-notifications': updateNotifications,
  ...Object.fromEntries(['search', 'preferences', 'wifi', 'bluetooth', 'sound', 'brightness', 'scale', 'battery', 'battery-level']
    .map((id) => [`panel-show-${id}`, showButtons])),
  'panel-launcher-icon-name': updateLauncherIcon,
  'panel-launcher-icon-file': updateLauncherIcon,
};

/** Keys the bars write themselves, or that only another service reads. */
const IGNORED = new Set(['panel-collapse-detected', 'background-apps-detected', 'global-menu-dbus-enabled', 'panel-clock-format']);
/** The optional indicators are made and removed: this waits for the services that follow the same keys. */
const INDICATORS = new Set(['panel-weather-location', ...EXTRA_PANEL_INDICATORS.map(({ id }) => `panel-show-${id}`)]);

export interface LiveSettingsHost {
  settings: SettingsService;
  bars(): readonly PanelBar[];
  /** Runs `callback` once the present changes are over. */
  later(name: string, callback: () => void): void;
  rebuild(): void;
}

/** Applies a changed key to the bars; a key that is not known here builds them again. */
export function applyPanelKey(host: LiveSettingsHost, key: string): void {
  if (IGNORED.has(key)) return;
  const update = LIVE[key];
  if (update) {
    for (const bar of host.bars()) update(bar);
  } else if (INDICATORS.has(key)) {
    host.later('indicators', () => {
      for (const bar of host.bars()) syncIndicators(bar);
    });
  } else {
    host.rebuild();
  }
}
