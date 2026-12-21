/**
 * Décision d'activation du flou des fenêtres. Module pur : aucune dépendance GNOME, testable
 * avec node --test.
 *
 * Un thème signale qu'il veut des fenêtres translucides en donnant à la sonde
 * (`.g-os-window-blur-probe`) un fond semi-transparent, c'est-à-dire un alpha strictement
 * compris entre 0 et 1. Une sonde sans règle, ou une règle transparente ou opaque, ne compte pas :
 * sinon tout thème sans règle activerait le flou.
 */

/** Alpha du fond de la sonde, de 0 à 1, ou null si le thème ne déclare rien. */
export function themeDeclaresTranslucency(alpha: number | null): boolean {
    return alpha !== null && alpha > 0 && alpha < 1;
}

/** Vrai si le flou doit être actif : réglage explicite, ou thème translucide et suivi activé. */
export function windowBlurWanted(explicit: boolean, followTheme: boolean, themeAlpha: number | null): boolean {
    return explicit || (followTheme && themeDeclaresTranslucency(themeAlpha));
}
