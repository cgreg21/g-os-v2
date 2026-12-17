import {Component, input, type ReadonlySignal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

export interface PowerProfileChoice {
    readonly profile: string;
    readonly label: string;
    readonly accessibleName: string;
    readonly active: boolean;
}

export interface PowerProfilesOwner {
    readonly profileChoices: ReadonlySignal<readonly PowerProfileChoice[]>;
    pickProfile(profile: string): void;
}

/** The power modes side by side, the active one checked. */
@Component({selector: 'g-os-power-profiles', templateUrl: './power-profiles.gtpl'})
export class PowerProfiles {
    readonly owner = input.required<PowerProfilesOwner>();
}

/** Mounts the choices; destroying their actor destroys the view. */
export function createPowerProfiles(owner: PowerProfilesOwner) {
    const view = mountShellView(PowerProfiles, {owner});
    return view.view.node;
}
