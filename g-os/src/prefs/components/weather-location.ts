import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The weather city: saved when the user applies it, in red when it cannot be saved. */
@Component({selector: 'g-os-weather-location', templateUrl: './weather-location.gtpl'})
export class WeatherLocation {
    readonly m = input.required<PrefsModel>();
    /** What the city is sent for. */
    readonly use = input('La ville, puis ses coordonnées, sont envoyées à Open-Meteo toutes les 15 minutes. Aucune géolocalisation automatique.');
    draft: string | null = null;
    readonly failed = signal(false);

    save(): void {
        const city = (this.draft ?? this.m().s['panel-weather-location']).trim();
        this.failed.set(!this.m().settings.set_string('panel-weather-location', city));
    }
}
