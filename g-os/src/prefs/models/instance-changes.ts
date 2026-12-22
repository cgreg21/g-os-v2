import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {Monitor, Target} from './widget-manager-model.ts';

/** The patch a saved instance form makes: the screen and cell (or the Dock size), and the lock, foreground and configuration. */
export function instanceChanges(target: Target, monitors: Monitor[], screen: number, instance: WidgetInstance,
    numbers: Record<string, number>, rest: {locked: boolean; foreground: boolean; config: Record<string, unknown>}): Partial<WidgetInstance> {
    const {column, row, columns, rows, dockSize} = numbers;
    return {
        ...(target === 'desktop' ? {column, row, columns, rows} : target === 'dock' ? {dockSize} : {}),
        monitor: target === 'dock' ? '*' : monitors[screen]?.id ?? instance.monitor,
        locked: rest.locked, foreground: rest.foreground, config: {...rest.config},
    } as Partial<WidgetInstance>;
}
