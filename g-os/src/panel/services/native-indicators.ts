import type Clutter from 'gi://Clutter';
import type {IndicatorContext, NativeIndicatorToggle} from '../models/indicator-types.ts';
import {addMenuFooter, createMenuHeader, createMenuRow} from '../models/menu-layout.ts';
import {CONCENTRATION} from '../../concentration/models/concentration.ts';
import { disconnect } from 'gnome-extension-framework/runtime';

interface NativeMenu {
    box: Clutter.Actor;
    isOpen: boolean;
    connect(signal: string, callback: () => void): number;
    disconnect(id: number): void;
}

interface MenuToggle extends NativeIndicatorToggle {
    menu?: NativeMenu;
    icon_name?: string;
    subtitle?: string;
}

function microphone(context: IndicatorContext): void {
    const indicator = context.create('microphone', 'Microphone', 'audio-input-microphone-symbolic');
    const {mixer, cleanup} = context;
    let source: ReturnType<typeof mixer.get_default_source> = null as any;
    let sourceSignals: number[] = [];
    const releaseSource = () => {
        for (const id of sourceSignals)
            source.disconnect(id);
        sourceSignals = [];
    };
    cleanup.add(releaseSource);
    indicator.menu.addMenuItem(createMenuHeader(context, {
        title: 'Microphone', iconName: 'audio-input-microphone-symbolic',
    }).item);
    const action = createMenuRow(context, {label: 'Couper le microphone', onActivate: () => {
        if (!source)
            return;
        const muted = source.is_muted || source.volume === 0;
        if (muted && source.volume === 0) {
            source.set_volume(Math.round(mixer.get_vol_max_norm() * 0.25));
            source.push_volume();
        }
        source.change_is_muted(!muted);
        refresh();
    }});
    indicator.menu.addMenuItem(action);
    addMenuFooter(indicator.menu, context, 'Paramètres du son', () => context.openSettings('sound'));
    function refresh(): void {
        const muted = !source || source.is_muted || source.volume === 0;
        // Match Shell's input slider: hardware availability is not recording.
        const recording = Boolean(source) && mixer.get_source_outputs().some(output =>
            !['org.gnome.VolumeControl', 'org.PulseAudio.pavucontrol'].includes(output.get_application_id()));
        indicator.setVisible(recording);
        indicator.setIcon(muted ? 'microphone-sensitivity-muted-symbolic' : 'audio-input-microphone-symbolic');
        indicator.setAccessibleName(muted ? 'Microphone utilisé, son coupé' : 'Microphone utilisé');
        action.rowLabel.text = muted ? 'Réactiver le microphone' : 'Couper le microphone';
        action.setSensitive(Boolean(source));
    }
    const sync = () => {
        const next = mixer.get_default_source();
        if (next !== source) {
            releaseSource();
            source = next;
            if (source) {
                for (const signal of ['notify::is-muted', 'notify::volume'] as const)
                    sourceSignals.push(source.connect(signal, refresh));
            }
        }
        refresh();
    };
    for (const signal of ['state-changed', 'default-source-changed', 'stream-added', 'stream-removed'] as const)
        cleanup.connect(mixer, signal, sync);
    sync();
}

/**
 * Borrow only while our menu is open. Never destroy native rows: their original
 * toggle still owns them, their actions and NetworkManager/D-Bus lifetimes.
 */
function nativeChoices(context: IndicatorContext, id: string, title: string, iconName: string,
    toggle?: MenuToggle): void {
    const indicator = context.create(id, title, iconName);
    const header = createMenuHeader(context, {title, iconName});
    indicator.menu.addMenuItem(header.item);
    const holder = createMenuRow(context, {label: ''});
    holder.rowLabel.hide();
    indicator.menu.addMenuItem(holder);
    const status = createMenuRow(context, {label: 'Commandes indisponibles'});
    indicator.menu.addMenuItem(status);
    addMenuFooter(indicator.menu, context,
        id === 'vpn' ? 'Paramètres réseau' : 'Paramètres d’alimentation',
        () => context.openSettings(id === 'vpn' ? 'network' : 'power'));
    let saved: {
        menu: NativeMenu; actor: Clutter.Actor; parent: Clutter.Actor; index: number;
        open: boolean; visible: boolean; activate: number; actorDestroy: number; parentDestroy: number;
    } | null = null;
    const restore = () => {
        if (!saved)
            return;
        const state = saved;
        saved = null;
        state.menu.disconnect(state.activate);
        state.actor.disconnect(state.actorDestroy);
        state.parent.disconnect(state.parentDestroy);
        const current = state.actor.get_parent();
        if (current && current !== state.parent)
            current.remove_child(state.actor);
        if (!state.actor.get_parent())
            state.parent.insert_child_at_index(state.actor, state.index);
        state.actor.visible = state.visible;
        state.menu.isOpen = state.open;
    };
    const discard = (actorDestroyed: boolean) => {
        if (!saved)
            return;
        const state = saved;
        saved = null;
        state.menu.disconnect(state.activate);
        state.actor.disconnect(state.actorDestroy);
        state.parent.disconnect(state.parentDestroy);
        // The native owner is gone; do not reinsert into a dying actor tree.
        if (!actorDestroyed)
            state.actor.destroy();
        indicator.menu.close();
        indicator.setVisible(false);
    };
    const mount = () => {
        if (saved)
            return;
        const menu = toggle?.menu;
        const actor = menu?.box;
        const parent = actor?.get_parent();
        if (!menu || !actor || !parent) {
            status.visible = true;
            return;
        }
        const index = parent.get_children().indexOf(actor);
        if (index < 0) {
            status.visible = true;
            return;
        }
        const visible = actor.visible;
        parent.remove_child(actor);
        try {
            holder.add_child(actor);
        } catch (error) {
            parent.insert_child_at_index(actor, index);
            actor.visible = visible;
            context.notifyError(title, `Impossible d’afficher les commandes : ${String(error)}`);
            return;
        }
        saved = {menu, actor, parent, index, visible, open: menu.isOpen,
            activate: menu.connect('activate', () => indicator.menu.close()),
            actorDestroy: actor.connect('destroy', () => discard(true)),
            parentDestroy: parent.connect('destroy', () => discard(false))};
        actor.show();
        menu.isOpen = true;
        status.visible = false;
    };
    const sync = () => {
        const visible = Boolean(toggle?.visible && toggle.menu && (id !== 'vpn' || toggle.checked));
        indicator.setVisible(visible);
        const icon = toggle?.icon_name || iconName;
        const state = id === 'vpn' ? (toggle?.checked ? 'Connecté' : 'Déconnecté')
            : toggle?.subtitle || 'Mode d’alimentation';
        indicator.setIcon(icon);
        indicator.setAccessibleName(`${title} : ${state}`);
        header.icon.icon_name = icon;
        header.detail.text = state;
        if (!visible)
            restore();
    };
    context.cleanup.connect(indicator.menu, 'open-state-changed', (_menu, open) => {
        if (open)
            mount();
        else
            restore();
    });
    if (toggle) {
        for (const signal of ['notify::checked', 'notify::visible', 'notify::icon-name', 'notify::subtitle'])
            context.cleanup.connect(toggle, signal, sync);
    }
    context.cleanup.add(restore);
    sync();
}

function doNotDisturb(context: IndicatorContext): void {
    const indicator = context.create('dnd', 'Ne pas déranger', 'notifications-disabled-symbolic');
    const settings = new context.Gio.Settings({schema_id: 'org.gnome.desktop.notifications'});
    indicator.menu.addMenuItem(createMenuHeader(context, {
        title: 'Ne pas déranger', iconName: 'notifications-disabled-symbolic',
    }).item);
    const concentration = createMenuRow(context, {
        label: 'Quitter le mode concentration',
        onActivate: () => context.settings.set_boolean(CONCENTRATION, false),
    });
    indicator.menu.addMenuItem(concentration);
    indicator.menu.addMenuItem(createMenuRow(context, {
        label: 'Réactiver les notifications',
        onActivate: () => {
            if (!settings.set_boolean('show-banners', true))
                context.notifyError('Ne pas déranger', 'Impossible de réactiver les notifications.');
        },
    }));
    addMenuFooter(indicator.menu, context, 'Paramètres des notifications',
        () => context.openSettings('notifications'));
    const sync = () => {
        indicator.setVisible(!settings.get_boolean('show-banners'));
        concentration.visible = context.settings.get_boolean(CONCENTRATION);
        indicator.setAccessibleName(concentration.visible ? 'Mode concentration activé' : 'Ne pas déranger activé');
    };
    context.cleanup.connect(context.settings, `changed::${CONCENTRATION}`, sync);
    context.cleanup.connect(settings, 'changed::show-banners', sync);
    sync();
}

function lockKeys(context: IndicatorContext): void {
    const indicator = context.create('lock-keys', 'Verrouillage du clavier', 'input-keyboard-symbolic');
    const keymap = context.seat.get_keymap();
    indicator.menu.addMenuItem(createMenuHeader(context, {
        title: 'Verrouillage du clavier', iconName: 'input-keyboard-symbolic',
    }).item);
    const capsRow = createMenuRow(context, {label: 'Verr. Maj.'});
    const numRow = createMenuRow(context, {label: 'Verr. Num.'});
    indicator.menu.addMenuItem(capsRow);
    indicator.menu.addMenuItem(numRow);
    addMenuFooter(indicator.menu, context, 'Paramètres du clavier', () => context.openSettings('keyboard'));
    const sync = () => {
        const caps = keymap.get_caps_lock_state();
        const num = keymap.get_num_lock_state();
        indicator.setVisible(caps || num);
        indicator.setLabel([caps ? 'Maj' : '', num ? 'Num' : ''].filter(Boolean).join(' · '));
        const state = `Verr. Maj. ${caps ? 'activé' : 'désactivé'}, Verr. Num. ${num ? 'activé' : 'désactivé'}`;
        indicator.setAccessibleName(state);
        capsRow.rowLabel.text = `Verr. Maj. : ${caps ? 'activé' : 'désactivé'}`;
        numRow.rowLabel.text = `Verr. Num. : ${num ? 'activé' : 'désactivé'}`;
    };
    context.cleanup.connect(keymap, 'state-changed', sync);
    sync();
}

export function createNativeIndicators(context: IndicatorContext): void {
    if (context.enabled('microphone'))
        microphone(context);
    if (context.enabled('vpn'))
        nativeChoices(context, 'vpn', 'VPN', 'network-vpn-symbolic', context.vpnToggle);
    if (context.enabled('dnd'))
        doNotDisturb(context);
    if (context.enabled('power-profile'))
        nativeChoices(context, 'power-profile', 'Mode d’alimentation', 'power-profile-balanced-symbolic',
            context.powerProfiles);
    if (context.enabled('lock-keys'))
        lockKeys(context);
}
