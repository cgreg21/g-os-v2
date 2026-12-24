import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {signal} from 'gnome-extension-framework/runtime';
import {createMenuHeader, createMenuTilesItem, type MenuToolkit} from '../models/menu-layout.ts';
import type {MenuTile} from '../components/menu-tiles.ts';
import {availableDisplayScales, connectorAtPosition, currentLogicalMonitor, scaleLabel} from '../models/display-scale.ts';

export interface DisplayScaleControllerOptions {
    monitor: {x: number; y: number};
    getState: () => any;
    refreshState?: () => Promise<any>;
    applyScale: (connector: string, scale: number) => Promise<boolean>;
    openSettings: () => void;
}

export class DisplayScaleMenu {
    private destroyed = false;
    /** What is said under the title: the scale in use. */
    readonly detail: any;
    private readonly scales = signal<readonly MenuTile[]>([]);

    private readonly toolkit = {St, Clutter, PopupMenu} as unknown as MenuToolkit;

    constructor(menu: any,
        private readonly options: DisplayScaleControllerOptions) {
        const header = createMenuHeader(this.toolkit, {
            iconName: 'video-display-symbolic',
            title: 'Taille de l’affichage',
            action: {label: 'Paramètres d’affichage', activate: options.openSettings},
        });
        this.detail = header.detail;
        menu.addMenuItem(header.item);
        menu.addMenuItem(createMenuTilesItem(this.toolkit, this.scales, 4));
        this.refresh();
        menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
            if (open) {
                this.refresh();
                void this.options.refreshState?.().then(() => this.refresh());
            }
        });
    }

    refresh(): void {
        if (this.destroyed)
            return;
        const state = this.options.getState();
        const connector = connectorAtPosition(state, this.options.monitor);
        const logical = connector ? currentLogicalMonitor(state, connector) : null;
        const current = logical ? Number(logical[2]) : null;
        this.detail.text = current === null ? 'Indisponible' : scaleLabel(current);
        this.scales.set(!connector || current === null ? [] : availableDisplayScales(state, connector).map(scale => ({
            key: String(scale), label: scaleLabel(scale), active: Math.abs(scale - current) < 0.001,
            activate: () => {
                if (this.destroyed)
                    return;
                void this.options.applyScale(connector, scale).then(success => {
                    if (!success && !this.destroyed)
                        this.detail.text = 'Échec du changement';
                });
            },
        })));
    }

    destroy(): void {
        this.destroyed = true;
    }
}
