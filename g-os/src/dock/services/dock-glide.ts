import Clutter from 'gi://Clutter';
import {animationsEnabled} from 'gnome-extension-framework/ui';
import {glideBetween, glideLeft, sameRest, type DockGlide, type DockRest} from '../models/dock-glide.ts';

const DURATION = 240;

/**
 * The Dock glides when its content changes: an application that opens or closes, a widget, another size. The items are at
 * their new place at once; what they show starts from the former one. The magnification moves the items, never this.
 */
export function withDockGlide(Base) {
    return class extends Base {
        /** Where each Dock was, by monitor: it is remembered when all the Docks are built again. */
        _dockRests = new Map<number, DockRest>();

        _positionDock(animate = false, targetScreen: any = null) {
            super._positionDock(animate, targetScreen);
            for (const screen of this._screens) {
                if (screen.dock && (!targetScreen || targetScreen === screen))
                    this._glideDock(screen);
            }
        }

        /** The next change of place is not shown: the user has just made it by hand. */
        _forgetDockRest(screen) {
            this._dockRests.delete(screen.monitor.index);
        }

        _glideDock(screen) {
            const rest = this._dockRest(screen);
            const {index} = screen.monitor;
            const before = this._dockRests.get(index);
            if (!rest) {
                this._dockRests.delete(index);
                return;
            }
            this._dockRests.set(index, rest);
            if (!before || before.position !== rest.position || sameRest(before, rest))
                return;
            const running: {glide: DockGlide; timeline: Clutter.Timeline} | null = screen.dockGlide ?? null;
            const glide = glideBetween(before, rest, running?.glide, running ? glideLeft(running.timeline.get_progress()) : 0);
            running?.timeline.stop();
            if (!animationsEnabled() || screen.reorder || screen.dockHiding)
                return;
            const timeline = new Clutter.Timeline({actor: screen.dockContainer, duration: DURATION});
            screen.dockGlide = {glide, timeline};
            // The items that come from further than the new ends are seen all the way.
            screen.dockContainer.clip_to_allocation = false;
            timeline.connect('new-frame', () => this._showDockGlide(screen, glide, glideLeft(timeline.get_progress())));
            timeline.connect('stopped', () => {
                screen.dockGlide = null;
                if (screen.disposed)
                    return;
                this._showDockGlide(screen, glide, 0);
                screen.dockContainer.clip_to_allocation = true;
                this._updateDockIconGeometries(screen);
            });
            screen.lifecycle.add(() => timeline.stop());
            this._showDockGlide(screen, glide, 1);
            timeline.start();
        }

        /** Where the Dock is without any animation; null while it is not shown. */
        _dockRest(screen): DockRest | null {
            const {dock, dockContainer, position} = screen;
            if (!dockContainer.visible)
                return null;
            // Reading the allocation places what has just been added.
            dockContainer.get_allocation_box();
            if (!dock.has_allocation())
                return null;
            const axis = position === 0 ? 0 : 1;
            const container = dockContainer.get_position()[axis];
            const inside = dock.get_transformed_position()[axis] - dockContainer.get_transformed_position()[axis];
            const items = new Map(this._dockMagnificationItems(screen).filter(item => item.has_allocation()).map(item => {
                const box = item.get_allocation_box();
                return [item.dockFocusKey, {start: container + inside + (axis === 0 ? box.x1 : box.y1), size: axis === 0 ? box.get_width() : box.get_height()}];
            })) as DockRest['items'];
            const surface = this._dockSurfaceRectangle(screen, {x: container, y: container, width: dockContainer.width, height: dockContainer.height});
            return {position, items, start: axis === 0 ? surface.x : surface.y,
                end: axis === 0 ? surface.x + surface.width : surface.y + surface.height};
        }

        _showDockGlide(screen, glide: DockGlide, left: number) {
            for (const item of this._dockMagnificationItems(screen)) {
                const content = item.get_child?.();
                const way = glide.items.get(item.dockFocusKey);
                if (!content || !way)
                    continue;
                content[screen.position === 0 ? 'translation_x' : 'translation_y'] = way.offset * left;
                if (way.scale !== 1) {
                    content.set_pivot_point(0.5, 0.5);
                    const scale = 1 + (way.scale - 1) * left;
                    content.set_scale(scale, scale);
                }
                if (way.added)
                    content.opacity = Math.round(255 * (1 - left));
            }
            screen.dockGlideEdges = {start: glide.start * left, end: glide.end * left};
            this._updateMagnificationBackground(screen);
        }
    };
}
