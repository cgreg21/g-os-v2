import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';

/** A one-line label that slowly scrolls back and forth when its text is wider than the space it has. */
@Component({selector: 'g-os-scrolling-label', templateUrl: './scrolling-label.gtpl'})
export class ScrollingLabel {
    readonly styleClass = input('');
    readonly visible = input(true);
    readonly text = input('');
    private scroll: any = null;
    private timer = 0;
    private readonly cleanups: (() => void)[] = [];
    readonly refs = {
        label: (label: any) => {
            label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
            const id = label.connect('notify::text', () => this.restart());
            this.cleanups.push(() => label.disconnect(id));
        },
        scroll: (scroll: any) => {
            this.scroll = scroll;
            const motion = St.Settings.get();
            const adjustment = scroll.hadjustment;
            const signals: [any, number][] = [
                [adjustment, adjustment.connect('changed', () => this.restart())],
                [scroll, scroll.connect('notify::mapped', () => this.restart())],
                [motion, motion.connect('notify::enable-animations', () => this.restart())],
            ];
            if ('ReducedMotion' in St)
                signals.push([motion, motion.connect('notify::reduced-motion', () => this.restart())]);
            this.cleanups.push(() => signals.forEach(([source, id]) => source.disconnect(id)));
        },
    };

    onDestroy(): void {
        this.stop();
        this.cleanups.splice(0).forEach(cleanup => cleanup());
        this.scroll = null;
    }

    private stop(): void {
        if (this.timer) {
            GLib.source_remove(this.timer);
            this.timer = 0;
        }
        // The adjustment is already gone when the view is destroyed with its scroll view.
        const adjustment = this.scroll?.hadjustment;
        if (adjustment)
            adjustment.value = adjustment.lower;
    }

    private restart(): void {
        this.stop();
        const scroll = this.scroll;
        if (!scroll)
            return;
        const adjustment = scroll.hadjustment;
        const motion = St.Settings.get() as any;
        const distance = adjustment.upper - adjustment.page_size - adjustment.lower;
        const reduced = 'ReducedMotion' in St && (motion.reduced_motion ?? motion.reducedMotion) === (St as any).ReducedMotion.REDUCE;
        if (!scroll.mapped || !motion.enable_animations || reduced || adjustment.page_size <= 0 || distance <= 1)
            return;
        const startedAt = GLib.get_monotonic_time() / 1000;
        this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 40, () => {
            const travel = distance / 30 * 1000;
            const elapsed = (GLib.get_monotonic_time() / 1000 - startedAt) % (travel * 2 + 3000);
            const progress = elapsed < 1500 ? 0 : elapsed < 1500 + travel
                ? (elapsed - 1500) / travel : elapsed < 3000 + travel
                    ? 1 : 1 - (elapsed - 3000 - travel) / travel;
            adjustment.value = adjustment.lower + distance * progress;
            return GLib.SOURCE_CONTINUE;
        });
    }
}
