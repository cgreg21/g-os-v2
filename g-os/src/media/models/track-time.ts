/** A live stream has no length, or one of thousands of years. */
const LONGEST = 100 * 3600;

/** The length of a track in seconds, from the microseconds of a player; 0 when it is not known. */
export function trackLength(microseconds: unknown): number {
  const seconds = Number(microseconds) / 1e6;
  return seconds > 0 && seconds <= LONGEST ? seconds : 0;
}

/** « 3:05 » or « 1:02:09 ». */
export function trackTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const two = (value: number) => String(value).padStart(2, '0');
  const [hours, minutes] = [Math.floor(total / 3600), Math.floor(total / 60) % 60];
  return hours > 0 ? `${hours}:${two(minutes)}:${two(total % 60)}` : `${minutes}:${two(total % 60)}`;
}
