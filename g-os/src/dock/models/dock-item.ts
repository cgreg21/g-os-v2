import {registerShadowDragSource, type ShadowDragSourceOptions} from 'gnome-extension-framework/ui';
import type {DropTargetDelegate} from 'gnome-extension-framework/ui';
import {bindContextMenu} from 'gnome-extension-framework/runtime';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';

/**
 * Shared interaction contract for dock items.
 *
 * GNOME actor classes remain untouched: AppIcon keeps its native app behavior,
 * while St.Button keeps its own activation and accessibility behavior.
 */
export class DockItem {
    private static readonly instances = new WeakMap<object, DockItem>();

    readonly actor: any;
    readonly screen: any;
    private readonly cleanup = new ResourceScope();
    private readonly boundMenus = new WeakSet<object>();
    private tooltipUpdater: ((coordinates?: [number, number] | null) => void) | null = null;
    private contextMenu: any = null;
    private actionCleanup: ResourceScope | null = null;
    private disposed = false;

    private constructor(actor: any, screen: any) {
        this.actor = actor;
        this.screen = screen;
        this.actor.add_style_class_name?.('g-os-dock-item');

        const destroySignal = actor.connect('destroy', () => this.dispose());
        this.cleanup.add(() => {
            try {
                actor.disconnect(destroySignal);
            } catch {
                // The actor may already be finalizing.
            }
        });
        screen.lifecycle?.add(() => this.dispose());
    }

    static for(actor: any, screen: any): DockItem {
        let item = this.instances.get(actor);
        if (!item) {
            item = new DockItem(actor, screen);
            this.instances.set(actor, item);
        }
        return item;
    }

    setIdentity(key: string, type: string): this {
        this.actor.dockFocusKey = key;
        this.actor.dockItemType = type;
        return this;
    }

    setTooltip(update: (coordinates?: [number, number] | null) => void): this {
        this.tooltipUpdater = update;
        this.actor.updateDockTooltip = update;
        return this;
    }

    setContextMenu(menu: any, property = 'shortcutMenu'): this {
        this.contextMenu = menu;
        this.actor.dockContextMenu = menu;
        if (property)
            this.actor[property] = menu;
        return this;
    }

    /**
     * Configure the shared pointer contract of every Dock item.
     *
     * Features keep their own behavior, while hover, focus, click and scroll
     * signals receive one lifecycle and cleanup implementation.
     */
    configureActions({
        onHover,
        onFocusIn,
        onFocusOut,
        onClick,
        onScroll,
        Clutter,
    }: {
        onHover?: () => void;
        onFocusIn?: () => void;
        onFocusOut?: () => void;
        onClick?: () => void;
        onScroll?: (direction: number) => boolean | unknown;
        Clutter?: any;
    } = {}): this {
        this.actionCleanup ??= new ResourceScope();
        if (onHover) {
            this.actionCleanup.add(disconnect(this.actor, this.actor.connect('notify::hover', onHover)));
            onHover();
        }
        if (onFocusIn)
            this.actionCleanup.add(disconnect(this.actor, this.actor.connect('key-focus-in', onFocusIn)));
        if (onFocusOut)
            this.actionCleanup.add(disconnect(this.actor, this.actor.connect('key-focus-out', onFocusOut)));
        if (onClick)
            this.actionCleanup.add(disconnect(this.actor, this.actor.connect('clicked', onClick)));
        if (onScroll && Clutter) {
            this.actionCleanup.add(disconnect(this.actor, this.actor.connect('scroll-event', (_actor: any, event: any) => {
                if (this.disposed)
                    return Clutter.EVENT_PROPAGATE;
                const direction = event.get_scroll_direction();
                if (direction !== Clutter.ScrollDirection.UP &&
                    direction !== Clutter.ScrollDirection.DOWN)
                    return Clutter.EVENT_PROPAGATE;
                const consumed = onScroll(direction === Clutter.ScrollDirection.UP ? 1 : -1);
                return consumed === false ? Clutter.EVENT_PROPAGATE : Clutter.EVENT_STOP;
            })));
        }
        this.cleanup.add(() => this.actionCleanup?.dispose());
        return this;
    }

    configure({
        tooltip,
        menu,
        property = 'shortcutMenu',
        Clutter,
        onHover,
        onFocusIn,
        onFocusOut,
        onClick,
        onScroll,
        drag,
        drop,
    }: {
        tooltip?: (coordinates?: [number, number] | null) => void;
        menu?: any;
        property?: string;
        Clutter?: any;
        onHover?: () => void;
        onFocusIn?: () => void;
        onFocusOut?: () => void;
        onClick?: () => void;
        onScroll?: (direction: number) => boolean | unknown;
        drag?: Omit<ShadowDragSourceOptions, 'controller' | 'actor' | 'lifecycle'>;
        drop?: DropTargetDelegate;
    } = {}): this {
        if (tooltip)
            this.setTooltip(tooltip);
        if (menu)
            this.setContextMenu(menu, property);
        this.configureActions({onHover, onFocusIn, onFocusOut, onClick, onScroll, Clutter});
        if (drag)
            this.registerDragSource(drag);
        if (drop)
            this.registerDropTarget(drop);
        return this;
    }

    /**
     * Give every custom dock menu the same keyboard and pointer entry points.
     * Menu contents and open/close policy remain owned by the feature creating it.
     */
    bindContextMenu(menu: any, Clutter: any): this {
        if (!menu || this.disposed || this.boundMenus.has(menu))
            return this;

        this.boundMenus.add(menu);
        this.cleanup.add(bindContextMenu({actor: this.actor, menu, Clutter}));

        return this;
    }

    registerDragSource(options: Omit<ShadowDragSourceOptions, 'controller' | 'actor' | 'lifecycle'>): () => void {
        if (this.disposed || !this.screen.interactionDnd)
            return () => {};
        return registerShadowDragSource({
            ...options,
            controller: this.screen.interactionDnd,
            actor: this.actor,
            lifecycle: this.screen.lifecycle,
        });
    }

    registerDropTarget(delegate: DropTargetDelegate): () => void {
        if (this.disposed || !this.screen.interactionDnd)
            return () => {};
        return this.screen.interactionDnd.registerTarget(
            this.actor, delegate, this.screen.lifecycle);
    }

    get menu(): any {
        return this.contextMenu;
    }

    updateTooltip(coordinates: [number, number] | null = null): void {
        this.tooltipUpdater?.(coordinates);
    }

    dispose(): void {
        if (this.disposed)
            return;
        this.disposed = true;
        this.tooltipUpdater = null;
        this.contextMenu = null;
        this.actionCleanup?.dispose();
        this.actionCleanup = null;
        this.cleanup.dispose();
        DockItem.instances.delete(this.actor);
    }
}
