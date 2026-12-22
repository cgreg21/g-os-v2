import Gdk from 'gi://Gdk?version=4.0';
import {formatCustomColor, parseCustomColor} from '../../common/services/custom-color.ts';

/** A stored colour (#rrggbb or #rrggbbaa) for a colour button; `initial` replaces an empty or invalid one. */
export function gdkColor(value: string, initial: string): Gdk.RGBA {
    const rgba = new Gdk.RGBA();
    const custom = parseCustomColor(value);
    rgba.parse(custom ? formatCustomColor(custom) : initial);
    return rgba;
}

/** The stored form of a chosen colour: #rrggbbaa. */
export function colorText(color: Gdk.RGBA): string {
    return formatCustomColor({red: color.red * 255, green: color.green * 255, blue: color.blue * 255, alpha: color.alpha * 255});
}

/** Whether two stored colours are the same: #ffffff is #ffffffff, and an invalid colour is an empty one. */
export function sameColor(first: string, second: string): boolean {
    const [left, right] = [parseCustomColor(first), parseCustomColor(second)];
    return left && right ? formatCustomColor(left) === formatCustomColor(right) : left === right;
}
