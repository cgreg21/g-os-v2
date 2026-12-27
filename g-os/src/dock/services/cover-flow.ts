import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Graphene from 'gi://Graphene';
import type St from 'gi://St';
import {clamp} from 'gnome-extension-framework/runtime';
import {createCover} from '../components/cover.ts';
import {createCoverFlow} from '../components/cover-flow.ts';
import {coverFlowWidth, coverPlace, coverSize, seenFrom, SIDE_COVERS} from '../models/cover-flow.ts';
import {shortDate} from '../models/file-dates.ts';
import {readCover} from './cover-pictures.ts';
import {FileThumbnails} from './file-thumbnails.ts';

const TURN_MS = 280;
/** The height of the reflections, for a height of 1. */
const MIRROR = 0.24;
/** How far the eye is from the pictures, for a height of 1. */
const EYE = 3.2;
/** The room that a picture has over it, for its edges once it is turned. */
const HEAD = 0.08;

export function isImage(file: {name: string; isDirectory?: boolean}): boolean {
    return !file.isDirectory && Gio.content_type_guess(file.name, null)[0].startsWith('image/');
}

/** The images of a Dock folder as a cover flow: the wheel, the arrows or a click bring an image to the front. */
export function withCoverFlow(Base) {
    return class extends Base {
        _addCoverFlow(menu, _folder, files, screen, options) {
            const images = files.filter(isImage).slice(0, options['max-files']);
            const room = Math.min(options['icon-size'], Math.round(screen.monitor.height / 2));
            const width = Math.min(coverFlowWidth(room), screen.monitor.width - 96);
            const mirror = options.reflection === 0 ? Math.round(room * MIRROR) : 0;
            const head = Math.round(room * HEAD);
            this._thumbnails ??= new FileThumbnails();
            this._thumbnails.clear();
            let current = -1;
            const asked = new Set<number>();
            const covers = images.map((file, index) => createCover({name: file.name, icon: file.icon ?? 'image-x-generic', room, mirror,
                pick: () => index === current ? this._openFolderItem(menu, file) : show(index)}));
            const flow = createCoverFlow({width, height: head + room + mirror + head, textSize: options['text-size']});
            for (const {button} of covers) {
                button.set_position((width - room) / 2, head);
                button.set_pivot_point(0.5, 0.5);
                flow.stage.add_child(button);
            }
            const seen = new Graphene.Matrix();
            seen.init_from_float(seenFrom(width / 2, head + room / 2, room * EYE));
            flow.stage.set_child_transform(seen);

            /** Reads the pictures around the one in front, the closest first. */
            const read = (index: number) => {
                const cover = covers[index];
                if (!cover || asked.has(index))
                    return;
                asked.add(index);
                this._thumbnails.load(cover.button, images[index].uri, room * 1.2, async (path, cancellable) => {
                    const picture = await readCover(path, mirror / room, cancellable);
                    if (cancellable.is_cancelled())
                        return;
                    const size = coverSize(picture.width, picture.height, room);
                    cover.size.set(size);
                    cover.picture.set_content(picture.content);
                    if (picture.reflection)
                        cover.reflection.set_content(picture.reflection);
                    cover.loaded.set(true);
                });
            };
            const show = (wanted: number) => {
                const index = clamp(wanted, 0, images.length - 1);
                if (index === current)
                    return;
                const first = current < 0;
                current = index;
                covers.forEach(({button}, at) => {
                    const place = coverPlace(at - index, room);
                    const target = {translation_x: place.x, rotation_angle_y: place.angle, scale_x: place.scale, scale_y: place.scale, opacity: place.opacity};
                    button.reactive = place.opacity > 0;
                    if (first)
                        button.set(target);
                    else if (button.opacity > 0 || place.opacity > 0)
                        button.ease({...target, duration: TURN_MS, mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
                    else
                        button.set(target);
                });
                for (let distance = SIDE_COVERS + 1; distance >= 0; distance--) {
                    for (const at of [index - distance, index + distance]) {
                        if (covers[at])
                            flow.stage.set_child_above_sibling(covers[at].button, null);
                    }
                }
                for (let distance = 0; distance <= SIDE_COVERS + 2; distance++)
                    [index + distance, index - distance].forEach(read);
                const file = images[index];
                flow.name.set(file.name);
                flow.detail.set([`${index + 1} sur ${images.length}`, shortDate(file.modified)].filter(Boolean).join(' · '));
            };
            this._followCoverKeys(flow.box, {step: by => show(current + by), jump: show, last: images.length - 1,
                open: () => this._openFolderItem(menu, images[current])});
            show(0);
            this._addFolderPane(menu, flow.box);
            if (menu.isOpen)
                flow.box.grab_key_focus();
        }

        _followCoverKeys(box: St.Widget, {step, jump, last, open}: {step: (by: number) => void; jump: (index: number) => void; last: number; open: () => void}) {
            const keys = new Clutter.KeyController();
            keys.connect('key-press', () => {
                switch (keys.get_key()[1]) {
                case Clutter.KEY_Left: step(-1); break;
                case Clutter.KEY_Right: step(1); break;
                case Clutter.KEY_Home: jump(0); break;
                case Clutter.KEY_End: jump(last); break;
                case Clutter.KEY_Return:
                case Clutter.KEY_KP_Enter:
                case Clutter.KEY_space: open(); break;
                default: return Clutter.EVENT_PROPAGATE;
                }
                return Clutter.EVENT_STOP;
            });
            box.add_action(keys);
            // A touchpad sends many small moves: one picture for each whole step.
            let moved = 0;
            box.connect('scroll-event', (_box, event: Clutter.Event) => {
                // The same move, told twice.
                if (event.is_pointer_emulated())
                    return Clutter.EVENT_STOP;
                const direction = event.get_scroll_direction();
                if (direction === Clutter.ScrollDirection.SMOOTH) {
                    const [x, y] = event.get_scroll_delta();
                    moved += Math.abs(x) > Math.abs(y) ? x : y;
                    const steps = Math.trunc(moved);
                    moved -= steps;
                    if (steps !== 0)
                        step(steps);
                } else {
                    step(direction === Clutter.ScrollDirection.UP || direction === Clutter.ScrollDirection.LEFT ? -1 : 1);
                }
                return Clutter.EVENT_STOP;
            });
        }
    };
}
