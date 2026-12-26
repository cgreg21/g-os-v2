import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {Monitor, Target} from './widget-manager-model.ts';

/**
 * The patch a saved instance form makes: the screen and cell (or the Dock size), and the lock, foreground and configuration.
 * `instance` is as the form shows it, on the present area of its screen: a cell that is not changed is not saved.
 */
export function instanceChanges(target: Target, monitors: Monitor[], screen: number, instance: WidgetInstance,
    numbers: Record<string, number>, rest: {locked: boolean; foreground: boolean; config: Record<string, unknown>}): Partial<WidgetInstance> {
    const {column, row, columns, rows, dockSize} = numbers;
    const {areaWidth, areaHeight} = instance;
    const moved = column !== instance.column || row !== instance.row;
    return {
        ...(target === 'desktop' ? {columns, rows, ...(moved && {column, row, ...(areaWidth && {areaWidth, areaHeight})})} : target === 'dock' ? {dockSize} : {}),
        monitor: target === 'dock' ? '*' : monitors[screen]?.id ?? instance.monitor,
        locked: rest.locked, foreground: rest.foreground, config: {...rest.config},
    } as Partial<WidgetInstance>;
}
