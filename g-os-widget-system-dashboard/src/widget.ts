// g-os importe ce module sous le nom widget.js et appelle create(context) pour chaque instance.
// Le contexte et les acteurs St sont manipulés dynamiquement : ils sont typés any.
import { cpuUsage, errorMessage } from 'gnome-extension-framework/runtime';
export function create(context: any) {
    const { api, config } = context;
    const dock = context.target === 'dock';
    const square = dock && context.square;
    const view = api.card('Tableau de bord système', 'utilities-system-monitor');
    const value = square ? api.icon('utilities-system-monitor', context.iconSize)
        : api.label('CPU …', { style_class: 'g-os-utility-value' });
    view.body.add_child(value);
    const memory = dock ? null : api.label('Mémoire …');
    const disk = dock ? null : api.label('Stockage …');
    const temperature = dock ? null : api.label('Températures …');
    for (const label of [memory, disk, temperature])
        if (label)
            view.body.add_child(label);
    let closed = false;
    let systemPending = false;
    let diskPending = false;
    let previous: any = null;
    const updateSystem = () => {
        if (closed || systemPending)
            return;
        systemPending = true;
        api.systemStats().then((stats: any) => {
            if (closed)
                return;
            const cpu = cpuUsage(previous, stats);
            previous = stats;
            const text = cpu === null ? 'CPU …' : `CPU ${cpu} %`;
            if (square)
                value.accessible_name = text;
            else
                value.text = text;
            if (cpu !== null)
                api.setDynamicLevel(cpu / 100);
            if (memory)
                memory.text = `Mémoire ${api.formatBytes(stats.memoryUsed)} / ${api.formatBytes(stats.memoryTotal)}`;
            if (temperature) {
                const readings = stats.temperatures.map((sensor: any) => `${sensor.name} ${sensor.value.toFixed(1)} °C`).join(' · ');
                temperature.text = stats.sensorError
                    ? `${readings ? `${readings} · ` : ''}Sondes : ${stats.sensorError}`
                    : readings || 'Aucune sonde thermique disponible';
            }
        }).catch((error: any) => {
            if (closed)
                return;
            previous = null;
            const text = `Système indisponible : ${errorMessage(error)}`;
            if (square)
                value.accessible_name = text;
            else
                value.text = text;
            if (memory)
                memory.text = 'Mémoire indisponible';
            if (temperature)
                temperature.text = 'Températures indisponibles';
        }).finally(() => { systemPending = false; });
    };
    const updateDisk = () => {
        if (closed || diskPending || !disk)
            return;
        diskPending = true;
        api.diskStats(config.path).then((stats: any) => {
            if (closed)
                return;
            if (!(stats.total > 0))
                throw new Error('Capacité indisponible');
            disk.text = `Stockage ${api.formatBytes(stats.free)} libres / ${api.formatBytes(stats.total)}`;
        }).catch((error: any) => {
            if (!closed)
                disk.text = `Stockage indisponible : ${errorMessage(error)}`;
        }).finally(() => { diskPending = false; });
    };
    const update = () => { updateSystem(); updateDisk(); };
    api.onCleanup(() => { closed = true; });
    api.every(config.interval * 1000, update);
    update();
    return { ...view, update };
}
