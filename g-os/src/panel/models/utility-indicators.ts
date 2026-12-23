import type {IndicatorContext} from './indicator-types.ts';
import {WORKSPACE_ICON, workspaceTitle} from '../../common/models/workspace-names.ts';
import {addMenuFooter, createMenuHeader, createMenuRow, createMenuSection} from './menu-layout.ts';
import { errorMessage as message, formatMinutesSeconds } from 'gnome-extension-framework/runtime';
import type { UtilityIndicatorService } from '../services/utility-service.ts';

function addRow(context: IndicatorContext, menu: any, label: string, onActivate?: () => void,
    options: {detail?: string; checked?: boolean; iconName?: string} = {}): any {
    const row = createMenuRow(context, {label, onActivate, ...options});
    menu.addMenuItem(row);
    return row;
}

function addHeader(context: IndicatorContext, menu: any, title: string, iconName: string): void {
    menu.addMenuItem(createMenuHeader(context, {title, iconName}).item);
}

function connect(context: IndicatorContext, emitter: any, signal: string, callback: (...args: any[]) => any): void {
    context.cleanup.connect(emitter, signal, callback);
}

export function createUtilityIndicators(context: IndicatorContext, service: UtilityIndicatorService): void {
    if (context.enabled('caffeine')) {
        const handle = context.create('caffeine', 'Anti-veille', 'weather-clear-symbolic');
        let rendered = '';
        const update = () => {
            const state = service.caffeine;
            handle.setVisible(true);
            handle.setIcon(state.active ? 'weather-clear-symbolic' : 'weather-clear-night-symbolic');
            handle.setAccessibleName(state.pending ? 'Anti-veille : activation en cours' : state.active ?
                `Anti-veille : activée pour ${state.minutes} minutes` : 'Anti-veille : désactivée');
            const signature = `${state.active}:${state.pending}:${state.minutes}`;
            if (signature === rendered)
                return;
            rendered = signature;
            handle.menu.removeAll();
            addHeader(context, handle.menu, 'Anti-veille', 'weather-clear-symbolic');
            addRow(context, handle.menu, 'Empêche l’inactivité et la veille, mais pas la déconnexion.');
            addRow(context, handle.menu, 'Désactiver', () => service.setCaffeine(0), {checked: !state.active && !state.pending});
            for (const minutes of [15, 30, 60, 120])
                addRow(context, handle.menu, `${minutes} minutes`, () => service.setCaffeine(minutes),
                    {checked: state.active && state.minutes === minutes});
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
            addHeader(context, handle.menu, 'Périphériques amovibles', 'drive-removable-media-symbolic');
            for (const mount of mounts) {
                const volume = mount.get_volume();
                const ejectSource: any = mount.can_eject() ? mount : volume?.can_eject() ? volume : null;
                const eject = Boolean(ejectSource);
                const available = eject || mount.can_unmount();
                addRow(context, handle.menu, mount.get_name(), available ? () => {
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
                } : undefined, {detail: available ? (eject ? 'Éjecter' : 'Démonter') : 'Déconnexion impossible'});
            }
        };
        for (const signal of ['mount-added', 'mount-removed', 'mount-changed', 'volume-changed', 'drive-changed'])
            connect(context, monitor, signal, update);
        update();
    }

    if (context.enabled('media')) {
        const handle = context.create('media', 'Médias', 'audio-x-generic-symbolic');
        const update = () => {
            const state = context.media.state();
            handle.setVisible(state.playerCount > 0 && (state.canPlay || state.playing));
            handle.setIcon(state.playing ? 'media-playback-start-symbolic' : 'media-playback-pause-symbolic');
            handle.setAccessibleName(state.title ? `Médias : ${state.title}` : 'Médias');
            handle.menu.removeAll();
            addHeader(context, handle.menu, 'Médias', 'audio-x-generic-symbolic');
            addRow(context, handle.menu, state.title || 'Titre inconnu', () => context.media.action('raise'),
                {detail: state.artist || 'Artiste inconnu'});
            if (state.canPrevious)
                addRow(context, handle.menu, 'Précédent', () => context.media.action('previous'));
            if (state.canPlay || state.playing)
                addRow(context, handle.menu, state.playing ? 'Pause' : 'Lire', () => context.media.action('playPause'));
            if (state.canNext)
                addRow(context, handle.menu, 'Suivant', () => context.media.action('next'));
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
        let rendered = '';
        let rows: any[] = [];
        const update = () => {
            const current = manager.get_active_workspace_index();
            const count = manager.n_workspaces;
            handle.setVisible(count > 0);
            const named = context.namedWorkspaces.get();
            handle.setIcon(named[current]?.icon ?? WORKSPACE_ICON);
            handle.setLabel(named[current]?.name ?? `${current + 1}/${count}`);
            handle.setAccessibleName(`Espace de travail ${current + 1} sur ${count}${named[current] ? ` : ${named[current].name}` : ''}`);
            const {CHECK, NONE} = context.PopupMenu.Ornament;
            // The row that was just clicked has to stay.
            rows.forEach((row, index) => row.setOrnament(index === current ? CHECK : NONE));
            const signature = JSON.stringify([count, named]);
            if (signature === rendered)
                return;
            rendered = signature;
            handle.menu.removeAll();
            addHeader(context, handle.menu, 'Espaces de travail', WORKSPACE_ICON);
            rows = Array.from({length: count}, (_, index) => addRow(context, handle.menu, workspaceTitle(named, index + 1), () => switchTo(index),
                {checked: index === current, iconName: named[index]?.icon ?? WORKSPACE_ICON}));
            addMenuFooter(handle.menu, context, 'Nommer les espaces…', () => context.openPreferences());
        };
        for (const signal of ['active-workspace-changed', 'workspace-added', 'workspace-removed', 'notify::n-workspaces'])
            connect(context, manager, signal, update);
        context.cleanup.add(context.namedWorkspaces.subscribe(update));
        /** What a finger has scrolled since the last change of workspace, in steps of a wheel. */
        let scrolled = 0;
        connect(context, handle.button, 'scroll-event', (_actor: any, event: any) => {
            // A step of the wheel comes twice, once in this form.
            if (event.get_flags() & context.Clutter.EventFlags.FLAG_POINTER_EMULATED)
                return context.Clutter.EVENT_STOP;
            const direction = event.get_scroll_direction();
            const scroll = context.Clutter.ScrollDirection;
            let delta = 0;
            if (direction === scroll.UP || direction === scroll.LEFT)
                delta = -1;
            else if (direction === scroll.DOWN || direction === scroll.RIGHT)
                delta = 1;
            else if (direction === scroll.SMOOTH) {
                const [x, y] = event.get_scroll_delta();
                scrolled += Math.abs(y) >= Math.abs(x) ? y : x;
                delta = Math.trunc(scrolled);
                scrolled = x === 0 && y === 0 ? 0 : scrolled - delta;
            }
            if (!delta)
                return context.Clutter.EVENT_STOP;
            switchTo(manager.get_active_workspace_index() + Math.sign(delta));
            return context.Clutter.EVENT_STOP;
        });
        update();
    }

    if (context.enabled('timer')) {
        const handle = context.create('timer', 'Minuteur', 'alarm-symbolic');
        let rendered = '';
        const update = () => {
            const state = service.timer;
            handle.setVisible(true);
            handle.setIcon('alarm-symbolic');
            handle.setLabel(state.running || state.paused ? formatMinutesSeconds(state.seconds) : '');
            handle.setAccessibleName(state.running || state.paused ?
                `Minuteur ${state.paused ? 'en pause' : 'en cours'} : ${formatMinutesSeconds(state.seconds)}` : 'Minuteur : inactif');
            const signature = `${state.running}:${state.paused}:${state.phase}:${state.nextPhase}`;
            if (signature === rendered)
                return;
            rendered = signature;
            handle.menu.removeAll();
            addHeader(context, handle.menu, 'Minuteur', 'alarm-symbolic');
            if (state.phase)
                addRow(context, handle.menu, state.phase === 'work' ? 'Pomodoro : travail' : 'Pomodoro : pause');
            if (state.running)
                addRow(context, handle.menu, 'Pause', () => service.pauseTimer());
            if (state.paused)
                addRow(context, handle.menu, 'Reprendre', () => service.resumeTimer());
            if (state.running || state.paused || state.nextPhase)
                addRow(context, handle.menu, 'Annuler', () => service.cancelTimer());
            handle.menu.addMenuItem(createMenuSection(context, 'Compte à rebours'));
            for (const minutes of [5, 15, 25, 50])
                addRow(context, handle.menu, `${minutes} minutes`, () => service.startTimer(minutes));
            handle.menu.addMenuItem(createMenuSection(context, 'Pomodoro'));
            addRow(context, handle.menu, state.nextPhase === 'work' ? 'Démarrer la prochaine session de travail' : 'Travailler (25 minutes)',
                () => service.startTimer(25, 'work'));
            addRow(context, handle.menu, state.nextPhase === 'break' ? 'Commencer la pause' : 'Faire une pause (5 minutes)',
                () => service.startTimer(5, 'break'));
        };
        context.cleanup.add(service.subscribe(update));
        update();
    }
}
