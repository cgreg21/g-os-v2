import {Component, computed, input} from 'gnome-extension-framework/runtime';
import {workspaceTitle, type NamedWorkspace} from '../../common/models/workspace-names.ts';

/** The workspaces in a row: the name of the one in use, the icon of the others, and a dot for those without a name. */
@Component({selector: 'g-os-workspace-strip', templateUrl: './workspace-strip.gtpl'})
export class WorkspaceStrip {
    readonly named = input.required<readonly NamedWorkspace[]>();
    readonly count = input.required<number>();
    /** The place of the one in use, from 0. */
    readonly current = input.required<number>();
    readonly items = computed(() => Array.from({length: this.count()}, (_, index) => ({
        active: index === this.current(),
        icon: this.named()[index]?.icon ?? '',
        concentration: this.named()[index]?.concentration ?? false,
        title: workspaceTitle(this.named(), index + 1),
    })));
}
