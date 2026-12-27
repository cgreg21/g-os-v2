const withDock = (keys: string[], ...more: string[]): [string, string[]][] => keys.map(key => [key, ['show-dock', ...more]]);

/** Each key's control is enabled only while every listed key is on, or not empty. */
export const DEPENDENCIES = new Map<string, string[]>([
    ['panel-blur-radius', ['panel-blur']],
    ['menu-blur-radius', ['menu-blur']],
    ...['radius', 'reach'].map((name): [string, string[]] => [`panel-fade-blur-${name}`, ['panel-fade-blur']]),
    ...['radius', 'reach'].map((name): [string, string[]] => [`dock-fade-blur-${name}`, ['show-dock', 'dock-fade-blur']]),
    ['panel-border-width', ['panel-show-border']],
    ['panel-border-color', ['panel-show-border']],
    ['panel-edge-margin', ['panel-floating']],
    ['gallery-blur-radius', ['gallery-blur']],
    ['auto-rotate-correction', ['auto-rotate']],
    ['dialog-blur-radius', ['dialog-blur']],
    ['app-folder-blur-radius', ['app-folder-blur']],
    ['drop-terminal-autohide', ['drop-terminal-enabled']],
    ['drop-terminal', ['drop-terminal-enabled']],
    ...['strength', 'speed', 'embers', 'rate', 'battery'].map((name): [string, string[]] => [`wallpaper-live-${name}`, ['wallpaper-live']]),
    ...['folder', 'interval', 'shuffled', 'period'].map((name): [string, string[]] => [`wallpaper-${name}`, ['wallpaper-enabled']]),
    ...['from', 'to', 'weekdays'].map((name): [string, string[]] => [`concentration-${name}`, ['concentration-scheduled']]),
    ...['auto-mode', 'dark-from', 'dark-to', 'auto-themes'].map((name): [string, string[]] => [`theme-${name}`, ['theme-auto']]),
    ['accessory-battery-level', ['accessory-battery-alert']],
    ['shortcuts-help', ['shortcuts-help-enabled']],
    ['shortcuts-help-hold', ['shortcuts-help-enabled']],
    ['clipboard-history', ['clipboard-enabled']],
    ['spotlight-search', ['enable-spotlight']],
    ...['assist', 'gap', 'left', 'right', 'up', 'down', 'layouts'].map((name): [string, string[]] => [`tiling-${name}`, ['tiling-enabled']]),
    ['window-memory-workspace', ['window-memory']],
    ['window-memory-ignored', ['window-memory']],
    ['drop-terminal-theme', ['drop-terminal-enabled']],
    ['shelf', ['shelf-enabled']],
    ['shelf-side', ['shelf-enabled']],
    ['handy-window', ['handy-window-app']],
    ['handy-window-autohide', ['handy-window-app']],
    ['clipboard-snippets', ['clipboard-enabled']],
    ['clipboard-size', ['clipboard-enabled']],
    ['clipboard-paste', ['clipboard-enabled']],
    ['dock-blur-radius', ['show-dock', 'dock-blur']],
    ['desktop-widget-blur-radius', ['desktop-widget-blur']],
    ['notification-blur-radius', ['notification-blur']],
    ...['radius', 'opacity', 'corners', 'ignored'].map((name): [string, string[]] => [`app-blur-${name}`, ['app-blur']]),
    ['app-blur-liquid', ['app-blur', 'glass-liquid']],
    ['app-blur-liquid-opacity', ['app-blur', 'glass-liquid', 'app-blur-liquid']],
    ...['radius', 'brightness'].map((name): [string, string[]] => [`overview-blur-${name}`, ['overview-blur']]),
    ...['position', 'percent', 'blur'].map((name): [string, string[]] => [`osd-${name}`, ['osd-custom']]),
    ['glass-tint-strength', ['glass-tint']],
    ...['blur', 'strength', 'width', 'shine'].map((name): [string, string[]] => [`glass-liquid-${name}`, ['glass-liquid']]),
    ['window-native-blur-radius', ['window-native-blur-customize']],
    ['coverflow-current-workspace-only', ['coverflow-enabled']],
    ['coverflow-animation-duration', ['coverflow-enabled']],
    ['dock-window-preview-delay', ['show-dock', 'dock-window-previews']],
    ...['dbus-enabled', 'read-windows', 'composed'].map((name): [string, string[]] => [`global-menu-${name}`, ['global-menu-enabled']]),
    ['global-menu-hide-in-window', ['global-menu-enabled', 'global-menu-read-windows']],
    ['panel-show-battery-level', ['panel-show-battery']],
    ...withDock(['dock-background-mode', 'dock-icons-shadow', 'dock-text-shadow', 'dock-hover-highlight', 'dock-window-previews', 'dock-smart-recent', 'dock-smart-downloads', 'dock-smart-days', 'reserve-dock-space',
        'dock-position', 'icon-size', 'dock-icon-padding', 'dock-border-radius', 'dock-edge-margin', 'dock-item-spacing',
        'dock-padding-top', 'dock-show-border', 'dock-show-shadow', 'dock-blur', 'dock-fade-blur', 'dock-padding-horizontal',
        'dock-padding-bottom', 'dock-hover-animation', 'dock-autohide', 'dock-hide-when-covered', 'dock-cycle-windows',
        'show-running-apps', 'show-dock-shortcuts', 'dock-slide-duration', 'dock-slide-curve', 'dock-hover-duration',
        'dock-hover-strength', 'dock-magnify-icons', 'dock-magnify-max', 'dock-launch-animation',
        'dock-icons-show-home', 'dock-icons-show-removable', 'dock-icons-show-network']),
    ...withDock(['dock-maximize-slide', 'dock-window-margin'], 'reserve-dock-space'),
    ...withDock(['dock-maximize-slide-duration'], 'reserve-dock-space', 'dock-maximize-slide'),
    ...withDock(['dock-launch-mode', 'dock-launch-duration', 'dock-launch-strength'], 'dock-launch-animation'),
    ...withDock(['dock-current-workspace'], 'show-running-apps'),
    ...withDock(['shortcut-overview', 'shortcut-desktop', 'shortcut-files', 'shortcut-downloads', 'shortcut-trash'], 'show-dock-shortcuts'),
    ...withDock(['dock-hide-delay'], 'dock-autohide'),
    ...withDock(['dock-hover-highlight-opacity', 'dock-hover-highlight-radius'], 'dock-hover-highlight'),
    ...withDock(['dock-border-width', 'dock-border-color'], 'dock-show-border'),
    ...withDock(['dock-background-color', 'dock-running-dot-color']),
]);

/** Rules that depend on a number setting (the background mode, the hover animation and the launch mode). `s` is `PrefsModel.s`. */
export function extraRule(s: Record<string, any>, key: string): boolean {
    const hover = s['dock-hover-animation'];
    switch (key) {
    // The colour only shows with the "Personnalisé" background.
    case 'panel-background-color': return s['panel-background-mode'] === 2;
    case 'dock-background-color': return s['dock-background-mode'] === 2;
    case 'dock-hover-duration': return hover !== 0;
    case 'dock-hover-strength': return hover > 0 && hover < 4;
    case 'dock-magnify-icons':
    case 'dock-magnify-max': return hover === 4;
    case 'dock-launch-duration':
    case 'dock-launch-strength': {
        const mode = s['dock-launch-mode'];
        return mode === 1 || (mode === 0 && hover === 3);
    }
    default: return true;
    }
}
