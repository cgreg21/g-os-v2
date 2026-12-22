import {InjectionToken} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The model of the preferences window, for the components that no page gives it to. */
export const PREFS_MODEL = new InjectionToken<PrefsModel>('PrefsModel');
