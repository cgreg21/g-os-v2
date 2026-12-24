import { clamp } from 'gnome-extension-framework/runtime';
import {workspaceTitle, type NamedWorkspace} from '../../common/models/workspace-names.ts';

interface Area {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** A window on its screen, in shares of it from 0 to 1. */
export type WindowShare = Area;

/** Where a window is on a screen, without what goes past its edges; null when none of it is there. */
export function windowShare(window: Area, screen: Area): WindowShare | null {
    const share = (value: number, start: number, size: number) => clamp((value - start) / size, 0, 1);
    const [left, right] = [window.x, window.x + window.width].map(value => share(value, screen.x, screen.width));
    const [top, bottom] = [window.y, window.y + window.height].map(value => share(value, screen.y, screen.height));
    return right! > left! && bottom! > top! ? {x: left!, y: top!, width: right! - left!, height: bottom! - top!} : null;
}

/** The tile of each workspace: its number, or the name and the icon it was given; the one in use is lit. */
export function workspaceTiles(named: readonly (NamedWorkspace | undefined)[], count: number, current: number) {
    return Array.from({length: count}, (_, index) => ({
        key: String(index), index, active: index === current,
        label: named[index]?.name ?? String(index + 1), iconName: named[index]?.icon,
        accessibleName: workspaceTitle(named as readonly NamedWorkspace[], index + 1),
    }));
}
