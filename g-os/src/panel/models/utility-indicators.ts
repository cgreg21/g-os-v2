import type {IndicatorContext} from './indicator-types.ts';
import {scrollSteps} from '../../common/models/scroll-steps.ts';
import {WORKSPACE_ICON, workspaceTitle} from '../../common/models/workspace-names.ts';
import {createMenuCard, createMenuHeader, createMenuRow, createMenuSection, createMenuTilesItem, type MenuHeaderOptions} from './menu-layout.ts';
import type {MenuTile} from '../components/menu-tiles.ts';
import {workspaceTiles} from './workspace-tiles.ts';
import {drawWindows} from '../../widget-system/services/chart-drawing.ts';
import { errorMessage as message, formatMinutesSeconds, signal } from 'gnome-extension-framework/runtime';
import type { UtilityIndicatorService } from '../services/utility-service.ts';

/** Adds the top of a menu; returns its texts, its icon and its item. */
function addHeader(context: IndicatorContext, menu: any, options: MenuHeaderOptions) {
    const header = createMenuHeader(context, options);
    menu.addMenuItem(header.item);
    return header;
}

/** Adds tiles that are given later, and again each time they change. */
function addTiles(context: IndicatorContext, menu: any, columns: number) {
    const tiles = signal<readonly MenuTile[]>([]);
    const item = createMenuTilesItem(context, tiles, columns);
    menu.addMenuItem(item);
    return {item, set: (next: readonly MenuTile[]) => tiles.set(next)};
}

const minutesText = (minutes: number): string => minutes < 60 ? `${minutes} min` : `${minutes / 60} h`;

function connect(context: IndicatorContext, emitter: any, signal: string, callback: (...args: any[]) => any): void {
    context.cleanup.connect(emitter, signal, callback);
}

export function createUtilityIndicators(context: IndicatorContext, service: UtilityIndicatorService): void {
    if (context.enabled('caffeine')) {
        const handle = context.create('caffeine', 'Anti-veille', 'weather-clear-symbolic');
        const header = addHeader(context, handle.menu, {title: 'Anti-veille', iconName: 'weather-clear-symbolic', checked: false,
            action: {label: 'Paramètres d’alimentation', activate: () => context.openSettings('power')}});
        const durations = addTiles(context, handle.menu, 4);
        let current = {on: false, minutes: 0};
        header.item.connect('toggled', (_item: unknown, on: boolean) => service.setCaffeine(on ? current.minutes || 60 : 0));
        const update = () => {
            const state = service.caffeine;
            handle.setVisible(true);
            handle.setIcon(state.active ? 'weather-clear-symbolic' : 'weather-clear-night-symbolic');
            handle.setAccessibleName(state.pending ? 'Anti-veille : activation en cours' : state.active ?
                `Anti-veille : activée pour ${state.minutes} minutes` : 'Anti-veille : désactivée');
            current = {on: state.active || state.pending, minutes: state.minutes};
            header.item.setToggleState(current.on);
            header.detail.text = current.on ? 'Veille empêchée' : 'Veille permise';
            durations.set([15, 30, 60, 120].map(minutes => ({key: String(minutes), label: minutesText(minutes),
                accessibleName: `Rester allumé ${minutes} minutes`, active: state.active && state.minutes === minutes,
                activate: () => service.setCaffeine(minutes)})));
        };
        context.cleanup.add(service.subscribe(update));
        update();
    }

    if (context.enabled('drives')) {
        const handle = context.create('drives', 'Périphériques amovibles', 'drive-removable-media-symbolic');
        const monitor = context.Gio.VolumeMonitor.get();
        const update = () => {
            const mounts = monitor.get_mounts().filter(mount => {
                const volume = mount.get_volume();
                const drive = volume?.get_drive();
                return Boolean(drive?.is_removable() || drive?.is_media_removable() ||
                    mount.can_eject() || volume?.can_eject());
            });
            handle.setVisible(mounts.length > 0);
            handle.setAccessibleName(`Périphériques amovibles : ${mounts.length}`);
            handle.menu.removeAll();
            addHeader(context, handle.menu, {title: 'Périphériques amovibles', iconName: 'drive-removable-media-symbolic',
                detail: 'Un clic déconnecte'});
            const card = createMenuCard(context);
            handle.menu.addMenuItem(card);
            for (const mount of mounts) {
                const volume = mount.get_volume();
                const ejectSource: any = mount.can_eject() ? mount : volume?.can_eject() ? volume : null;
                const eject = Boolean(ejectSource);
                const available = eject || mount.can_unmount();
                card.addMenuItem(createMenuRow(context, {label: mount.get_name(), iconName: eject ? 'media-eject-symbolic' : 'drive-removable-media-symbolic',
                    detail: available ? (eject ? 'Éjecter' : 'Démonter') : 'Déconnexion impossible', onActivate: available ? () => {
                    const callback = (source: any, result: any) => {
                        try {
                            if (eject)
                                source.eject_with_operation_finish(result);
                            else
                                source.unmount_with_operation_finish(result);
                        } catch (error) {
                            service.reportError('Impossible de déconnecter le périphérique', message(error));
                        }
                    };
                    try {
                        if (eject)
                            ejectSource.eject_with_operation(context.Gio.MountUnmountFlags.NONE, null, null, callback);
                        else
                            mount.unmount_with_operation(context.Gio.MountUnmountFlags.NONE, null, null, callback);
                    } catch (error) {
                        service.reportError('Impossible de déconnecter le périphérique', message(error));
                    }
                } : undefined}));
            }
        };
        for (const signal of ['mount-added', 'mount-removed', 'mount-changed', 'volume-changed', 'drive-changed'])
            connect(context, monitor, signal, update);
        update();
    }

    if (context.enabled('media')) {
        const handle = context.create('media', 'Médias', 'audio-x-generic-symbolic');
        const header = addHeader(context, handle.menu, {title: 'Médias', iconName: 'audio-x-generic-symbolic',
            action: {label: 'Ouvrir le lecteur', iconName: 'go-next-symbolic', activate: () => context.media.action('raise')}});
        const controls = addTiles(context, handle.menu, 3);
        const update = () => {
            const state = context.media.state();
            handle.setVisible(state.playerCount > 0 && (state.canPlay || state.playing));
            handle.setIcon(state.playing ? 'media-playback-start-symbolic' : 'media-playback-pause-symbolic');
            handle.setAccessibleName(state.title ? `Médias : ${state.title}` : 'Médias');
            header.title.text = state.title || 'Titre inconnu';
            header.detail.text = state.artist || 'Artiste inconnu';
            controls.set([
                {key: 'previous', label: 'Précédent', iconOnly: true, iconName: 'media-skip-backward-symbolic', sensitive: state.canPrevious,
                    activate: () => context.media.action('previous')},
                {key: 'play', label: state.playing ? 'Pause' : 'Lire', iconOnly: true, active: state.playing,
                    iconName: state.playing ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic',
                    sensitive: state.canPlay || state.playing, activate: () => context.media.action('playPause')},
                {key: 'next', label: 'Suivant', iconOnly: true, iconName: 'media-skip-forward-symbolic', sensitive: state.canNext,
                    activate: () => context.media.action('next')},
            ]);
        };
        context.cleanup.add(context.media.subscribe(update));
        update();
    }

    if (context.enabled('workspaces')) {
        const handle = context.create('workspaces', 'Espaces de travail', WORKSPACE_ICON);
        const manager = context.workspaceManager;
        const switchTo = (index: number) => {
            if (index >= 0 && index < manager.n_workspaces)
                manager.get_workspace_by_index(index)?.activate(context.timestamp());
        };
        const header = addHeader(context, handle.menu, {title: 'Espaces de travail', iconName: WORKSPACE_ICON,
            action: {label: 'Nommer les espaces', iconName: 'document-edit-symbolic', activate: () => context.openPreferences()}});
        const spaces = addTiles(context, handle.menu, 3);
        const update = () => {
            const current = manager.get_active_workspace_index();
            const count = manager.n_workspaces;
            handle.setVisible(count > 0);
            const named = context.namedWorkspaces.get();
            handle.setIcon(named[current]?.icon ?? WORKSPACE_ICON);
            handle.setLabel(named[current]?.name ?? `${current + 1}/${count}`);
            handle.setAccessibleName(`Espace de travail ${current + 1} sur ${count}${named[current] ? ` : ${named[current].name}` : ''}`);
            header.detail.text = workspaceTitle(named, current + 1);
            // The windows only matter while they are seen.
            const windows = (index: number) => handle.menu.isOpen ? context.workspaceWindows(index) : [];
            spaces.set(workspaceTiles(named, count, current).map(tile => ({...tile, picture: drawWindows(windows(tile.index)), activate: () => switchTo(tile.index)})));
        };
        for (const signal of ['active-workspace-changed', 'workspace-added', 'workspace-removed', 'notify::n-workspaces'])
            connect(context, manager, signal, update);
        context.cleanup.add(context.namedWorkspaces.subscribe(update));
        connect(context, handle.menu, 'open-state-changed', update);
        /** What a finger has scrolled since the last change of workspace, in steps of a wheel. */
        let scrolled = 0;
        connect(context, handle.button, 'scroll-event', (_actor: any, event: any) => {
            const steps = scrollSteps(event, context.Clutter);
            if (steps === null)
                return context.Clutter.EVENT_STOP;
            // A wheel goes one by one, whatever was left by the fingers.
            scrolled = Number.isInteger(steps) ? steps : scrolled + steps;
            const delta = Math.trunc(scrolled);
            scrolled -= delta;
            if (!delta)
                return context.Clutter.EVENT_STOP;
            switchTo(manager.get_active_workspace_index() + Math.sign(delta));
            return context.Clutter.EVENT_STOP;
        });
        update();
    }

    if (context.enabled('timer')) {
        const handle = context.create('timer', 'Minuteur', 'alarm-symbolic');
        const header = addHeader(context, handle.menu, {title: 'Minuteur', iconName: 'alarm-symbolic'});
        const actions = addTiles(context, handle.menu, 2);
        handle.menu.addMenuItem(createMenuSection(context, 'Compte à rebours'));
        addTiles(context, handle.menu, 4).set([5, 15, 25, 50].map(minutes => ({key: String(minutes), label: minutesText(minutes),
            accessibleName: `Minuteur de ${minutes} minutes`, activate: () => service.startTimer(minutes)})));
        handle.menu.addMenuItem(createMenuSection(context, 'Pomodoro'));
        const pomodoro = addTiles(context, handle.menu, 2);
        const update = () => {
            const state = service.timer;
            handle.setVisible(true);
            handle.setIcon('alarm-symbolic');
            handle.setLabel(state.running || state.paused ? formatMinutesSeconds(state.seconds) : '');
            handle.setAccessibleName(state.running || state.paused ?
                `Minuteur ${state.paused ? 'en pause' : 'en cours'} : ${formatMinutesSeconds(state.seconds)}` : 'Minuteur : inactif');
            const counting = state.running || state.paused;
            header.value.text = counting ? formatMinutesSeconds(state.seconds) : '';
            header.detail.text = !counting ? '' : state.paused ? 'En pause' :
                state.phase === 'work' ? 'Travail' : state.phase === 'break' ? 'Pause du pomodoro' : 'En cours';
            actions.item.visible = counting || Boolean(state.nextPhase);
            actions.set([
                ...(counting ? [state.running ?
                    {key: 'pause', label: 'Pause', iconName: 'media-playback-pause-symbolic', activate: () => service.pauseTimer()} :
                    {key: 'resume', label: 'Reprendre', iconName: 'media-playback-start-symbolic', activate: () => service.resumeTimer()}] : []),
                {key: 'cancel', label: 'Annuler', iconName: 'media-playback-stop-symbolic', activate: () => service.cancelTimer()},
            ]);
            pomodoro.set([
                {key: 'work', label: 'Travail · 25 min', active: state.nextPhase === 'work',
                    accessibleName: state.nextPhase === 'work' ? 'Démarrer la prochaine session de travail' : 'Travailler 25 minutes',
                    activate: () => service.startTimer(25, 'work')},
                {key: 'break', label: 'Pause · 5 min', active: state.nextPhase === 'break',
                    accessibleName: state.nextPhase === 'break' ? 'Commencer la pause' : 'Faire une pause de 5 minutes',
                    activate: () => service.startTimer(5, 'break')},
            ]);
        };
        context.cleanup.add(service.subscribe(update));
        update();
    }
}
