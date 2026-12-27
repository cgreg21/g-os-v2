import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import {backdropsPaused, onBackdropsPaused} from '../../core/services/backdrop-registry.ts';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {TextMask} from '../../core/services/text-mask.ts';

const EFFECT = 'g-os-text-blur';
/** From a hardly frosted glass to a wallpaper that is only colours. */
const RADIUS = {min: 1, max: 60};

/**
 * Cuts a text in frosted glass, until the returned function is called. `tint`, asked at each painting, is the part of its colour
 * that stays over the blur, from 0 to 1, which is an ordinary text; without the blur, the text always has all its colour.
 * `thick` letters have the rim of the liquid glass, when it is on.
 */
export function frostText(label: St.Label | Clutter.Text, radius: number, tint: (() => number) | null = null, thick = false): () => void {
    // On the text and not on the label, which paints the shadow: the glass is over the shadow, as a real one.
    const text = label instanceof Clutter.Text ? label : label.clutter_text;
    text.remove_effect_by_name(EFFECT);
    const effect = new RoundedBackdrop();
    effect.blurRadius = Math.min(RADIUS.max, Math.max(RADIUS.min, radius));
    effect.letters = new TextMask(text);
    effect.tint = tint;
    effect.thickLetters = thick;
    text.add_effect_with_name(EFFECT, effect);
    // GNOME paints a label in a picture of its own, to keep it: there is nothing behind the letters there.
    const redirect = label.offscreen_redirect;
    label.offscreen_redirect = Clutter.OffscreenRedirect.AUTOMATIC_FOR_OPACITY;
    let alive = true;
    const destroyed = text.connect('destroy', () => { alive = false; });
    return () => {
        if (!alive)
            return;
        text.disconnect(destroyed);
        text.remove_effect(effect);
        label.offscreen_redirect = redirect;
    };
}

/**
 * Blurs what is behind the letters of a label, and only there: they look cut in frosted glass, tinted by the colour of
 * the text. `changed` tells at once, then at each change, whether the blur is shown: it is put aside to save energy, and
 * a text that has nearly no colour could then not be read. Returns what removes the blur.
 */
export function blurText(label: St.Label, radius: number, changed: (shown: boolean) => void): () => void {
    const remove = frostText(label, radius, null, true);
    const stop = onBackdropsPaused(paused => changed(!paused));
    changed(!backdropsPaused());
    return () => {
        stop();
        remove();
    };
}
