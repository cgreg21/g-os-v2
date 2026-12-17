// g-os importe ce module sous le nom widget.js et appelle create(context) pour chaque instance.
// Le contexte et les acteurs St sont manipulés dynamiquement : ils sont typés any.
export function create(context: any) {
    const { api } = context;
    const dock = context.target === 'dock';
    const view = api.card('Météo', 'weather-overcast');
    const square = dock && context.square;
    const icon = api.icon('weather-overcast', square ? context.iconSize : 24);
    const summary = api.box({});
    summary.add_child(icon);
    const value = square ? null : api.label('Chargement…', { style_class: 'g-os-utility-value' });
    if (value)
        summary.add_child(value);
    view.body.add_child(summary);
    const status = dock ? null : api.label('');
    const forecast = dock ? null : api.box({ vertical: true });
    if (status)
        view.body.add_child(status);
    if (forecast)
        view.body.add_child(forecast);
    const update = ({ weather, error, city }: any) => {
        icon.icon_name = error ? 'weather-severe-alert' : (weather?.icon ?? 'weather-overcast').replace(/-symbolic$/, '');
        icon.accessible_name = error ? `Météo indisponible : ${error}`
            : weather ? `${weather.location}, ${weather.temperature} degrés, ${weather.condition}` : 'Météo indisponible';
        if (value)
            value.text = weather ? `${Math.round(weather.temperature)} °C` : error ? 'Indisponible' : city.trim() ? 'Chargement…' : 'Ville non configurée';
        if (status)
            status.text = error ? `${weather ? 'Dernière mesure — ' : ''}${error}`
                : weather ? `${weather.location} · ${weather.condition}` : city.trim() ? '' : 'Configurer la ville dans les préférences de la barre';
        if (forecast) {
            forecast.destroy_all_children();
            if (weather?.forecast.length) {
                for (const day of weather.forecast) {
                    const date = day.date.slice(5).split('-').reverse().join('/');
                    forecast.add_child(api.label(`${date} · ${Math.round(day.minimum)}–${Math.round(day.maximum)} °C · Pluie ${Math.round(day.rainProbability)} %`));
                }
            }
            else if (weather) {
                forecast.add_child(api.label('Prévisions indisponibles'));
            }
        }
    };
    api.watchWeather(update);
    return view;
}
