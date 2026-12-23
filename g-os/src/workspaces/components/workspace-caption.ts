import {Component, input} from 'gnome-extension-framework/runtime';

/** The name of a workspace, under its small picture in the overview. */
@Component({selector: 'g-os-workspace-caption', templateUrl: './workspace-caption.gtpl'})
export class WorkspaceCaption {
    readonly name = input.required<string>();
}
