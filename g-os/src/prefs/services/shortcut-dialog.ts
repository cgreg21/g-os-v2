import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';
import {ShortcutCapture} from '../components/shortcut-capture.ts';
import type {PrefsModel} from '../models/model.ts';
import {SHORTCUTS} from '../../core/models/shortcuts.ts';
import {acceleratorOf, shortcutLabel, shortcutOwner} from './shortcuts.ts';

/** The key as written on the keyboard, without Shift: Shift+1 is not "!", which no shortcut could match. */
function plainKey(controller: Gtk.EventControllerKey, keyval: number, keycode: number): number {
    const event = controller.get_current_event() as Gdk.KeyEvent | null;
    if (!event) return keyval;
    const [ok, plain] = Gdk.Display.get_default()!.translate_key(keycode, 0 as Gdk.ModifierType, event.get_layout());
    return ok ? plain : keyval;
}

/** Asks for the new shortcut of a setting: the first free one that is pressed is kept. */
export function chooseShortcut(m: PrefsModel, setting: string): void {
    const view = m.mount(ShortcutCapture, {name: SHORTCUTS[setting]!.name});
    const dialog = new Adw.Dialog({title: 'Raccourci clavier', content_width: 420, child: view.view.node});
    const save = (accelerators: string[]) => {
        m.s[setting] = accelerators;
        dialog.close();
    };
    view.instance.removed.subscribe(() => save([]));
    // The shortcuts of the system, those of g-os included, come here instead of running. GNOME asks the user once.
    const surface = m.window.get_surface() as Gdk.Toplevel | null;
    surface?.inhibit_system_shortcuts(null);
    const keys = new Gtk.EventControllerKey({propagation_phase: Gtk.PropagationPhase.CAPTURE});
    keys.connect('key-pressed', (_keys, keyval, keycode, state) => {
        const accelerator = acceleratorOf(plainKey(keys, keyval, keycode), state);
        // Escape closes the dialog; Tab and Enter alone keep moving in it.
        if (!accelerator) return Gdk.EVENT_PROPAGATE;
        const owner = shortcutOwner(m.settings, setting, accelerator);
        if (owner) view.instance.refusal.set(`${shortcutLabel([accelerator])} est déjà utilisé par ${owner}.`);
        else save([accelerator]);
        return Gdk.EVENT_STOP;
    });
    dialog.add_controller(keys);
    dialog.connect('closed', () => {
        surface?.restore_system_shortcuts();
        dialog.child = null as any;
        view.destroy();
    });
    dialog.present(m.window);
}
