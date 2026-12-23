import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {cleanWorkspaceName, WORKSPACE_ICON, type NamedWorkspace} from '../../common/models/workspace-names.ts';
import {sortedIconNames, ThemeIcons} from '../services/theme-icons.ts';

/** The name and the icon of a workspace, and what it turns on. */
@Component({selector: 'g-os-workspace-form', templateUrl: './workspace-form.gtpl'})
export class WorkspaceForm {
    readonly workspace = input.required<NamedWorkspace>();
    readonly name = signal('');
    readonly icon = signal(WORKSPACE_ICON);
    readonly concentration = signal(false);
    /** Whether its Dock has its own applications. */
    readonly ownApps = signal(false);
    readonly defaultIcon = WORKSPACE_ICON;
    private readonly theme = new ThemeIcons();
    readonly iconNames = computed(() => sortedIconNames(this.theme.names().filter(name => name.endsWith('-symbolic')), this.icon.get()));

    onInit(): void {
        this.name.set(this.workspace().name);
        this.icon.set(this.workspace().icon);
        this.concentration.set(this.workspace().concentration);
        this.ownApps.set(this.workspace().apps !== null);
    }

    onDestroy(): void {
        this.theme.destroy();
    }

    /** The workspace, without its pinned applications: only `ownApps` is known here. */
    result(): Omit<NamedWorkspace, 'apps'> {
        return {id: this.workspace().id, name: cleanWorkspaceName(this.name.get()), icon: this.icon.get(), concentration: this.concentration.get()};
    }
}
