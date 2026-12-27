import {createDockArcItem} from '../components/dock-arc-item.ts';
import {createDockSpread} from '../components/dock-spread.ts';
import {appearInTurn} from 'gnome-extension-framework/ui';
import {DOT_SPACE, NAME_GAP, PILE_MARGIN, nameRoom, rowHeight, visibleRows, type PileOptions} from '../models/dock-pile.ts';
import {arcLayout, fanReach, fanRows, largestArc, type Arc, type ArcRoom} from '../models/folder-spread.ts';
import {attachFolderItemHover, attachGridTooltip} from './dock-folder-items.ts';
import type {PileRow} from './dock-pile.ts';
import {addRunningDot, colorRunningDot} from './running-dot.ts';

/** Around the icon of an arc, on its disc. */
const DISC = 20;
/** Left free above an arc, and on its sides. */
const HEADROOM = 200;
const SIDES = 16;
/** What a name has around its text. */
const NAME_PADDING = 24;

/** The views of a Dock folder that spread over the desktop: the fan and the arc. Only for a Dock at the bottom. */
export function withDockSpread(Base) {
    return class extends Base {
        /** The middle of the icon of a folder at rest, along the screen. */
        _folderCentre(menu): number {
            // From its place in the Dock: the magnification moves and enlarges the icon itself.
            const button = menu.sourceActor;
            const [x] = button.get_parent()?.get_transformed_position() ?? [NaN];
            const {x1, x2} = button.get_allocation_box();
            return x + (x1 + x2) / 2;
        }

        /** How many rows a fan may have: it does not scroll. */
        _fanCapacity(screen, options: PileOptions): number {
            return visibleRows(options, screen.monitor.height);
        }

        /** The rows of a pile, that lean away from the icon of the Dock. */
        _renderDockFan(menu, screen, rows: readonly PileRow[], options: PileOptions & {bend: number}) {
            this._bareDockMenu(menu);
            const {monitor} = screen;
            const step = rowHeight(options) + options.spacing;
            const height = rows.length * step - options.spacing;
            const iconSize = options['icon-size'];
            const centre = this._folderCentre(menu);
            const reach = fanReach(height, options.bend);
            // To the right, as the names are on the left; to the left when the screen ends there.
            const side = centre + reach + iconSize / 2 + DOT_SPACE + PILE_MARGIN <= monitor.x + monitor.width ? 1 : -1;
            const width = nameRoom(centre, monitor.x, iconSize) + NAME_PADDING + NAME_GAP + iconSize + DOT_SPACE;
            const left = PILE_MARGIN + (side < 0 ? reach : 0);
            const buttons = rows.map(row => this._createPileRow(menu, screen, row, options));
            const items = fanRows(rows.length, height, options.bend).map(({shift, angle}, index) => {
                const {button, picture} = buttons[index];
                picture.set_pivot_point(0.5, 0.5);
                picture.rotation_angle_z = angle * side;
                return {actor: button, x: left + shift * side, y: PILE_MARGIN + index * step, width, height: rowHeight(options)};
            });
            const total = width + reach + 2 * PILE_MARGIN;
            this._addBareContent(menu, createDockSpread(items, total, height + 2 * PILE_MARGIN));
            this._showSpread(menu, (left + width - DOT_SPACE - iconSize / 2) / total, buttons.map(({button}) => button).reverse());
        }

        _arcRoom(menu, screen): ArcRoom {
            const {monitor} = screen;
            const centre = this._folderCentre(menu);
            return {left: centre - monitor.x - SIDES, right: monitor.x + monitor.width - SIDES - centre, up: monitor.height - HEADROOM};
        }

        /** The arc of `count` items, or null; of as many as there is room for if some may be left out. */
        _dockArc(menu, screen, count: number, options, cut: boolean): Arc | null {
            return (cut ? largestArc : arcLayout)(count, options['icon-size'] + DISC, options.spacing, this._arcRoom(menu, screen));
        }

        /** Icons around the one of the Dock, each on a disc; their names are in the tooltip of the Dock. */
        _renderDockArc(menu, screen, rows: readonly PileRow[], options, arc: Arc) {
            this._bareDockMenu(menu);
            const size = options['icon-size'] + DISC;
            const buttons = rows.slice(0, arc.places.length).map(row => {
                const {button, surface, picture, icon} = createDockArcItem({name: row.name, icon: row.icon ?? 'text-x-generic',
                    iconSize: options['icon-size'], size, open: row.open ?? (() => {})});
                this._followPileSurface(surface);
                attachFolderItemHover(button, icon);
                attachGridTooltip(button, screen, row.name);
                const dot = addRunningDot(picture);
                dot.visible = Boolean(row.running);
                colorRunningDot(dot, this._settings.get_string('dock-running-dot-color'));
                row.decorate?.(button, icon, picture);
                return button;
            });
            const items = arc.places.map(({x, y}, index) => ({actor: buttons[index],
                x: x - size / 2 + PILE_MARGIN, y: y - size / 2 + PILE_MARGIN, width: size, height: size}));
            const total = arc.width + 2 * PILE_MARGIN;
            this._addBareContent(menu, createDockSpread(items, total, arc.height + 2 * PILE_MARGIN));
            this._showSpread(menu, (arc.centre + PILE_MARGIN) / total, buttons);
        }

        /** Puts a spread over the icon of the Dock; its items fade in, once for each time it opens. */
        _showSpread(menu, alignment: number, buttons) {
            // A menu filled ahead has no place and no animation yet.
            if (!menu.isOpen)
                return;
            this._alignDockPopup(menu, alignment);
            if (menu.pileShown)
                return;
            menu.pileShown = true;
            appearInTurn(buttons);
        }
    };
}
