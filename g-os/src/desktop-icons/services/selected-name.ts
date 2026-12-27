import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Pango from 'gi://Pango';
import type St from 'gi://St';
import {cornersOf, syncBlurSurface} from '../../blur/services/blur-surface.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import {createIconNameSurface} from '../components/icon-name-surface.ts';
import type {IconButton} from './selection.ts';

const laters = global.compositor.get_laters();
/** The background goes this much further than the text, in pixels. */
const SIDES = 8;
const ENDS = 5;

/** Where an actor is in its ancestor, or null as long as one of them has no place: a new icon is only placed for the next frame. */
function placeIn(ancestor: Clutter.Actor, actor: Clutter.Actor): {x: number; y: number} | null {
    let [x, y] = [0, 0];
    for (let current: Clutter.Actor | null = actor; current && current !== ancestor; current = current.get_parent()) {
        if (!current.has_allocation())
            return null;
        const box = current.get_allocation_box();
        x += box.x1;
        y += box.y1;
    }
    return ancestor.has_allocation() ? {x, y} : null;
}

/**
 * Shows an icon as selected, until the returned function is called: its name has the look of the names of a pile. The
 * background is under the button and not in it, so that nothing moves: names keep the room and the place they have.
 */
export function showSelectedName(button: IconButton, settings: SettingsService): () => void {
    const parent = button.get_parent()!;
    const label = button.nameLabel;
    const surface = createIconNameSurface();
    surface.hide();
    const [across, down] = [Clutter.BindCoordinate.X, Clutter.BindCoordinate.Y]
        .map(coordinate => new Clutter.BindConstraint({source: button, coordinate})) as [Clutter.BindConstraint, Clutter.BindConstraint];
    surface.add_constraint(across);
    surface.add_constraint(down);

    const place = () => {
        const text = label.clutter_text;
        const origin = placeIn(button, text);
        if (!label.mapped || !origin)
            return;
        // Pango counts in the pixels of the screen.
        const scale = text.get_resource_scale();
        const extents = text.get_layout().get_extents()[1]!;
        const [x, y, width, height] = [extents.x, extents.y, extents.width, extents.height].map(value => value / Pango.SCALE / scale) as [number, number, number, number];
        const [offsetX, offsetY] = text.get_layout_offsets().map(value => value / scale) as [number, number];
        across.offset = Math.round(origin.x + offsetX + x - SIDES);
        down.offset = Math.round(origin.y + offsetY + y - ENDS);
        surface.set_size(Math.round(width) + 2 * SIDES, Math.round(height) + 2 * ENDS);
        surface.show();
    };
    const paint = () => {
        if (!surface.mapped)
            return;
        const node = surface.get_theme_node();
        syncBlurSurface(surface, {name: 'g-os-icon-name-blur', node, enabled: settings.bool('menu-blur'),
            blurRadius: settings.int('menu-blur-radius'), corners: cornersOf(node), fill: 'translucent'});
        button.nameColor.set(node.get_foreground_color().to_string());
    };
    let later = 0;
    // A new icon has no size yet, and a name may be written again.
    const allocated = label.connect('notify::allocation', () => {
        later ||= laters.add(Meta.LaterType.BEFORE_REDRAW, () => {
            later = 0;
            place();
            return GLib.SOURCE_REMOVE;
        });
    });
    surface.connect('style-changed', paint);
    surface.connect('notify::mapped', paint);
    parent.insert_child_below(surface, button);
    place();

    let shown = true;
    const hide = (destroyed: boolean) => {
        if (!shown)
            return;
        shown = false;
        if (later)
            laters.remove(later);
        surface.destroy();
        if (destroyed)
            return;
        label.disconnect(allocated);
        button.disconnect(gone);
        button.nameColor.set('');
    };
    const gone = button.connect('destroy', () => hide(true));
    return () => hide(false);
}
