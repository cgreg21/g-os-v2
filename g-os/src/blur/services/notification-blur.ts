import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {createThemeProbe} from '../components/backdrop.ts';

export class NotificationBlurService {
    private banner: any = null;
    private theme: St.Button | null = null;
    private effect: RoundedBackdrop | null = null;
    private signals: number[] = [];
    private themeSignal = 0;
    private originalStyle: string | null = null;
    private appliedStyle: string | null = null;
    private updating = false;
    private warned = false;
    private childSignal: number;

    constructor(private tray: any, private settings: any) {
        this.childSignal = tray._bannerBin.connect('child-added', (_bin, child) => {
            if (child === this.tray._banner)
                this.sync();
        });
        this.sync();
    }

    sync() {
        const session = Main.sessionMode as typeof Main.sessionMode & {
            hasNotifications: boolean; isLocked: boolean; isGreeter: boolean;
        };
        const enabled = this.settings.get_boolean('notification-blur') &&
            session.hasNotifications && !session.isLocked && !session.isGreeter && session.currentMode !== 'unlock-dialog';
        const banner = enabled ? this.tray._banner : null;
        if (banner !== this.banner) {
            this.detach();
            if (banner)
                this.attach(banner);
        }
        if (this.effect) {
            this.effect.blurRadius = this.settings.get_int('notification-blur-radius');
            this.effect.queue_repaint();
        }
    }

    private attach(banner: any) {
        this.banner = banner;
        this.originalStyle = banner.get_style();
        this.appliedStyle = null;
        this.warned = false;
        this.theme = createThemeProbe();
        this.tray._bannerBin.add_child(this.theme);
        this.effect = new RoundedBackdrop();
        banner.add_effect_with_name('g-os-notification-blur', this.effect);
        this.signals = [
            banner.connect('style-changed', () => this.updateAppearance()),
            banner.connect('destroy', () => this.detach(true)),
        ];
        this.themeSignal = this.theme.connect('style-changed', () => this.updateAppearance());
        this.updateAppearance();
    }

    private updateAppearance() {
        if (this.updating || !this.banner || !this.theme || !this.effect)
            return;
        this.updating = true;
        try {
            const currentStyle = this.banner.get_style();
            if (currentStyle !== this.appliedStyle)
                this.originalStyle = currentStyle;
            const classes = this.banner.get_style_class_name();
            const pseudo = this.banner.get_style_pseudo_class();
            if (this.theme.get_style_class_name() !== classes)
                this.theme.set_style_class_name(classes);
            if (this.theme.get_style_pseudo_class() !== pseudo)
                this.theme.set_style_pseudo_class(pseudo);
            if (this.theme.get_style() !== this.originalStyle)
                this.theme.set_style(this.originalStyle);
            const node = this.theme.get_theme_node();
            const [gradient] = node.get_background_gradient();
            const supported = gradient === St.GradientType.NONE && !node.get_background_image();
            const color = node.get_background_color();
            this.effect.enabled = supported && color.alpha > 0;
            this.effect.cornerRadii = [
                node.get_border_radius(St.Corner.TOPLEFT),
                node.get_border_radius(St.Corner.TOPRIGHT),
                node.get_border_radius(St.Corner.BOTTOMLEFT),
                node.get_border_radius(St.Corner.BOTTOMRIGHT),
            ];
            if (!supported && !this.warned) {
                this.warned = true;
                console.warn('G-OS notification blur: background image or gradient is not supported');
            }
            const alpha = Math.min(color.alpha / 255, 0.72);
            const prefix = this.originalStyle?.trim()
                ? `${this.originalStyle}${this.originalStyle.trimEnd().endsWith(';') ? '' : ';'}`
                : '';
            const style = supported && color.alpha > 0
                ? `${prefix} background-color: rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha});`
                : this.originalStyle;
            this.appliedStyle = style;
            if (currentStyle !== style)
                this.banner.set_style(style);
            this.effect.queue_repaint();
        } finally {
            this.updating = false;
        }
    }

    private detach(destroying = false) {
        if (!this.banner)
            return;
        const banner = this.banner;
        this.banner = null;
        for (const signal of this.signals)
            banner.disconnect(signal);
        this.signals = [];
        if (!destroying) {
            if (this.effect)
                banner.remove_effect(this.effect);
            if (banner.get_style() === this.appliedStyle)
                banner.set_style(this.originalStyle);
        }
        this.effect = null;
        if (this.theme && this.themeSignal)
            this.theme.disconnect(this.themeSignal);
        this.themeSignal = 0;
        this.theme?.destroy();
        this.theme = null;
        this.originalStyle = null;
        this.appliedStyle = null;
    }

    destroy() {
        this.detach();
        this.tray._bannerBin.disconnect(this.childSignal);
    }
}
