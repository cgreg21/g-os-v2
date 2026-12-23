/** Where the sun is. Plain data, so it can be tested with Node. */

const RADIANS = Math.PI / 180;
const DAY = 86_400_000;
/** Noon on the first of January 2000, in universal time. */
const EPOCH = Date.UTC(2000, 0, 1, 12);
/** At sunrise and sunset: the air bends the light, and the sun is a disc. */
const HORIZON = -0.833;

/** The height of the sun above the horizon, in degrees, to about a hundredth. */
export function sunHeight(date: Date, latitude: number, longitude: number): number {
  const days = (date.getTime() - EPOCH) / DAY;
  const anomaly = (357.529 + 0.98560028 * days) * RADIANS;
  const ecliptic = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RADIANS;
  const tilt = 23.439 * RADIANS;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(ecliptic));
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic));
  const turn = ((18.697374558 + 24.06570982441908 * days) * 15 + longitude) * RADIANS - ascension;
  const north = latitude * RADIANS;
  return Math.asin(Math.sin(north) * Math.sin(declination) + Math.cos(north) * Math.cos(declination) * Math.cos(turn)) / RADIANS;
}

export const isNight = (date: Date, latitude: number, longitude: number): boolean => sunHeight(date, latitude, longitude) < HORIZON;
