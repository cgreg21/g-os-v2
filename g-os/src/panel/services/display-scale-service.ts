import type {MonitorsPayload, MonitorsState} from '../../core/models/monitors-config.ts';
import {applyMonitors, PERSISTENT, readMonitors} from '../../core/services/display-config.ts';
import {displayScaleApplyPayload, displayTransformApplyPayload} from '../models/display-scale.ts';

export class DisplayScaleService {
    private state: MonitorsState | null = null;
    private disposed = false;

    constructor(private readonly onChanged: () => void = () => {}) {}

    getState(): MonitorsState | null {
        return this.state;
    }

    async refresh(): Promise<MonitorsState | null> {
        if (this.disposed)
            return null;
        try {
            const state = await readMonitors();
            if (this.disposed)
                return null;
            this.state = state;
            this.onChanged();
            return state;
        } catch (error) {
            console.error('G-OS display scale state:', error);
            return null;
        }
    }

    apply(connector: string, scale: number): Promise<boolean> {
        return this.change(state => displayScaleApplyPayload(state, connector, scale));
    }

    turn(connector: string, transform: number): Promise<boolean> {
        return this.change(state => displayTransformApplyPayload(state, connector, transform));
    }

    private async change(payloadFor: (state: MonitorsState) => MonitorsPayload | null): Promise<boolean> {
        const state = await this.refresh();
        if (!state)
            return false;
        const payload = payloadFor(state);
        if (!payload) {
            console.error('G-OS display scale: invalid monitor configuration');
            return false;
        }
        try {
            await applyMonitors(payload, PERSISTENT);
        } catch (error) {
            console.error('G-OS display scale:', error);
            return false;
        }
        if (this.disposed)
            return false;
        await this.refresh();
        return true;
    }

    destroy(): void {
        this.disposed = true;
    }
}
