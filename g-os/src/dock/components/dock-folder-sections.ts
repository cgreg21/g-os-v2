import type Clutter from 'gi://Clutter';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

interface Section {
    readonly title: string;
    readonly content: Clutter.Actor;
}

/** The parts of a folder opened by date, each under its title. */
@Component({selector: 'g-os-dock-folder-sections', templateUrl: './dock-folder-sections.gtpl'})
export class DockFolderSections {
    readonly sections = input<readonly Section[]>([]);
    readonly textSize = input(12);
}

export function createDockFolderSections(sections: readonly Section[], textSize: number) {
    return mountShellView(DockFolderSections, {sections, textSize}).view.node as St.BoxLayout;
}
