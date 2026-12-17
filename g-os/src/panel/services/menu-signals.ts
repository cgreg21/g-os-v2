export class MenuSignals {
    [key: string]: any;
    constructor() { this.signals = new Map(); this.nextSignal = 0; }
    connect(signal, callback) { this.signals.set(++this.nextSignal, [signal, callback]); return this.nextSignal; }
    disconnect(id) { this.signals.delete(id); }
    clear() { this.signals.clear(); }
    emit(signal, ...args) {
        for (const [name, callback] of [...this.signals.values()]) {
            if (name === signal)
                callback(this, ...args);
        }
    }
}
