import type Gio from 'gi://Gio';
import type GLib from 'gi://GLib';
import type Clutter from 'gi://Clutter';
import type Meta from 'gi://Meta';
import type * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';
import type { ResourceScope, Signal } from 'gnome-extension-framework/runtime';
import type { NamedWorkspace } from '../../common/models/workspace-names.ts';
import type {MenuToolkit} from './menu-layout.ts';
import type {WindowShare} from './workspace-tiles.ts';

export const EXTRA_PANEL_INDICATORS = [
    {id: 'microphone', title: 'Microphone'},
    {id: 'vpn', title: 'VPN'},
    {id: 'dnd', title: 'Ne pas déranger'},
    {id: 'caffeine', title: 'Anti-veille'},
    {id: 'drives', title: 'Périphériques amovibles'},
    {id: 'media', title: 'Lecteur média'},
    {id: 'power-profile', title: 'Profil énergétique'},
    {id: 'system', title: 'Moniteur système'},
    {id: 'weather', title: 'Météo'},
    {id: 'workspaces', title: 'Espaces de travail'},
    {id: 'timer', title: 'Minuteur et Pomodoro'},
    {id: 'lock-keys', title: 'Verr. Maj et Verr. Num'},
] as const;

export interface IndicatorHandle {
    button: any;
    menu: any;
    setVisible(visible: boolean): void;
    setIcon(name: string): void;
    setLabel(text: string): void;
    setAccessibleName(text: string): void;
}

export interface PanelMediaState {
    title: string;
    artist: string;
    playing: boolean;
    canPlay: boolean;
    canPrevious: boolean;
    canNext: boolean;
    playerCount: number;
}

export interface NativeIndicatorToggle {
    checked: boolean;
    visible: boolean;
    menu?: any;
    connect(signal: string, callback: () => void): number;
    disconnect(id: number): void;
}

export interface IndicatorContext extends MenuToolkit {
    Gio: typeof Gio;
    GLib: typeof GLib;
    settings: Gio.Settings;
    cleanup: ResourceScope;
    enabled(id: string): boolean;
    create(id: string, title: string, iconName: string): IndicatorHandle;
    openSettings(panel: string): void;
    notify(title: string, body: string): void;
    notifyError(title: string, body: string): void;
    mixer: ReturnType<typeof Volume.getMixerControl>;
    vpnToggle?: NativeIndicatorToggle;
    powerProfiles?: NativeIndicatorToggle;
    seat: Clutter.Seat;
    workspaceManager: Meta.WorkspaceManager;
    /** The workspaces with a name, the first ones. */
    namedWorkspaces: Signal<readonly NamedWorkspace[]>;
    /** Where the windows of a workspace are on the screen of the bar, in shares of it. */
    workspaceWindows(index: number): readonly WindowShare[];
    openPreferences(): void;
    openApp(id: string): void;
    /** The icons of the details of a widget. */
    icon(name: string): Gio.Icon;
    timestamp(): number;
    media: {
        state(): PanelMediaState;
        action(action: 'playPause' | 'previous' | 'next' | 'raise'): void;
        subscribe(callback: () => void): () => void;
    };
}
