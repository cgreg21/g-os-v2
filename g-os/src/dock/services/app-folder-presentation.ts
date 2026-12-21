import St from 'gi://St';
import Clutter from 'gi://Clutter';
import type {FolderPresentation} from '../../common/models/app-folders.ts';
import {setIconShadow} from '../../common/services/icon-shadow.ts';
import {addRunningDot} from './running-dot.ts';

/** Points of the activity row: at most one per application shown in the preview. */
const MAX_ACTIVITY_DOTS = 4;
/** Distance, in pixels, that the icons move apart when the folder is hovered with the spread option. */
const SPREAD = 3;

export interface AppFolderPresentationOptions {
    readonly presentation: FolderPresentation;
    readonly apps: readonly string[];
    readonly isRunning: (id: string) => boolean;
    /** The Dock's icon padding: the folder's dots drop by it, to the height of the application dots. */
    readonly padding?: number;
}

/**
 * The options of an application folder that decorate its Dock button: the count badge, the activity dots, the
 * hover effect and the shadow of the preview icons. `refreshActivity` updates the dots when an app starts or stops.
 */
export function decorateAppFolder(button: St.Button, {presentation, apps, isRunning, padding = 0}: AppFolderPresentationOptions): {refreshActivity(): void} {
    const preview = button.get_child() as St.Widget | null;
    if (presentation.shadow && preview?.has_style_class_name('g-os-dock-app-folder-preview')) {
        for (const icon of preview.get_children())
            setIconShadow(icon, true);
    }
    if (presentation.badge) {
        button.add_child(new St.Label({style_class: 'g-os-dock-app-folder-badge', text: String(apps.length),
            x_expand: true, y_expand: true, x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.START}));
    }
    if (presentation.hover)
        attachHover(button, presentation.hover);
    return {refreshActivity: activityRefresher(button, presentation.activity, apps, isRunning, padding)};
}

function activityRefresher(button: St.Button, activity: number, apps: readonly string[],
    isRunning: (id: string) => boolean, padding: number): () => void {
    // The folder's dots sit on the bottom padding of its button: they are moved down by the padding plus 1 px,
    // to the height of the application dots (checked on the Dock's screenshot).
    const drop = padding + 1;
    if (activity === 1) {
        const dot = addRunningDot(button);
        dot.translation_y = drop;
        return () => { dot.visible = apps.some(isRunning); };
    }
    if (activity === 2) {
        const row = new St.BoxLayout({x_expand: true, y_expand: true, x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.END, style: 'spacing: 3px;', reactive: false, translation_y: drop});
        const dots = apps.slice(0, MAX_ACTIVITY_DOTS).map(() => {
            const dot = new St.Widget({style_class: 'app-grid-running-dot', visible: false});
            row.add_child(dot);
            return dot;
        });
        button.add_child(row);
        return () => {
            const running = apps.filter(isRunning).length;
            dots.forEach((dot, index) => { dot.visible = index < running; });
        };
    }
    return () => {};
}

/** Enlarges the preview (1) or spreads its icons from the centre (2) while the pointer is over the folder. */
function attachHover(button: St.Button, mode: number): void {
    button.connect('notify::hover', () => {
        const target = button.get_child() as any;
        if (!target)
            return;
        const hovered = button.hover;
        if (mode === 1) {
            target.set_pivot_point(0.5, 0.5);
            target.ease({scale_x: hovered ? 1.12 : 1, scale_y: hovered ? 1.12 : 1, duration: 160,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD});
            return;
        }
        const cells = target.get_children();
        const centreX = target.get_width() / 2;
        const centreY = target.get_height() / 2;
        for (const cell of cells) {
            const dx = Math.sign(cell.get_x() + cell.get_width() / 2 - centreX) * SPREAD * (hovered ? 1 : 0);
            const dy = Math.sign(cell.get_y() + cell.get_height() / 2 - centreY) * SPREAD * (hovered ? 1 : 0);
            cell.ease({translation_x: dx, translation_y: dy, duration: 160, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        }
    });
}
