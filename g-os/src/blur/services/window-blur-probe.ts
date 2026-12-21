import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

/** Classe CSS de la sonde. Le thème la colore pour déclarer des fenêtres translucides. */
export const WINDOW_BLUR_PROBE_CLASS = 'g-os-window-blur-probe';

/** Sonde cachée : son fond, fixé par le thème, indique si le thème veut le flou des fenêtres. */
export class WindowBlurProbe {
    private actor: St.Widget | null = null;

    /** Alpha du fond de la sonde, de 0 à 1, ou null si aucune règle ne la colore. */
    alpha(): number | null {
        const color = this.ensure().get_theme_node().get_background_color();
        return color.alpha > 0 ? color.alpha / 255 : null;
    }

    destroy(): void {
        this.actor?.destroy();
        this.actor = null;
    }

    private ensure(): St.Widget {
        if (!this.actor || !this.actor.get_parent()) {
            this.actor = new St.Widget({name: 'g-os-window-blur-probe', style_class: WINDOW_BLUR_PROBE_CLASS, visible: false});
            Main.uiGroup.add_child(this.actor);
        }
        return this.actor;
    }
}
