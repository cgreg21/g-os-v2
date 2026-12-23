/** When the wallpaper changes, and to which picture. Plain data, so it can be tested with Node. */

/** The choices of `wallpaper-interval`, in order. */
export type WallpaperInterval = 0 | 1 | 2 | 3;
const QUARTER = 15;

const two = (value: number): string => String(value).padStart(2, '0');

/**
 * The period a moment belongs to: a quarter of an hour, an hour, a day or a week that starts on Monday, in local time.
 * The wallpaper changes when the period does, even if the computer was off or asleep in between.
 */
export function wallpaperPeriod(now: Date, interval: WallpaperInterval): string {
  const day = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  switch (interval) {
    case 0: return `${day(now)} ${two(now.getHours())}:${two(Math.floor(now.getMinutes() / QUARTER) * QUARTER)}`;
    case 1: return `${day(now)} ${two(now.getHours())}h`;
    case 2: return day(now);
    case 3: return `week ${day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7))}`;
  }
}

/** The picture that follows the current one: the next by name, or any other one. Null without any other picture. */
export function nextPicture(pictures: readonly string[], current: string, shuffled: boolean, random: () => number = Math.random): string | null {
  const others = pictures.filter((picture) => picture !== current);
  if (others.length === 0) return null;
  if (shuffled) return others[Math.floor(random() * others.length)]!;
  const sorted = [...pictures].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return sorted[(sorted.indexOf(current) + 1) % sorted.length]!;
}
