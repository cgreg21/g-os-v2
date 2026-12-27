import Clutter from 'gi://Clutter';
import type Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {settleOnlyItem} from '../../common/services/child-styles.ts';
import {setIconShadow} from '../../common/services/icon-shadow.ts';
import { appearInTurn } from 'gnome-extension-framework/ui';
import {cornersOf, syncBlurSurface} from '../../blur/services/blur-surface.ts';
import {createDockFolderGrid, createDockFolderScroll} from '../components/dock-folder-grid.ts';
import {createDockPileRow} from '../components/dock-pile-row.ts';
import {DOT_SPACE, iconAlignment, NAME_GAP, nameRoom, PILE_MARGIN, pileExtent, rowHeight, type PileOptions} from '../models/dock-pile.ts';
import {attachFolderItemHover} from './dock-folder-items.ts';
import {colorRunningDot} from './running-dot.ts';

/** A row of a pile, from top to bottom. Without `open` it is only a message. */
export interface PileRow {
    readonly name: string;
    readonly icon?: Gio.Icon | string | null;
    readonly open?: () => void;
    readonly running?: boolean;
    /** Adds what the item of a folder has: its badge, its drag. */
    readonly decorate?: (button: St.Button, icon: St.Icon, picture: St.Widget) => void;
}

const laters = global.compositor.get_laters();
const MENU_CLASS = 'g-os-dock-pile-menu';
const BOX_CLASS = 'g-os-dock-pile-box';
/** A message that says to wait only shows if it lasts, in ms. */
export const WAIT = 300;

/** Gives actors their final size at once: until they are shown, texts have neither their font nor their margins. */
function applyStyles(actor: Clutter.Actor): void {
    if (actor instanceof St.Widget)
        actor.ensure_style();
    actor.get_children().forEach(applyStyles);
}

/** The pile of a Dock folder: rows over its icon, each name on the background of a menu. */
export function withDockPile(Base) {
    return class extends Base {
        /** Leaves the look of a pile, for a popup shown as a grid. */
        _clearDockPile(menu) {
            menu.actor.remove_style_class_name(MENU_CLASS);
            menu.box.remove_style_class_name(BOX_CLASS);
            menu.actor.offscreen_redirect = Clutter.OffscreenRedirect.ALWAYS;
            if (menu.pileClick)
                menu.pileClick.enabled = false;
            this._alignDockPopup(menu, 0.5);
        }

        /** Takes the frame of a menu away: what is in it is straight over the desktop. */
        _bareDockMenu(menu) {
            menu.pileClick ??= this._closeBetweenRows(menu);
            menu.pileClick.enabled = true;
            menu.actor.add_style_class_name(MENU_CLASS);
            menu.box.add_style_class_name(BOX_CLASS);
            // GNOME paints a popup in a picture of its own: the blur of the names would find nothing behind them there.
            menu.actor.offscreen_redirect = 0 as Clutter.OffscreenRedirect;
        }

        /** Puts a view in a popup without a frame. */
        _addBareContent(menu, content: Clutter.Actor, margin = 0) {
            const section = new PopupMenu.PopupMenuSection();
            section.box.set_style(`padding: ${margin}px 0;`);
            section.box.add_child(content);
            // Before the popup has it: a popup already shown would style all of it again for each change.
            settleOnlyItem(section.actor);
            menu.addMenuItem(section);
            return section;
        }

        /** Shows rows in an empty popup. They fade in from the Dock upwards, once for each time the popup opens. */
        _renderDockPile(menu, screen, rows: readonly PileRow[], options: PileOptions, delay = 0) {
            this._bareDockMenu(menu);
            const {seen, scroll} = pileExtent(rows.length, options, screen.monitor.height);
            const buttons = rows.map(row => this._createPileRow(menu, screen, row, options).button);
            const list = createDockFolderGrid(buttons, 1, options.spacing, 0);
            // The sides are part of the list, so that a scroll bar goes over the right one and leaves the icons where they are.
            list.set_style(`${list.get_style()} padding: 0 ${PILE_MARGIN}px;`);
            const section = this._addBareContent(menu, scroll > 0 ? createDockFolderScroll(list, 0, scroll, true) : list, PILE_MARGIN);
            // A menu filled ahead has no place and no animation yet.
            if (!menu.isOpen)
                return;
            if (screen.position === 0) {
                applyStyles(section.box);
                // Not the popup itself: a closed one has a fixed size, which it may not have left yet.
                this._alignPile(menu, menu.box.get_preferred_width(-1)[1], options);
                this._followPileWidth(menu, section.actor, options);
            }
            if (menu.pileShown)
                return;
            menu.pileShown = delay === 0;
            appearInTurn(buttons.slice(0, seen).reverse(), delay);
        }

        _createPileRow(menu, screen, row: PileRow, options: PileOptions): {button: St.Button; picture: St.Widget} {
            const source = menu.sourceActor;
            const [x] = source.get_transformed_position();
            const [width] = source.get_transformed_size();
            const {button, surface, picture, icon, dot} = createDockPileRow({
                name: row.name, icon: row.icon ?? null, open: row.open ?? null, running: Boolean(row.running),
                iconSize: options['icon-size'], textSize: options['text-size'], height: rowHeight(options), gap: NAME_GAP, dotSpace: DOT_SPACE,
                nameRoom: nameRoom(screen.position === 0 ? x + width / 2 : Infinity, screen.monitor.x, options['icon-size']),
                textShadow: this._settings.get_boolean('dock-text-shadow'),
            });
            this._followPileSurface(surface);
            setIconShadow(icon, this._settings.get_boolean('dock-icons-shadow'));
            colorRunningDot(dot, this._settings.get_string('dock-running-dot-color'));
            if (row.open)
                attachFolderItemHover(button, icon);
            row.decorate?.(button, icon, picture);
            return {button, picture};
        }

        _followPileSurface(surface: St.Bin) {
            surface.connect('style-changed', () => this._blurPileName(surface));
            surface.connect('notify::mapped', () => this._blurPileName(surface));
        }

        /** The background of a name is the one of a menu, as for a grid: it has the same blur, if the theme lets it show through. */
        _blurPileName(surface: St.Bin) {
            if (!surface.mapped)
                return;
            const node = surface.get_theme_node();
            syncBlurSurface(surface, {name: 'g-os-pile-blur', node, enabled: this._settings.get_boolean('menu-blur'),
                blurRadius: this._settings.get_int('menu-blur-radius'), corners: cornersOf(node), fill: 'translucent'});
        }

        /** There is nothing to see between two rows: a click there closes the pile, like a click outside. */
        _closeBetweenRows(menu) {
            const click = new Clutter.ClickGesture({recognize_on_press: true});
            click.connect('may-recognize', () => global.stage.get_event_actor(click.get_point_event(0)) === menu.actor);
            click.connect('recognize', () => menu.close());
            menu.actor.add_action(click);
            return click;
        }

        /** Puts the icons of a pile over the one of the Dock. */
        _alignPile(menu, width: number, options: PileOptions) {
            const alignment = iconAlignment(width, options['icon-size']);
            if (alignment !== menu._arrowAlignment)
                this._alignDockPopup(menu, alignment);
        }

        /**
         * Texts change a little in width once they are on a screen and know its scale: the pile is put right for the next
         * frame, while its rows still fade in.
         */
        _followPileWidth(menu, rows: Clutter.Actor, options: PileOptions) {
            let later = 0;
            rows.connect('notify::width', () => {
                later ||= laters.add(Meta.LaterType.BEFORE_REDRAW, () => {
                    later = 0;
                    this._alignPile(menu, menu.box.width, options);
                    return GLib.SOURCE_REMOVE;
                });
            });
            rows.connect('destroy', () => {
                if (later)
                    laters.remove(later);
            });
        }

        /** Puts the point of a popup at `alignment`, from 0 to 1 along its width, over the icon of the Dock. */
        _alignDockPopup(menu, alignment: number) {
            menu._arrowAlignment = alignment;
            const source: Clutter.Actor | undefined = menu._dockPositionAnchor ?? menu.sourceActor;
            if (source)
                menu._boxPointer?.setPosition(source, alignment);
        }
    };
}
