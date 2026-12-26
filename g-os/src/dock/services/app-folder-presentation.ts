import St from 'gi://St';
import Clutter from 'gi://Clutter';
import type {FolderPresentation} from '../../common/models/app-folders.ts';
import {setIconShadow} from '../../common/services/icon-shadow.ts';
import type {ButtonStack} from '../components/button-stack.ts';
import {addRunningDot} from './running-dot.ts';

/** Points of the activity row: at most one per application shown in the preview. */
const MAX_ACTIVITY_DOTS = 4;
/** Distance, in pixels, that the icons move apart when the folder is hovered with the spread option. */
const SPREAD = 3;

export interface AppFolderPresentationOptions {
    readonly presentation: FolderPresentation;
    readonly apps: readonly string[];
    readonly isRunning: (id: string) => boolean;
}

export interface FolderActivity {
    readonly dot: St.Widget | null;
    refreshActivity(): void;
}

/**
 * The options of an application folder that decorate its Dock button: the count badge, the activity dots, the
 * hover effect and the shadow of the preview icons. `dot` is the activity dot, or the row of dots, that the Dock
 * places as an application's; `refreshActivity` updates it when an app starts or stops.
 */
export function decorateAppFolder(button: St.Button, {stack, content: preview}: ButtonStack,
    {presentation, apps, isRunning}: AppFolderPresentationOptions): FolderActivity {
    if (presentation.shadow && preview.has_style_class_name('g-os-dock-app-folder-preview')) {
        for (const icon of preview.get_children())
            setIconShadow(icon as St.Icon, true);
    }
    if (presentation.badge) {
        const count = new St.Label({text: String(apps.length), x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER});
        stack.add_child(new St.Bin({style_class: 'g-os-dock-app-folder-badge', child: count,
            x_expand: true, y_expand: true, x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.START}));
    }
    if (presentation.hover)
        attachHover(button, preview, presentation.hover);
    return folderActivity(stack, presentation.activity, apps, isRunning);
}

function folderActivity(stack: St.Widget, activity: number, apps: readonly string[],
    isRunning: (id: string) => boolean): FolderActivity {
    if (activity === 1) {
        const dot = addRunningDot(stack);
        return {dot, refreshActivity: () => { dot.visible = apps.some(isRunning); }};
    }
    if (activity === 2) {
        const row = new St.BoxLayout({x_expand: true, y_expand: true, x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.END, style: 'spacing: 3px;', reactive: false});
        const dots = apps.slice(0, MAX_ACTIVITY_DOTS).map(() => {
            const dot = new St.Widget({style_class: 'app-grid-running-dot', visible: false});
            row.add_child(dot);
            return dot;
        });
        stack.add_child(row);
        return {dot: row, refreshActivity: () => {
            const running = apps.filter(isRunning).length;
            dots.forEach((dot, index) => { dot.visible = index < running; });
        }};
    }
    return {dot: null, refreshActivity: () => {}};
}

/** Enlarges the preview (1) or spreads its icons from the centre (2) while the pointer is over the folder. */
function attachHover(button: St.Button, target: any, mode: number): void {
    button.connect('notify::hover', () => {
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
