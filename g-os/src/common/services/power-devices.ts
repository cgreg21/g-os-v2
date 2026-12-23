/** The devices of UPower, read over D-Bus: the list of its own library frees them twice. */
export function createPowerDeviceClient(Gio) {
    const devices = new Map();
    const handlers = new Map();
    let nextHandler = 0;
    const emit = (signal, ...args) => {
        if (disposed)
            return;
        for (const [name, callback] of handlers.values()) {
            if (name === signal)
                callback(client, ...args);
        }
    };
    const createDevice = objectPath => {
        const proxy = Gio.DBusProxy.new_for_bus_sync(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.NONE, null,
            'org.freedesktop.UPower', objectPath, 'org.freedesktop.UPower.Device', null);
        const properties = {
            kind: 'Type', is_present: 'IsPresent', is_rechargeable: 'IsRechargeable', percentage: 'Percentage',
            state: 'State', vendor: 'Vendor', model: 'Model', power_supply: 'PowerSupply', native_path: 'NativePath',
            icon_name: 'IconName', time_to_full: 'TimeToFull', time_to_empty: 'TimeToEmpty',
            energy_rate: 'EnergyRate', capacity: 'Capacity',
        };
        const device = {
            get_object_path: () => objectPath,
            connect(signal, callback) {
                const property = properties[signal.slice('notify::'.length).replaceAll('-', '_')];
                return proxy.connect('g-properties-changed', (_proxy, changed, invalidated) => {
                    if (changed.lookup_value(property, null) || invalidated.includes(property))
                        callback(device);
                });
            },
            disconnect: id => proxy.disconnect(id),
            dispose: () => proxy.run_dispose?.(),
        };
        for (const [name, property] of Object.entries(properties)) {
            Object.defineProperty(device, name, {get: () => proxy.get_cached_property(property)?.deep_unpack()});
        }
        return device;
    };
    const client = {
        get_devices2: () => [...devices.values()],
        connect(signal, callback) {
            const id = ++nextHandler;
            handlers.set(id, [signal, callback]);
            return id;
        },
        disconnect: id => handlers.delete(id),
        dispose() {
            if (disposed)
                return;
            disposed = true;
            if (rootSignal && root)
                root.disconnect(rootSignal);
            rootSignal = 0;
            for (const device of devices.values())
                device.dispose?.();
            devices.clear();
            handlers.clear();
            root?.run_dispose?.();
        },
    };
    let root;
    let rootSignal;
    let disposed = false;
    try {
        root = Gio.DBusProxy.new_for_bus_sync(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.NONE, null,
            'org.freedesktop.UPower', '/org/freedesktop/UPower', 'org.freedesktop.UPower', null);
        const add = objectPath => {
            if (disposed || devices.has(objectPath))
                return;
            try {
                const device = createDevice(objectPath);
                devices.set(objectPath, device);
                emit('device-added', device);
            } catch {}
        };
        rootSignal = root.connect('g-signal', (_proxy, _sender, signal, parameters) => {
            if (disposed)
                return;
            const [objectPath] = parameters.deep_unpack();
            if (signal === 'DeviceAdded')
                add(objectPath);
            else if (signal === 'DeviceRemoved') {
                const device = devices.get(objectPath);
                if (!device)
                    return;
                devices.delete(objectPath);
                emit('device-removed', objectPath);
                device.dispose?.();
            }
        });
        for (const objectPath of root.call_sync('EnumerateDevices', null, Gio.DBusCallFlags.NONE, -1, null)
            .deep_unpack()[0]) {
            try { devices.set(objectPath, createDevice(objectPath)); } catch {}
        }
    } catch {
        if (rootSignal && root)
            root.disconnect(rootSignal);
        rootSignal = 0;
        for (const device of devices.values())
            device.dispose?.();
        devices.clear();
        root?.run_dispose?.();
        root = null;
    }
    return client;
}
