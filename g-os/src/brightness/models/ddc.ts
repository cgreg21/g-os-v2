/** What ddcutil and the kernel say about external screens. Plain texts, so it can be tested with Node. */

/** The name GNOME gives to a connector of the kernel: `card1-HDMI-A-1` is `HDMI-1`. */
export const connectorOf = (folder: string): string => folder.replace(/^card\d+-/, '').replace(/^HDMI-A-/, 'HDMI-');

/** The brightness in the answer of `ddcutil getvcp 10 --terse`: `VCP 10 C 50 100`. Null when the screen has none. */
export function brightnessIn(answer: string): { readonly value: number; readonly maximum: number } | null {
  const [value, maximum] = /^VCP 10 C (\d+) (\d+)\s*$/m.exec(answer)?.slice(1).map(Number) ?? [];
  return value !== undefined && maximum ? { value: Math.min(value, maximum), maximum } : null;
}
