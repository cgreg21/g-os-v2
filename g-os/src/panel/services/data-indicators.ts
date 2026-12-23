import type GioAPI from 'gi://Gio';
import type GLibAPI from 'gi://GLib';
import {
    type JsonHttpRequest, formatBytes, parseSystemStats, SystemDataService, type SystemRequest, type SystemSnapshot,
    errorMessage,
} from 'gnome-extension-framework/runtime';
export type {SystemSnapshot} from 'gnome-extension-framework/runtime';
import {call} from '../../common/services/gio-call.ts';
import {createMenuHeader, createMenuRow} from '../models/menu-layout.ts';
import {type IndicatorContext} from '../models/indicator-types.ts';
import {parseWeather, parseWeatherLocation, WEATHER_FIELDS, type WeatherLocation, type WeatherSnapshot} from '../models/weather.ts';

interface DataEnvironment {
    GLib: typeof GLibAPI;
    readSystem(): SystemRequest;
    requestJson(url: string): JsonHttpRequest;
    systemData?: SystemDataService;
}

export function readPanelSystemStats(Gio: typeof GioAPI, priority: number): SystemRequest {
    const cancellable = new Gio.Cancellable();
    const read = (path: string) => call<string>(done => Gio.File.new_for_path(path).load_contents_async(cancellable, done),
        (file, result) => {
            const [ok, contents] = file.load_contents_finish(result);
            if (!ok)
                throw new Error(`Lecture impossible : ${path}`);
            return new TextDecoder().decode(contents);
        });
    const sensors = async () => {
        const directory = Gio.File.new_for_path('/sys/class/thermal');
        const enumerator = await call<GioAPI.FileEnumerator>(done => directory.enumerate_children_async('standard::name',
            Gio.FileQueryInfoFlags.NONE, priority, cancellable, done), (file, result) => file.enumerate_children_finish(result));
        try {
            const entries = await call<GioAPI.FileInfo[]>(done => enumerator.next_files_async(32, priority, cancellable, done),
                (sender, result) => sender.next_files_finish(result));
            const paths = entries.map(entry => entry.get_name()).filter(name => /^thermal_zone\d+$/.test(name))
                .sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).slice(0, 8);
            const temperatures: {name: string; value: number}[] = [];
            const errors: string[] = [];
            for (const name of paths) {
                try {
                    const value = Number((await read(`/sys/class/thermal/${name}/temp`)).trim()) / 1000;
                    if (!Number.isFinite(value) || value < -100 || value > 250)
                        throw new Error(`Valeur thermique invalide : ${name}`);
                    temperatures.push({name, value});
                } catch (error) {
                    if (cancellable.is_cancelled())
                        throw error;
                    errors.push(errorMessage(error));
                }
            }
            return {temperatures, sensorError: errors.join('; ')};
        } finally {
            await call(done => enumerator.close_async(priority, null, done), (sender, result) => sender.close_finish(result));
        }
    };
    const promise = (async () => {
        const values = await Promise.all(['/proc/stat', '/proc/meminfo', '/proc/uptime', '/proc/loadavg'].map(read));
        const stats = parseSystemStats(values[0], values[1], values[2], values[3]);
        if (stats.cpuTotal <= 0 || stats.memoryTotal <= 0)
            throw new Error('Compteurs système indisponibles');
        let temperatures: SystemSnapshot['temperatures'] = [];
        let sensorError = '';
        try {
            ({temperatures, sensorError} = await sensors());
        } catch (error) {
            if (cancellable.is_cancelled())
                throw error;
            sensorError = errorMessage(error);
        }
        return {...stats, temperatures, sensorError};
    })();
    return {promise, cancel: () => cancellable.cancel()};
}

export class DataIndicatorService {
    private readonly systemData: SystemDataService;
    private readonly ownsSystemData: boolean;
    private readonly systemSubscriptions = new Set<() => void>();
    get system(): SystemSnapshot | null { return this.systemData.system; }
    get cpu(): number | null { return this.systemData.cpu; }
    get systemError(): string { return this.systemData.systemError; }
    weather: WeatherSnapshot | null = null;
    weatherError = '';
    private weatherListeners = new Set<() => void>();
    private weatherTimer = 0;
    private weatherRequest: JsonHttpRequest | null = null;
    private weatherGeneration = 0;
    private disposed = false;
    private city = '';
    private location: WeatherLocation | null = null;

    constructor(private readonly environment: DataEnvironment) {
        this.ownsSystemData = !environment.systemData;
        this.systemData = environment.systemData ?? new SystemDataService(environment);
    }

    subscribeSystem(callback: () => void): () => void {
        if (this.disposed)
            return () => {};
        const unsubscribe = this.systemData.subscribe(callback);
        const stop = () => {
            this.systemSubscriptions.delete(stop);
            unsubscribe();
        };
        this.systemSubscriptions.add(stop);
        return stop;
    }

    subscribeWeather(city: string, callback: () => void): () => void {
        if (this.disposed)
            return () => {};
        if (this.city !== city.trim()) {
            this.stopWeather();
            this.city = city.trim();
            this.location = null;
            this.weather = null;
            this.weatherError = '';
            for (const listener of this.weatherListeners)
                listener();
        }
        this.weatherListeners.add(callback);
        callback();
        if (this.city && !this.weatherTimer) {
            const {GLib} = this.environment;
            this.refreshWeather();
            this.weatherTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 900, () => {
                this.refreshWeather();
                return GLib.SOURCE_CONTINUE;
            });
        }
        return () => {
            this.weatherListeners.delete(callback);
            if (!this.weatherListeners.size)
                this.stopWeather();
        };
    }

    refreshSystem(): void {
        this.systemData.refresh();
    }

    refreshWeather(): void {
        if (this.disposed || this.weatherRequest || !this.city || !this.weatherListeners.size)
            return;
        const generation = this.weatherGeneration;
        const run = async () => {
            const json = async (url: string) => {
                const request = this.environment.requestJson(url);
                this.weatherRequest = request;
                return request.promise;
            };
            if (!this.location) {
                const data = await json('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&format=json&name=' +
                    encodeURIComponent(this.city));
                if (this.disposed || generation !== this.weatherGeneration)
                    return;
                this.location = parseWeatherLocation(data);
            }
            const {latitude, longitude, name} = this.location;
            const data = await json(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&${WEATHER_FIELDS}`);
            if (!this.disposed && generation === this.weatherGeneration) {
                this.weather = parseWeather(data, name);
                this.weatherError = '';
            }
        };
        void run().catch(error => {
            if (!this.disposed && generation === this.weatherGeneration) {
                this.weatherError = errorMessage(error);
                console.warn('G-OS weather indicator:', error);
            }
        }).finally(() => {
            if (generation === this.weatherGeneration) {
                this.weatherRequest = null;
                for (const listener of this.weatherListeners)
                    listener();
            }
        });
    }

    private stopWeather(): void {
        this.weatherGeneration++;
        if (this.weatherTimer)
            this.environment.GLib.source_remove(this.weatherTimer);
        this.weatherTimer = 0;
        this.weatherRequest?.cancel();
        this.weatherRequest = null;
    }

    destroy(): void {
        this.disposed = true;
        for (const unsubscribe of this.systemSubscriptions)
            unsubscribe();
        if (this.ownsSystemData)
            this.systemData.destroy();
        this.stopWeather();
        this.weatherListeners.clear();
    }
}

export function createDataIndicators(context: IndicatorContext, service: DataIndicatorService): void {
    if (context.enabled('system')) {
        const handle = context.create('system', 'Moniteur système', 'utilities-system-monitor-symbolic');
        const refresh = () => {
            const stats = service.system;
            const cpu = service.cpu === null ? '…' : `${service.cpu} %`;
            handle.setLabel(service.systemError ? '!' : cpu);
            handle.setAccessibleName(service.systemError ? `Système : ${service.systemError}` : `CPU ${cpu}`);
            handle.setVisible(true);
            handle.menu.removeAll();
            handle.menu.addMenuItem(createMenuHeader(context,
                {title: 'Moniteur système', iconName: 'utilities-system-monitor-symbolic'}).item);
            if (service.systemError)
                handle.menu.addMenuItem(createMenuRow(context, {label: 'Lecture indisponible', detail: service.systemError}));
            if (stats) {
                handle.menu.addMenuItem(createMenuRow(context, {label: 'CPU', trailing: cpu}));
                handle.menu.addMenuItem(createMenuRow(context, {label: 'Mémoire',
                    trailing: `${formatBytes(stats.memoryUsed)} / ${formatBytes(stats.memoryTotal)}`}));
                handle.menu.addMenuItem(createMenuRow(context, {label: 'Charge', trailing: stats.load.toFixed(2)}));
                for (const sensor of stats.temperatures)
                    handle.menu.addMenuItem(createMenuRow(context, {label: sensor.name, trailing: `${sensor.value.toFixed(1)} °C`}));
                if (!stats.temperatures.length || stats.sensorError)
                    handle.menu.addMenuItem(createMenuRow(context, {label: 'Sondes thermiques',
                        detail: stats.sensorError || 'Aucune sonde thermique accessible'}));
            } else if (!service.systemError) {
                handle.menu.addMenuItem(createMenuRow(context, {label: 'Lecture des compteurs…'}));
            }
        };
        context.cleanup.add(service.subscribeSystem(refresh));
    }
    if (context.enabled('weather')) {
        const city = context.settings.get_string('panel-weather-location');
        const handle = context.create('weather', 'Météo', 'weather-clear-symbolic');
        const refresh = () => {
            const weather = service.weather;
            handle.setVisible(true);
            handle.setIcon(service.weatherError ? 'weather-severe-alert-symbolic' : weather?.icon ?? 'weather-clear-symbolic');
            handle.setLabel(weather ? `${Math.round(weather.temperature)} °C` : '…');
            const description = weather ? `${weather.location} : ${weather.temperature} °C, ${weather.condition}` : 'Météo';
            handle.setAccessibleName(service.weatherError ? `${description} — ${service.weatherError}` : description);
            handle.menu.removeAll();
            handle.menu.addMenuItem(createMenuHeader(context, {title: weather?.location || city || 'Météo',
                iconName: weather?.icon ?? 'weather-clear-symbolic'}).item);
            if (weather) {
                handle.menu.addMenuItem(createMenuRow(context, {label: weather.condition, trailing: `${weather.temperature} °C`}));
                handle.menu.addMenuItem(createMenuRow(context, {
                    label: service.weatherError ? 'Dernière mesure disponible' : 'Mesure locale',
                    trailing: weather.time.replace('T', ' '),
                }));
            }
            const detail = service.weatherError || (!city.trim()
                ? 'Configurer une ville dans les préférences G-Os' : !weather ? 'Chargement…' : '');
            if (detail)
                handle.menu.addMenuItem(createMenuRow(context,
                    {label: service.weatherError ? 'Météo indisponible' : 'Configuration', detail}));
            handle.menu.addMenuItem(createMenuRow(context, {label: 'Actualiser', iconName: 'view-refresh-symbolic',
                onActivate: () => service.refreshWeather()}));
            handle.menu.addMenuItem(createMenuRow(context, {
                label: 'Source : Open-Meteo', detail: 'Données sous licence CC BY 4.0',
                onActivate: () => context.Gio.AppInfo.launch_default_for_uri_async(
                    'https://open-meteo.com/', null, null, (_source, result) => {
                        try {
                            context.Gio.AppInfo.launch_default_for_uri_finish(result);
                        } catch (error) {
                            context.notifyError('Source météo', errorMessage(error));
                        }
                    }),
            }));
        };
        context.cleanup.add(service.subscribeWeather(city, refresh));
    }
}
