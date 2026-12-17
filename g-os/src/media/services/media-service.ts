import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ResourceScope, connectGObjectSignal} from 'gnome-extension-framework/runtime';
import type {Service} from '../../app/service.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import type {WidgetInstancesService} from '../../widget-system/services/instances-service.ts';
import type {WidgetApiExtensions} from '../../widget-system/models/api-extensions.ts';

export type MediaState = {
    player: any;
    title: string;
    artist: string;
    identity: string;
    cover: string;
    playing: boolean;
    canPlay: boolean;
    canPrevious: boolean;
    canNext: boolean;
    playerCount: number;
};

/**
 * The MPRIS players GNOME shows in its message list, followed while something needs them: the media indicator
 * of the panel, a media widget, or a view retained by a widget. Gives widgets the `media` part of their api.
 */
export class MediaService implements Service {
    private readonly scope = new ResourceScope();
    private source: any = null;
    private sourceScope: ResourceScope | null = null;
    private readonly players = new Map<any, ResourceScope>();
    private selected: any = null;
    private users = 0;
    private readonly listeners = new Set<() => void>();

    constructor(private readonly settings: SettingsService, private readonly instances: WidgetInstancesService,
        private readonly extensions: WidgetApiExtensions) {}

    start(): void {
        this.settings.watch(['panel-show-media'], () => this.sync(), this.scope);
        this.scope.add(this.instances.instances.subscribe(() => this.sync()));
        this.extensions.provide('media', {
            state: () => this.state(),
            action: (action) => this.action(action),
            cycle: () => this.cycle(),
            retain: () => {
                this.users++;
                this.sync();
                let released = false;
                return () => {
                    if (released)
                        return;
                    released = true;
                    this.users--;
                    this.sync();
                };
            },
            subscribe: (callback) => {
                this.listeners.add(callback);
                return () => this.listeners.delete(callback);
            },
        }, this.scope);
        this.sync();
    }

    stop(): void {
        this.scope.dispose();
        this.stopTracking();
        this.listeners.clear();
    }

    private stopTracking(): void {
        this.sourceScope?.dispose();
        this.sourceScope = null;
        for (const scope of this.players.values())
            scope.dispose();
        this.players.clear();
        this.source = null;
        this.selected = null;
    }

    private sync(): void {
        const enabled = this.users > 0 || this.settings.bool('panel-show-media') ||
            this.instances.instances.get().some((instance) => instance.enabled && instance.widget === 'media');
        const source = enabled ? (Main.panel.statusArea as any)?.dateMenu?._messageList?._messageView?._mediaSource ?? null : null;
        if (source !== this.source) {
            this.stopTracking();
            this.source = source;
            if (source) {
                this.sourceScope = new ResourceScope();
                for (const name of ['player-added', 'player-removed'])
                    connectGObjectSignal(source, name, () => this.sync(), this.sourceScope);
            }
        }
        const players = source?.players ?? [];
        for (const [player, scope] of this.players) {
            if (!players.includes(player)) {
                this.players.delete(player);
                scope.dispose();
            }
        }
        for (const player of players) {
            if (!this.players.has(player)) {
                const scope = new ResourceScope();
                connectGObjectSignal(player, 'changed', () => this.refresh(), scope);
                this.players.set(player, scope);
            }
        }
        this.refresh();
    }

    state(): MediaState {
        const players = [...this.players.keys()].filter((player) => {
            try {
                return player.canPlay && typeof player.status === 'string';
            } catch {
                return false;
            }
        });
        const player = players.includes(this.selected) ? this.selected
            : players.find((candidate) => candidate.status === 'Playing') ?? players[0] ?? null;
        return {
            player,
            title: player?.trackTitle || 'Aucune lecture',
            artist: player?.trackArtists?.join(', ') || (player ? 'Artiste inconnu' : 'Aucun lecteur actif'),
            identity: player?.app?.get_name() || player?.source?.title || 'Lecteur média',
            cover: player?.trackCoverUrl || '',
            playing: player?.status === 'Playing',
            canPlay: Boolean(player?.canPlay),
            canPrevious: Boolean(player?.canGoPrevious),
            canNext: Boolean(player?.canGoNext),
            playerCount: players.length,
        };
    }

    private refresh(): void {
        for (const listener of [...this.listeners])
            listener();
    }

    cycle(): void {
        const players = [...this.players.keys()];
        if (players.length < 2)
            return;
        const index = players.indexOf(this.state().player);
        this.selected = players[(index + 1) % players.length];
        this.refresh();
    }

    action(action: string): void {
        const state = this.state();
        const allowed: Record<string, boolean> = {playPause: state.canPlay, previous: state.canPrevious, next: state.canNext,
            raise: Boolean(state.player)};
        if (allowed[action])
            state.player[action]();
    }

}
