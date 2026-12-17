import type GioAPI from 'gi://Gio';
import type GLibAPI from 'gi://GLib';
import {type JsonHttpRequest} from 'gnome-extension-framework/runtime';
import {formatBytes, parseSystemStats} from 'gnome-extension-framework/runtime';
import {SystemDataService, type SystemRequest, type SystemSnapshot} from 'gnome-extension-framework/runtime';
export type {SystemSnapshot} from 'gnome-extension-framework/runtime';
import {errorMessage} from 'gnome-extension-framework/runtime';
import {createMenuHeader, createMenuRow} from '../models/menu-layout.ts';
import {type IndicatorContext} from '../models/indicator-types.ts';

interface WeatherLocation {
    name: string;
    latitude: number;
    longitude: number;
}

export interface WeatherSnapshot {
    location: string;
    temperature: number;
    condition: string;
    icon: string;
    time: string;
    forecast: WeatherForecast[];
}

export interface WeatherForecast {
    date: string;
    minimum: number;
    maximum: number;
    rainProbability: number;
    condition: string;
}

interface DataEnvironment {
    GLib: typeof GLibAPI;
    readSystem(): SystemRequest;
    requestJson(url: string): JsonHttpRequest;
    systemData?: SystemDataService;
}

export function readPanelSystemStats(Gio: typeof GioAPI, priority: number): SystemRequest {
    const cancellable = new Gio.Cancellable();
    const read = (path: string) => new Promise<string>((resolve, reject) => {
        Gio.File.new_for_path(path).load_contents_async(cancellable, (file, result) => {
            try {
                const [ok, contents] = file!.load_contents_finish(result);
                if (!ok)
                    throw new Error(`Lecture impossible : ${path}`);
                resolve(new TextDecoder().decode(contents));
            } catch (error) {
                reject(error);
            }
        });
    });
    const sensors = async () => {
        const directory = Gio.File.new_for_path('/sys/class/thermal');
        const enumerator = await new Promise<GioAPI.FileEnumerator>((resolve, reject) =>
            directory.enumerate_children_async('standard::name', Gio.FileQueryInfoFlags.NONE, priority,
                cancellable, (file, result) => {
                    try { resolve(file!.enumerate_children_finish(result)); } catch (error) { reject(error); }
                }));
        try {
            const entries = await new Promise<GioAPI.FileInfo[]>((resolve, reject) =>
                enumerator.next_files_async(32, priority, cancellable, (sender, result) => {
                    try { resolve(sender!.next_files_finish(result)); } catch (error) { reject(error); }
                }));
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
            await new Promise<void>((resolve, reject) => enumerator.close_async(priority, null, (sender, result) => {
                try { sender!.close_finish(result); resolve(); } catch (error) { reject(error); }
            }));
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

function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new Error('Réponse météo invalide');
    return value as Record<string, unknown>;
}

export function parseWeatherLocation(data: unknown): WeatherLocation {
    const results = record(data).results;
    if (!Array.isArray(results) || !results.length)
        throw new Error('Ville introuvable ; préciser le nom de la ville');
    const first = record(results[0]);
    if (typeof first.name !== 'string' || typeof first.latitude !== 'number' ||
        typeof first.longitude !== 'number' || !Number.isFinite(first.latitude) ||
        !Number.isFinite(first.longitude) || Math.abs(first.latitude) > 90 || Math.abs(first.longitude) > 180)
        throw new Error('Coordonnées météo invalides');
    return {name: [first.name, first.admin1, first.country].filter(value => typeof value === 'string').join(', '),
        latitude: first.latitude, longitude: first.longitude};
}

export function weatherCondition(code: number, isDay: boolean): {condition: string; icon: string} {
    if (code === 0)
        return {condition: 'Ciel dégagé', icon: isDay ? 'weather-clear-symbolic' : 'weather-clear-night-symbolic'};
    if ([1, 2].includes(code))
        return {condition: 'Éclaircies', icon: isDay ? 'weather-few-clouds-symbolic' : 'weather-few-clouds-night-symbolic'};
    if (code === 3)
        return {condition: 'Couvert', icon: 'weather-overcast-symbolic'};
    if ([45, 48].includes(code))
        return {condition: 'Brouillard', icon: 'weather-fog-symbolic'};
    if ([71, 73, 75, 77, 85, 86].includes(code))
        return {condition: 'Neige', icon: 'weather-snow-symbolic'};
    if ([95, 96, 99].includes(code))
        return {condition: 'Orages', icon: 'weather-storm-symbolic'};
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code))
        return {condition: 'Pluie', icon: 'weather-showers-symbolic'};
    return {condition: `Code météo ${code}`, icon: 'weather-severe-alert-symbolic'};
}

export function parseWeather(data: unknown, location: string): WeatherSnapshot {
    const response = record(data);
    const current = record(response.current);
    if (typeof current.temperature_2m !== 'number' || !Number.isFinite(current.temperature_2m) ||
        typeof current.weather_code !== 'number' || !Number.isInteger(current.weather_code) ||
        typeof current.time !== 'string' || (current.is_day !== 0 && current.is_day !== 1))
        throw new Error('Mesure météo incomplète');
    const forecast: WeatherForecast[] = [];
    if (response.daily && typeof response.daily === 'object' && !Array.isArray(response.daily)) {
        const daily = record(response.daily);
        const {time, temperature_2m_min: minimum, temperature_2m_max: maximum,
            precipitation_probability_max: rain, weather_code: codes} = daily;
        if (Array.isArray(time) && Array.isArray(minimum) && Array.isArray(maximum) &&
            Array.isArray(rain) && Array.isArray(codes)) {
            for (let index = 0; index < Math.min(3, time.length); index++) {
                const date = time[index];
                const low = minimum[index];
                const high = maximum[index];
                const probability = rain[index];
                const code = codes[index];
                if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                    typeof low !== 'number' || !Number.isFinite(low) ||
                    typeof high !== 'number' || !Number.isFinite(high) ||
                    typeof probability !== 'number' || !Number.isFinite(probability) ||
                    probability < 0 || probability > 100 ||
                    typeof code !== 'number' || !Number.isInteger(code)) {
                    forecast.length = 0;
                    break;
                }
                forecast.push({date, minimum: low, maximum: high, rainProbability: probability,
                    condition: weatherCondition(code, true).condition});
            }
        }
    }
    return {location, temperature: current.temperature_2m, time: current.time, forecast,
        ...weatherCondition(current.weather_code, current.is_day === 1)};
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
            const data = await json(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
                '&current=temperature_2m,weather_code,is_day' +
                '&daily=weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max' +
                '&forecast_days=3&timezone=auto');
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
