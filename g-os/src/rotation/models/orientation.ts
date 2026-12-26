/** The side of the panel that is up, as iio-sensor-proxy names it, by quarter turn: the numbers of Mutter's transforms. */
const SIDES = ['normal', 'left-up', 'bottom-up', 'right-up'];
/** The same sides, as the kernel names how a panel is mounted in the computer (`panel_orientation=`). */
const MOUNTINGS = ['normal', 'left_side_up', 'upside_down', 'right_side_up'];

/**
 * The transform that keeps the picture upright, or null when the sensor does not know: lying flat, for instance.
 * `upright` is the side of the panel that is up when the computer is used the usual way; `correction` adds quarter turns.
 */
export function transformFor(side: string, upright: number, correction = 0): number | null {
  const turned = SIDES.indexOf(side);
  return turned < 0 ? null : (turned - upright + correction + 4) % 4;
}

/**
 * The side of a panel that is up in the usual position. The kernel command line may tell it. Otherwise, a panel whose own
 * picture is upright (`native`, as "1200x1920") while Mutter shows it lying has been turned: its right side is up on
 * nearly all these computers.
 */
export function uprightSide(connector: string, commandLine: string, native: string, shown: { width: number; height: number }): number {
  const options = commandLine.split(/\s+/).find((option) => option.startsWith(`video=${connector}:`));
  const mounting = MOUNTINGS.indexOf(/panel_orientation=(\w+)/.exec(options ?? '')?.[1] ?? '');
  if (mounting >= 0) return mounting;
  const [width, height] = native.split('x').map(Number.parseFloat);
  return width < height && shown.width > shown.height ? SIDES.indexOf('right-up') : 0;
}
