/* Two-body orbits in a frame where three.js +Y is Earth's spin axis (north) and +X points at the
   vernal equinox. Distances in Earth radii. ECI (x, y, z) maps to three (x, z, -y), so longitude 90° E
   sits on -Z, the same way three's SphereGeometry lays out an equirectangular map. */
import * as THREE from "three";

export const MU = 398600.4418;      // km³/s²
export const RE = 6371;             // km
export const W_EARTH = 7.2921159e-5; // rad/s, one turn per sidereal day
export const SIDEREAL_DAY = (2 * Math.PI) / W_EARTH;
export const DEG = Math.PI / 180;

export const periodOf = (aKm) => 2 * Math.PI * Math.sqrt((aKm * aKm * aKm) / MU);

/* elements: a (km), e, i, raan, argp, m0 (radians) */
export function orbit({ hp, ha, h, e = 0, i = 0, raan = 0, argp = 0, m0 = 0 }) {
  let a;
  if (h != null) a = RE + h;
  else { const rp = RE + hp, ra = RE + (ha ?? hp); a = (rp + ra) / 2; e = (ra - rp) / (ra + rp); }
  const n = Math.sqrt(MU / (a * a * a));
  const ci = Math.cos(i), si = Math.sin(i), cO = Math.cos(raan), sO = Math.sin(raan), cw = Math.cos(argp), sw = Math.sin(argp);
  // perifocal → ECI rotation, precomputed
  const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
  const Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  const o = { a, e, i, raan, argp, m0, n, T: (2 * Math.PI) / n, P, Q };
  /* position at time t (s) into `out` (three Vector3, Earth radii, inertial frame) */
  o.at = (t, out = new THREE.Vector3()) => {
    const M = m0 + n * t;
    let E = e < 0.8 ? M : Math.PI;
    for (let k = 0; k < 12; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-10) break; }
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const X = P[0] * x + Q[0] * y, Y = P[1] * x + Q[1] * y, Z = P[2] * x + Q[2] * y;
    return out.set(X / RE, Z / RE, -Y / RE);
  };
  o.speed = (rKm) => Math.sqrt(MU * (2 / rKm - 1 / a)); // vis-viva, km/s
  /* a closed loop of points for drawing */
  o.loop = (n = 256) => { const pts = []; for (let k = 0; k <= n; k++) pts.push(o.at((k / n) * o.T)); return pts; };
  return o;
}

/* inertial position → latitude and longitude under it, given Earth's turn angle */
export function subPoint(p, earthAngle) {
  const lon = Math.atan2(-p.z, p.x) - earthAngle;
  const r = p.length();
  return { lat: Math.asin(p.y / r), lon: Math.atan2(Math.sin(lon), Math.cos(lon)), r };
}
export function fromLatLon(lat, lon, r = 1, out = new THREE.Vector3()) {
  return out.set(r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), -r * Math.cos(lat) * Math.sin(lon));
}
/* a unit vector toward the Sun for a declination (season) and right ascension */
export function sunDir(dec = 0, ra = 0) { return fromLatLon(dec, ra, 1); }

/* time label for a number of seconds */
export function clock(t) {
  const d = Math.floor(t / 86400), s = t - d * 86400;
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60);
  return `Day ${d + 1}, ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
