import { site, eastX, eastZ, northX, northZ } from '../../village/domain/site.js';

// Model time is Beijing civil time. Keep the date continuous over midnight,
// independent of the visitor's timezone and of the wind/animation clocks.
export const demonstrationDay = 263;
const dayZero = (Date.UTC(2026, 0, 1) - Date.UTC(2000, 0, 1, 12)) / 86400000;
const rad = Math.PI / 180;
const sinLat = Math.sin(site.latitude * rad), cosLat = Math.cos(site.latitude * rad);
const { cos, sin } = Math;

// Short series for a visual moon, including the principal ecliptic terms
// and topocentric parallax. No live ephemeris, refraction or terrain survey.
export function celestialFrame(day, hour, sun, out) {
  if (out.day === day && out.hour === hour) return;
  out.day = day;
  out.hour = hour;
  const d = dayZero + day - 1 + (hour - 8) / 24;
  const theta = ((280.46061837 + 360.98564736629 * d + site.longitude) % 360) * rad;
  const c = out.cosTime = cos(theta), s = out.sinTime = sin(theta);
  const l = (218.31645 + 13.17639648 * d) * rad;
  const elong = (297.85019 + 12.19074912 * d) * rad;
  const solar = (357.52911 + .98560028 * d) * rad;
  const m = (134.96340 + 13.06499295 * d) * rad;
  const f = (93.27210 + 13.22935024 * d) * rad;
  const a = 2 * elong;
  const lon = l + rad * (
    6.289 * sin(m) + 1.274 * sin(a - m) + .658 * sin(a) + .214 * sin(2*m)
    - .186 * sin(solar) - .114 * sin(2*f) + .059 * sin(a - 2*m) + .057 * sin(a - solar - m)
    + .053 * sin(a + m) + .046 * sin(a - solar) - .041 * sin(solar - m) - .035 * sin(elong)
  );
  const lat = rad * (
    5.128 * sin(f) + .280 * sin(m + f) + .277 * sin(m - f) + .173 * sin(a - f)
    + .055 * sin(a + f - m) + .046 * sin(a - f - m) + .033 * sin(a + f) + .017 * sin(2*m + f)
  );
  const distance = 385001 - 20905 * cos(m) - 3699 * cos(a - m) - 2956 * cos(a) - 570 * cos(2*m);
  const tilt = (23.4393 - .000000356 * d) * rad;
  const x = cos(lat) * cos(lon);
  const y = cos(lat) * sin(lon) * cos(tilt) - sin(lat) * sin(tilt);
  const z = cos(lat) * sin(lon) * sin(tilt) + sin(lat) * cos(tilt);
  const along = x * c + y * s;
  const east = y * c - x * s;
  const north = z * cosLat - along * sinLat;
  const up = along * cosLat + z * sinLat - 6371 / distance;
  const len = Math.hypot(east, north, up);
  out.x = (east * eastX + north * northX) / len;
  out.y = up / len;
  out.z = (east * eastZ + north * northZ) / len;
  out.radius = 1737.4 / (distance * len);
  out.alt = Math.asin(out.y) / rad;
  out.azimuth = (Math.atan2(east, north) / rad + 360) % 360;
  out.fraction = Math.min(1, Math.max(0, .5 - .5 * (out.x * sun.x + out.y * sun.y + out.z * sun.z)));
}

// World ray -> equatorial unit vector. Its third row is the north celestial
// pole, independent of hour. This is the inverse of the moon's rotation.
export function orientStars(matrix, { cosTime: c, sinTime: s }) {
  matrix.set(
    -s * eastX - c * sinLat * northX, c * cosLat, -s * eastZ - c * sinLat * northZ,
     c * eastX - s * sinLat * northX, s * cosLat,  c * eastZ - s * sinLat * northZ,
     cosLat * northX, sinLat, cosLat * northZ,
  );
}
