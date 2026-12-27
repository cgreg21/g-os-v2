export type SettingsEffect = 'dock-metrics' | 'dock-padding' | 'dock-appearance' | 'dock-rebuild' | 'dock-order' |
    'dock-hover' | 'dock-position' | 'dock-geometries' | 'active-app' | 'panel-height' |
    'panel-metrics' | 'panel-layout' | 'panel-collapse' | 'global-menu' | 'background-icons' |
    'desktop-layout' | 'clock';

const dockMetrics: readonly SettingsEffect[] = ['dock-metrics', 'dock-position', 'dock-geometries'];
const panelMetrics: readonly SettingsEffect[] = ['panel-metrics'];
const appearance: readonly SettingsEffect[] = ['dock-appearance'];
const rebuild: readonly SettingsEffect[] = ['dock-rebuild', 'active-app'];
const rules: Readonly<Record<string, readonly SettingsEffect[]>> = {
    'icon-size': rebuild,
    'dock-item-order': ['dock-order'],
    'dock-hover-animation': rebuild,
    'dock-hover-duration': ['dock-hover'],
    'dock-hover-strength': ['dock-hover'],
    'dock-hover-highlight': ['dock-hover'],
    'dock-hover-highlight-opacity': ['dock-hover'],
    'dock-hover-highlight-radius': ['dock-hover'],
    'dock-item-spacing': dockMetrics,
    'dock-padding-top': dockMetrics,
    'dock-padding-bottom': dockMetrics,
    'dock-padding-horizontal': dockMetrics,
    'dock-icon-padding': [...dockMetrics, 'dock-padding'],
    'dock-magnify-icons': dockMetrics,
    'dock-magnify-max': dockMetrics,
    'dock-edge-margin': ['dock-position', 'dock-geometries'],
    'dock-fade-blur': ['dock-position'],
    'dock-fade-blur-radius': ['dock-position'],
    'dock-fade-blur-reach': ['dock-position'],
    'dock-border-radius': appearance,
    'dock-show-border': appearance,
    'dock-border-color': appearance,
    'dock-border-width': appearance,
    'dock-show-shadow': appearance,
    'dock-icons-shadow': appearance,
    'dock-text-shadow': [],
    'dock-background-mode': appearance,
    'dock-background-color': appearance,
    'dock-running-dot-color': appearance,
    'panel-height': ['panel-height', 'panel-metrics', 'dock-position', 'active-app', 'desktop-layout'],
    'panel-text-scale': panelMetrics,
    'panel-font': panelMetrics,
    'panel-icons-shadow': [],
    'panel-text-shadow': [],
    'panel-shadow': [],
    'panel-show-border': [],
    'panel-border-color': [],
    'panel-border-width': [],
    'panel-border-radius': [],
    'panel-floating': ['panel-height', 'dock-position', 'desktop-layout'],
    'panel-edge-margin': ['panel-height', 'dock-position', 'desktop-layout'],
    'desktop-icons-shadow': [],
    'desktop-icons-label-shadow': [],
    'panel-padding-horizontal': panelMetrics,
    'panel-padding-vertical': panelMetrics,
    'panel-icon-padding': panelMetrics,
    'panel-item-spacing': panelMetrics,
    'panel-layout': ['panel-layout'],
    'panel-collapse-items': [],
    'panel-fold-by-place': [],
    'panel-collapsed': ['panel-collapse'],
    'global-menu-enabled': ['global-menu', 'panel-metrics', 'dock-position', 'active-app'],
    'background-app-icon-overrides': ['background-icons'],
    'panel-clock-format': ['clock'],
    'dock-window-preview-delay': [],
    'dock-hide-delay': [],
    'dock-slide-duration': [],
    'dock-slide-curve': [],
    'dock-maximize-slide-duration': [],
    'dock-launch-animation': [],
    'dock-launch-mode': [],
    'dock-launch-strength': [],
    'dock-launch-duration': [],
};

/** Unknown keys require the existing full apply; never partially apply a mixed batch. */
export function resolveSettingsEffects(keys: ReadonlySet<string | null> | null): Set<SettingsEffect> | null {
    if (!keys?.size)
        return null;
    const effects = new Set<SettingsEffect>();
    for (const key of keys) {
        if (key === null || !Object.hasOwn(rules, key))
            return null;
        for (const effect of rules[key])
            effects.add(effect);
    }
    return effects;
}
