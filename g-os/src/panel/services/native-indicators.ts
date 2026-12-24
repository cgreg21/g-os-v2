import type Clutter from 'gi://Clutter';
import type {IndicatorContext, NativeIndicatorToggle} from '../models/indicator-types.ts';
import {createMenuCard, createMenuHeader, createMenuRow} from '../models/menu-layout.ts';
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
    const header = createMenuHeader(context, {title: 'Microphone', iconName: 'audio-input-microphone-symbolic', checked: true,
        action: {label: 'Paramètres du son', activate: () => context.openSettings('sound')}});
    header.item.connect('toggled', () => {
        if (!source)
            return;
        const muted = source.is_muted || source.volume === 0;
        if (muted && source.volume === 0) {
            source.set_volume(Math.round(mixer.get_vol_max_norm() * 0.25));
            source.push_volume();
        }
        source.change_is_muted(!muted);
        refresh();
    });
    indicator.menu.addMenuItem(header.item);
    function refresh(): void {
        const muted = !source || source.is_muted || source.volume === 0;
        // Match Shell's input slider: hardware availability is not recording.
        const recording = source ? mixer.get_source_outputs().filter(output =>
            !['org.gnome.VolumeControl', 'org.PulseAudio.pavucontrol'].includes(output.get_application_id())) : [];
        indicator.setVisible(recording.length > 0);
        indicator.setIcon(muted ? 'microphone-sensitivity-muted-symbolic' : 'audio-input-microphone-symbolic');
        indicator.setAccessibleName(muted ? 'Microphone utilisé, son coupé' : 'Microphone utilisé');
        const listeners = [...new Set(recording.map(output => output.get_name()).filter(Boolean))].join(', ');
        header.item.setToggleState(!muted);
        header.detail.text = muted ? 'Coupé' : listeners ? `Écouté par ${listeners}` : 'Écouté';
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
    const header = createMenuHeader(context, {title, iconName, action: {
        label: id === 'vpn' ? 'Paramètres réseau' : 'Paramètres d’alimentation',
        activate: () => context.openSettings(id === 'vpn' ? 'network' : 'power'),
    }});
    indicator.menu.addMenuItem(header.item);
    const card = createMenuCard(context);
    indicator.menu.addMenuItem(card);
    const holder = createMenuRow(context, {label: ''});
    holder.rowLabel.hide();
    card.addMenuItem(holder);
    const status = createMenuRow(context, {label: 'Commandes indisponibles'});
    card.addMenuItem(status);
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
    const header = createMenuHeader(context, {title: 'Ne pas déranger', iconName: 'notifications-disabled-symbolic', checked: true,
        action: {label: 'Paramètres des notifications', activate: () => context.openSettings('notifications')}});
    header.item.connect('toggled', (_item: unknown, on: boolean) => {
        if (!settings.set_boolean('show-banners', !on))
            context.notifyError('Ne pas déranger', 'Impossible de réactiver les notifications.');
    });
    indicator.menu.addMenuItem(header.item);
    const concentration = createMenuRow(context, {
        label: 'Quitter le mode concentration', iconName: 'window-close-symbolic',
        onActivate: () => context.settings.set_boolean(CONCENTRATION, false),
    });
    indicator.menu.addMenuItem(concentration);
    const sync = () => {
        const quiet = !settings.get_boolean('show-banners');
        indicator.setVisible(quiet);
        header.item.setToggleState(quiet);
        concentration.visible = context.settings.get_boolean(CONCENTRATION);
        header.detail.text = concentration.visible ? 'Mode concentration' : 'Les notifications attendent dans la liste';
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
        action: {label: 'Paramètres du clavier', activate: () => context.openSettings('keyboard')},
    }).item);
    const card = createMenuCard(context);
    indicator.menu.addMenuItem(card);
    const capsRow = createMenuRow(context, {label: 'Verr. Maj.', trailing: ''});
    const numRow = createMenuRow(context, {label: 'Verr. Num.', trailing: ''});
    card.addMenuItem(capsRow);
    card.addMenuItem(numRow);
    const sync = () => {
        const caps = keymap.get_caps_lock_state();
        const num = keymap.get_num_lock_state();
        indicator.setVisible(caps || num);
        indicator.setLabel([caps ? 'Maj' : '', num ? 'Num' : ''].filter(Boolean).join(' · '));
        const state = `Verr. Maj. ${caps ? 'activé' : 'désactivé'}, Verr. Num. ${num ? 'activé' : 'désactivé'}`;
        indicator.setAccessibleName(state);
        capsRow.rowTrailing.text = caps ? 'Activé' : 'Désactivé';
        numRow.rowTrailing.text = num ? 'Activé' : 'Désactivé';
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
