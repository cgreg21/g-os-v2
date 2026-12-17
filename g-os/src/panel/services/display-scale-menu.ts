import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {createMenuHeader, createMenuRow, createMenuSection, addMenuFooter,
    type MenuToolkit} from '../models/menu-layout.ts';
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
    private rows: any[] = [];
    readonly header: any;
    readonly detail: any;
    readonly section: any;
    private readonly rowsSection: any;

    private readonly toolkit = {St, Clutter, PopupMenu} as unknown as MenuToolkit;

    constructor(menu: any,
        private readonly options: DisplayScaleControllerOptions) {
        const header = createMenuHeader(this.toolkit, {
            iconName: 'video-display-symbolic',
            title: 'Échelle',
        });
        this.header = header.item;
        this.detail = header.detail;
        this.detail.text = '—';
        menu.addMenuItem(header.item);

        this.section = createMenuSection(this.toolkit, 'Échelle de l’écran');
        menu.addMenuItem(this.section);
        this.rowsSection = new this.toolkit.PopupMenu.PopupMenuSection();
        menu.addMenuItem(this.rowsSection);
        addMenuFooter(menu, this.toolkit, 'Paramètres d’affichage', options.openSettings);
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
        this.rows = [];
        this.rowsSection.removeAll();
        if (!connector || current === null)
            return;
        for (const scale of availableDisplayScales(state, connector)) {
            const row = createMenuRow(this.toolkit, {
                label: scaleLabel(scale),
                checked: Math.abs(scale - current) < 0.001,
                onActivate: () => {
                    if (!this.destroyed) {
                        void this.options.applyScale(connector, scale).then(success => {
                            if (!success && !this.destroyed)
                                this.detail.text = 'Échec du changement';
                        });
                    }
                },
            });
            this.rowsSection.addMenuItem(row);
            this.rows.push(row);
        }
    }

    destroy(): void {
        this.destroyed = true;
        this.rows = [];
    }
}
