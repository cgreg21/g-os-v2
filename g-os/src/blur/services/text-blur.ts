import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import {backdropsPaused, onBackdropsPaused} from '../../core/services/backdrop-registry.ts';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {TextMask} from '../../core/services/text-mask.ts';

const EFFECT = 'g-os-text-blur';
/** From a hardly frosted glass to a wallpaper that is only colours. */
const RADIUS = {min: 1, max: 60};

/**
 * Blurs what is behind the letters of a label, and only there: they look cut in frosted glass, tinted by the colour of
 * the text. `changed` tells at once, then at each change, whether the blur is shown: it is put aside to save energy, and
 * a text that has nearly no colour could then not be read. Returns what removes the blur.
 */
export function blurText(label: St.Label, radius: number, changed: (shown: boolean) => void): () => void {
    // On the text and not on the label, which paints the shadow: the glass is over the shadow, as a real one.
    const text = label.clutter_text;
    text.remove_effect_by_name(EFFECT);
    const effect = new RoundedBackdrop();
    effect.blurRadius = Math.min(RADIUS.max, Math.max(RADIUS.min, radius));
    effect.letters = new TextMask(text);
    text.add_effect_with_name(EFFECT, effect);
    // GNOME paints a label in a picture of its own, to keep it: there is nothing behind the letters there.
    const redirect = label.offscreen_redirect;
    label.offscreen_redirect = Clutter.OffscreenRedirect.AUTOMATIC_FOR_OPACITY;
    let alive = true;
    const destroyed = text.connect('destroy', () => { alive = false; });
    const stop = onBackdropsPaused(paused => changed(!paused));
    changed(!backdropsPaused());
    return () => {
        stop();
        if (!alive)
            return;
        text.disconnect(destroyed);
        text.remove_effect(effect);
        label.offscreen_redirect = redirect;
    };
}
