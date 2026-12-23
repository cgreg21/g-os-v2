import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import type {DrawFunction} from 'gnome-extension-framework/runtime';
import type {TerminalTheme} from '../../common/models/terminal-themes.ts';
import {parseColor} from './color-chooser.ts';

const DOT_RADIUS = 5;
const DOT_STEP = 15;

/** Draws a sample of a terminal theme: a text on its background, then its red, green, yellow, blue, magenta and cyan. */
export const drawTerminalTheme = (theme: TerminalTheme): DrawFunction<any> => (context, width, height) => {
    const dark = Adw.StyleManager.get_default().dark;
    const paint = (color: string) => Gdk.cairo_set_source_rgba(context, parseColor(color));
    paint(theme.background || (dark ? '#222226' : '#fafafb'));
    context.paint();
    paint(theme.foreground || (dark ? '#ffffff' : '#323237'));
    context.selectFontFace('monospace', 0, 0);
    context.setFontSize(13);
    context.moveTo(10, height / 2 + 4.5);
    context.showText('Aa');
    theme.palette.slice(1, 7).forEach((color, index) => {
        paint(color);
        context.arc(width - 12 - (5 - index) * DOT_STEP, height / 2, DOT_RADIUS, 0, 2 * Math.PI);
        context.fill();
    });
};
