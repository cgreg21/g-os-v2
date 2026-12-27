import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {effect, ResourceScope, signal} from 'gnome-extension-framework/runtime';
import {createMenuCard, createMenuHeader, createMenuSection, createMenuSwitchRow, createMenuTilesItem, type MenuToolkit} from '../models/menu-layout.ts';
import type {MenuTile} from '../components/menu-tiles.ts';
import type {AutoRotationService} from '../../rotation/services/auto-rotation-service.ts';
import {currentLogicalMonitor, isBuiltIn} from '../../core/models/monitors-config.ts';
import {availableDisplayScales, connectorAtPosition, ORIENTATIONS, scaleLabel} from '../models/display-scale.ts';

export interface DisplayScaleControllerOptions {
    monitor: () => {x: number; y: number};
    /** Shown until the state is read. */
    scale: number;
    getState: () => any;
    refreshState?: () => Promise<any>;
    applyScale: (connector: string, scale: number) => Promise<boolean>;
    turn: (connector: string, transform: number) => Promise<boolean>;
    openSettings: () => void;
    /** The screen follows the motion sensor. Its switch is only there on a computer that has one. */
    rotation: Pick<AutoRotationService, 'available' | 'enabled'>;
}

export class DisplayScaleMenu {
    private destroyed = false;
    private readonly scope = new ResourceScope();
    private readonly header: ReturnType<typeof createMenuHeader>;
    private readonly scales = signal<readonly MenuTile[]>([]);
    private readonly orientations = signal<readonly MenuTile[]>([]);
    private syncRotation = () => {};

    private readonly toolkit = {St, Clutter, PopupMenu} as unknown as MenuToolkit;

    constructor(menu: any,
        private readonly options: DisplayScaleControllerOptions) {
        this.header = createMenuHeader(this.toolkit, {
            iconName: 'video-display-symbolic',
            title: 'Taille de l’affichage',
            action: {label: 'Paramètres d’affichage', activate: options.openSettings},
        });
        menu.addMenuItem(this.header.item);
        menu.addMenuItem(createMenuTilesItem(this.toolkit, this.scales, 4));
        menu.addMenuItem(createMenuSection(this.toolkit, 'Orientation'));
        menu.addMenuItem(createMenuTilesItem(this.toolkit, this.orientations, 4));
        this.addRotation(menu);
        this.refresh();
        this.header.update({detail: scaleLabel(options.scale)});
        menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
            if (open) {
                this.refresh();
                void this.options.refreshState?.().then(() => this.refresh());
            }
        });
    }

    private addRotation(menu: any): void {
        const {rotation} = this.options;
        const card = createMenuCard(this.toolkit);
        menu.addMenuItem(card);
        const {item} = createMenuSwitchRow(this.toolkit, {iconName: 'rotation-allowed-symbolic', label: 'Rotation automatique', checked: rotation.enabled});
        card.addMenuItem(item);
        this.scope.connect(item, 'toggled', (_item: unknown, enabled: boolean) => { rotation.enabled = enabled; });
        this.syncRotation = () => item.setToggleState(rotation.enabled);
        this.scope.add(effect(() => { card.actor.visible = rotation.available.get(); }));
    }

    refresh(): void {
        if (this.destroyed)
            return;
        const state = this.options.getState();
        const connector = connectorAtPosition(state, this.options.monitor());
        const logical = connector ? currentLogicalMonitor(state, connector) : null;
        const current = logical ? Number(logical[2]) : null;
        this.header.update({detail: current === null ? 'Indisponible' : scaleLabel(current)});
        this.scales.set(!connector || current === null ? [] : availableDisplayScales(state, connector).map(scale => ({
            key: String(scale), label: scaleLabel(scale), active: Math.abs(scale - current) < 0.001,
            activate: () => this.change(() => this.options.applyScale(connector, scale)),
        })));
        this.orientations.set(!connector || !logical ? [] : ORIENTATIONS.map(({label, name, iconName}, transform) => ({
            key: String(transform), label, accessibleName: name, iconName, active: logical[3] === transform,
            activate: () => this.change(() => {
                // The motion sensor would turn it back at once.
                if (isBuiltIn(state, connector))
                    this.options.rotation.enabled = false;
                this.syncRotation();
                return this.options.turn(connector, transform);
            }),
        })));
        this.syncRotation();
    }

    private change(apply: () => Promise<boolean>): void {
        if (this.destroyed)
            return;
        void apply().then(success => {
            if (!success && !this.destroyed)
                this.header.update({detail: 'Échec du changement'});
        });
    }

    destroy(): void {
        this.destroyed = true;
        this.scope.dispose();
    }
}
