import {conceal, reveal} from '../../common/services/motion.ts';
import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {readAppFolders, writeAppFolders} from '../../common/models/app-folders.ts';
import {DragSession} from 'gnome-extension-framework/runtime';
import {LinearReorderAdapter} from 'gnome-extension-framework/runtime';
import {DockItem} from '../models/dock-item.ts';
import {dockRemovalFor, isOutsideDock, type DockRemoval} from './dock-removal.ts';

type DockReorderActor = Clutter.Actor & {
    dockFocusKey: string;
    app?: {get_id(): string};
    appFolderId?: string;
    _delegate?: unknown;
};

interface DockReorderState {
    button: DockReorderActor;
    buttons: DockReorderActor[];
    sourceIndex: number;
    targetIndex: number;
    placement: LinearReorderAdapter<DockReorderActor>;
    slots: LinearReorderAdapter<DockReorderActor>['slots'];
    groupSource?: number;
    groupTarget?: DockReorderActor | null;
    groupPreviewActive?: boolean;
    grouped?: {sourceId: string; targetId?: string; folderId?: string};
    /** Stage point where the pointer was released, once the drop really happened (Escape never sets it). */
    released?: [number, number];
    /** Whether a target of the Shell accepted the drop. */
    accepted?: boolean;
    dropMonitor?: object;
}

export function withDockOrder(Base) {
    return class extends Base {
        _configureDockOrder(screen) {
            const saved = this._settings.get_strv('dock-item-order');
            const buttons = screen.dock.get_children().filter(button => button.dockFocusKey);
            if (saved.length > 0) {
                const ranks = new Map(saved.map((key, index) => [key, index]));
                buttons.sort((first, second) =>
                    (ranks.get(first.dockFocusKey) ?? saved.length) - (ranks.get(second.dockFocusKey) ?? saved.length));
                for (const child of screen.dock.get_children()) {
                    if (!child.dockFocusKey) {
                        screen.dock.remove_child(child);
                        child.destroy();
                    }
                }
                buttons.forEach((button, index) => screen.dock.set_child_at_index(button, index));
                screen.appButtons = buttons.filter(button => button.app);
                screen.folderButtons = buttons.filter(button => button.folderUri);
            }
            for (const button of buttons) {
                if (button.widgetInstance?.locked)
                    continue;
                if (!button._delegate) {
                    if (button.app) {
                        button._delegate = button;
                    } else {
                        const icon = button.get_child();
                        button._delegate = {getDragActorSource: () => icon};
                    }
                }
                this._attachDockReorder(screen, button,
                    () => screen.dock.get_children().filter(candidate => candidate.dockFocusKey),
                    targetIndex => this._commitDockOrder(screen, button, targetIndex));
                if (button.app || button.appFolderId)
                    this._attachApplicationDrop(screen, button);
            }
        }

        _attachApplicationDrop(screen, button) {
            const accepts = (source, x, y) => {
                const [width, height] = button.get_transformed_size();
                const id = source?.app?.get_id();
                return this._settings.is_writable('dock-app-folders') && id &&
                    id !== button.app?.get_id() && source !== button._delegate &&
                    (!screen.reorder || (screen.reorder.groupTarget === button && screen.reorder.groupPreviewActive)) &&
                    x >= width * 0.25 && x <= width * 0.75 && y >= height * 0.2 && y <= height * 0.8;
            };
            DockItem.for(button, screen).registerDropTarget({
                handleDragOver: (source, actor, x, y) => {
                    const accepted = accepts(source, x, y);
                    if (accepted) {
                        button.add_style_pseudo_class('drop');
                        this._revealDock(screen);
                    } else {
                        button.remove_style_pseudo_class('drop');
                    }
                    return accepted ? DND.DragMotionResult.MOVE_DROP : DND.DragMotionResult.CONTINUE;
                },
                acceptDrop: (source, actor, x, y) => {
                    button.remove_style_pseudo_class('drop');
                    if (!accepts(source, x, y))
                        return false;
                    const sourceId = source.app.get_id();
                    const targetId = button.app?.get_id();
                    const folderId = button.appFolderId;
                    if (screen.reorder)
                        screen.reorder.grouped = {sourceId, targetId, folderId};
                    else
                        this._deferDockDrop(screen, () => this._groupDockApplications(sourceId, targetId, folderId, screen));
                    return true;
                },
            });
        }

        _deferDockDrop(screen, callback, surviveScreenDisposal = false) {
            const sources = surviveScreenDisposal
                ? (this._deferredDockDrops ??= new Set())
                : (screen.dropSources ??= new Set());
            const id = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                sources.delete(id);
                if ((surviveScreenDisposal || !screen.disposed) && this._settings)
                    callback();
                return GLib.SOURCE_REMOVE;
            });
            sources.add(id);
        }

        _clearDockGroupPreview(screen) {
            const state = screen.reorder;
            if (!state)
                return;
            if (state.groupSource)
                GLib.source_remove(state.groupSource);
            state.groupSource = 0;
            state.groupTarget?.remove_style_pseudo_class('drop');
            state.groupTarget = null;
            state.groupPreviewActive = false;
        }

        _commitDockOrder(screen, button, targetIndex) {
            if (!this._settings.is_writable('dock-item-order'))
                return;
            const visible = screen.dock.get_children().filter(candidate => candidate.dockFocusKey)
                .map(candidate => candidate.dockFocusKey);
            const desired = visible.filter(key => key !== button.dockFocusKey);
            desired.splice(targetIndex, 0, button.dockFocusKey);
            const visibleKeys = new Set(visible);
            const saved = [...new Set([...this._settings.get_strv('dock-item-order'), ...visible])];
            let index = 0;
            const order = saved.map(key => visibleKeys.has(key) ? desired[index++] : key);
            const favoriteIds = desired.filter(key => key.startsWith('app:') && this._favorites.isFavorite(key.slice(4)))
                .map(key => key.slice(4));
            const folders = desired.filter(key => key.startsWith('folder:')).map(key => key.slice(7));
            this._settings.set_strv('dock-item-order', order);
            if (button.app && this._favorites.isFavorite(button.app.get_id())) {
                const favoriteIndex = favoriteIds.indexOf(button.app.get_id());
                if (favoriteIndex !== this._favorites.getFavorites().findIndex(app => app.get_id() === button.app.get_id()))
                    this._favorites.moveFavoriteToPos(button.app.get_id(), favoriteIndex);
            }
            if (button.folderUri && this._settings.is_writable('dock-folders') &&
                folders.join('\n') !== this._settings.get_strv('dock-folders').join('\n'))
                this._settings.set_strv('dock-folders', folders);
        }

        _attachDockReorder(screen, button, getButtons, commit) {
            if (!screen.dock._delegate) {
                screen.interactionDnd.registerTarget(screen.dock, {
                    handleDragOver: source => (screen.reorder || (source?.app && this._settings.is_writable('dock-app-folders')))
                        ? DND.DragMotionResult.MOVE_DROP : DND.DragMotionResult.CONTINUE,
                    acceptDrop: source => {
                        if (screen.reorder)
                            return source === screen.reorder.button || source === screen.reorder.button._delegate;
                        if (!source?.app)
                            return false;
                        if (this._isOverviewAppGridSource(source)) {
                            const appId = source.app.get_id();
                            if (!global.settings.is_writable('favorite-apps'))
                                return false;
                            this._deferDockDrop(screen, () => {
                                if (!this._favorites.isFavorite(appId))
                                    this._favorites.addFavorite(appId);
                            }, true);
                            return true;
                        }
                        if (source.folderId) {
                            if (!this._settings.is_writable('dock-app-folders'))
                                return false;
                            const folders = readAppFolders(this._settings);
                            const folder = folders.find(item => item.id === source.folderId);
                            if (!folder)
                                return false;
                            folder.apps = folder.apps.filter(id => id !== source.app.get_id());
                            if (!this._favorites.isFavorite(source.app.get_id()))
                                this._favorites.addFavorite(source.app.get_id());
                            return writeAppFolders(this._settings, folders);
                        }
                        return this._groupDockApplications(source.app.get_id(), null, null, screen);
                    },
                }, screen.lifecycle);
            }
            let cancelled = false;
            const session = new DragSession<DockReorderState>((state, success) => {
                if (screen.reorder !== state)
                    return;
                const wasCancelled = !success;
                this._clearDockGroupPreview(screen);
                screen.reorder = null;
                if (state.dropMonitor)
                    DND.removeDragMonitor(state.dropMonitor);
                for (const candidate of state.buttons) {
                    screen.lifecycle.animations.cancel(`dock-reorder:${candidate.dockFocusKey}`);
                    candidate.remove_all_transitions();
                    candidate.translation_x = 0;
                    candidate.translation_y = 0;
                }
                button.opacity = 255;
                const removal = state.released && !state.accepted && isOutsideDock(screen, state.released)
                    ? dockRemovalFor(this, button) : null;
                if (removal && !screen.disposed) {
                    this._removeDockItem(screen, button, removal);
                    return;
                }
                if (!screen.disposed) {
                    if (screen.rebuildPending || (!wasCancelled && (state.grouped || state.targetIndex !== state.sourceIndex))) {
                        this._deferDockDrop(screen, () => {
                            if (!wasCancelled && state.grouped) {
                                const {sourceId, targetId, folderId} = state.grouped;
                                this._groupDockApplications(sourceId, targetId, folderId, screen);
                            } else if (!wasCancelled && state.targetIndex !== state.sourceIndex) {
                                commit(state.targetIndex);
                            }
                            if (!screen.disposed && screen.rebuildPending)
                                this._queueDockRebuild();
                        });
                    }
                    this._queueDockHide(screen);
                }
            });
            const finish = (wasCancelled: boolean) => session.finish(!wasCancelled);
            DockItem.for(button, screen).registerDragSource({
                St,
                Clutter,
                callbacks: {
                    onBegin: () => {
                        cancelled = false;
                        screen.magnification?.reset();
                        const placement = new LinearReorderAdapter<DockReorderActor>(getButtons(), button,
                            screen.position === 0 ? 0 : 1);
                        const state: DockReorderState = {
                            button, buttons: placement.items, sourceIndex: placement.sourceIndex,
                            targetIndex: placement.sourceIndex, slots: placement.slots, placement,
                        };
                        session.begin(state);
                        screen.reorder = state;
                        state.dropMonitor = {
                            dragMotion: () => DND.DragMotionResult.CONTINUE,
                            dragDrop: (event: any) => {
                                state.released = event.clutterEvent.get_coords().slice(0, 2);
                                return DND.DragDropResult.CONTINUE;
                            },
                        };
                        DND.addDragMonitor(state.dropMonitor);
                        button.opacity = 0;
                        conceal(screen.tooltip);
                        this._revealDock(screen);

                    },
                    onMotion: event => {
                        const state = screen.reorder;
                        if (!state || screen.disposed)
                            return;
                        const axis = screen.position === 0 ? 0 : 1;
                        const coordinate = axis === 0 ? event.x : event.y;
                        const grouping = button.app && this._settings.is_writable('dock-app-folders')
                            ? state.buttons.find((candidate, index) => candidate !== button && (candidate.app || candidate.appFolderId) &&
                                event.x >= state.slots[index].position[0] + state.slots[index].size[0] * 0.25 &&
                                event.x <= state.slots[index].position[0] + state.slots[index].size[0] * 0.75 &&
                                event.y >= state.slots[index].position[1] + state.slots[index].size[1] * 0.2 &&
                                event.y <= state.slots[index].position[1] + state.slots[index].size[1] * 0.8)
                            : null;
                        const refreshPreview = state.groupPreviewActive && grouping !== state.groupTarget;
                        if (grouping !== state.groupTarget) {
                            this._clearDockGroupPreview(screen);
                            if (grouping) {
                                state.groupTarget = grouping;
                                state.groupSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 350, () => {
                                    state.groupSource = 0;
                                    if (screen.disposed || screen.reorder !== state)
                                        return GLib.SOURCE_REMOVE;
                                    grouping.add_style_pseudo_class('drop');
                                    state.groupPreviewActive = true;
                                    for (const candidate of state.buttons) {
                                        screen.lifecycle.animations.cancel(`dock-reorder:${candidate.dockFocusKey}`);
                                        candidate.remove_all_transitions();
                                        candidate.translation_x = 0;
                                        candidate.translation_y = 0;
                                    }
                                    return GLib.SOURCE_REMOVE;
                                });
                            }
                        }
                        const targetIndex = state.placement.resolve(coordinate);
                        if (targetIndex === null)
                            return;
                        if (targetIndex === state.targetIndex && !refreshPreview)
                            return;
                        state.targetIndex = targetIndex;
                        const motion = St.Settings.get();
                        const reduced = 'ReducedMotion' in St &&
                            (motion.reduced_motion ?? motion.reducedMotion) === St.ReducedMotion.REDUCE;
                        for (const {actor: candidate, x, y} of state.placement.translations(targetIndex)) {
                            screen.lifecycle.animations.animate(`dock-reorder:${candidate.dockFocusKey}`, candidate, {
                                translation_x: x,
                                translation_y: y,
                            }, {
                                durationMs: motion.enable_animations && !reduced ? 120 : 0,
                                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                            });
                        }

                    },
                    onCancelled: () => { cancelled = true; },
                    onEnd: accepted => {
                        if (screen.reorder?.button === button)
                            screen.reorder.accepted = accepted;
                        finish(cancelled);
                    },
                    onDestroy: () => {
                        if (screen.reorder?.button === button)
                            finish(true);
                    },
                },
            });
            screen.lifecycle.add(() => {
                if (screen.reorder?.button === button)
                    finish(true);
            });
            const animationKey = `dock-reorder:${button.dockFocusKey}`;
            // The button owns this one-shot destroy handler. Let Clutter
            // release it with the actor instead of disconnecting from a disposed
            // St.Button during screen teardown.
            button.connect('destroy', () => screen.lifecycle.animations.cancel(animationKey));
        }

        /** Animates an item leaving the Dock (shrinking and fading), then applies its removal. */
        _removeDockItem(screen, button, removal: DockRemoval) {
            const motion = St.Settings.get();
            const reduced = 'ReducedMotion' in St &&
                (motion.reduced_motion ?? motion.reducedMotion) === St.ReducedMotion.REDUCE;
            const duration = motion.enable_animations && !reduced ? 180 : 0;
            const done = () => {
                if (!screen.disposed)
                    removal.run();
                this._queueDockRebuild();
            };
            button.remove_all_transitions();
            button.set_pivot_point(0.5, 0.5);
            if (duration === 0) {
                done();
                return;
            }
            button.ease({
                opacity: 0,
                scale_x: 0.4,
                scale_y: 0.4,
                duration,
                mode: Clutter.AnimationMode.EASE_IN_QUAD,
                onComplete: done,
            });
        }

        _isOverviewAppGridSource(source) {
            const appDisplay = Main.overview._overview?.controls?.appDisplay;
            return Boolean(appDisplay?.contains?.(source));
        }

    };
}
