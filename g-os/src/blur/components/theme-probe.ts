import {Component} from 'gnome-extension-framework/runtime';

/** A hidden button in the banner, from which the notification blur reads the theme's button style. */
@Component({selector: 'g-os-theme-probe', templateUrl: './theme-probe.gtpl'})
export class ThemeProbe {}
