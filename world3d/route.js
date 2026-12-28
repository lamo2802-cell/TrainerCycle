// The line of the road: position, heading and gradient at any distance along it. No 3D code here, so the page can draw
// the profile and the map before the world itself is loaded.
import { gunzip } from './decode.js';
import { CLIMBS, ROUTE } from './route-info.js';

const E0 = 494006, N0 = 4409196; // the world's origin, in metres on the UTM 31N grid

export class Route {
  static async load(base) { const r = await fetch(base + 'land/road.bin'); if (!r.ok) throw new Error('road ' + r.status); const b = await gunzip(new Uint8Array(await r.arrayBuffer())); return new Route(new Int32Array(b.buffer, b.byteOffset, b.byteLength >> 2)); }
  constructor(q) { // east, south and height in centimetres, each as the change from the point before
    const n = this.n = q.length / 3; this.p = new Array(n); let x = 0, y = 0, z = 0, len = 0; for (let i = 0; i < n; i++) { x += q[i]; z += q[n + i]; y += q[2 * n + i]; this.p[i] = [x / 100, y / 100, z / 100]; if (i) len += Math.hypot(q[i], q[n + i]) / 100; }
    this.step = len / (n - 1); this.length = len;
    // Frenet-like frame per point: forward and right in plan
    this.f = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(n - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    this.g = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 3)], b = this.p[Math.min(n - 1, i + 3)]; return (b[1] - a[1]) / ((Math.min(n - 1, i + 3) - Math.max(0, i - 3)) * this.step); });
  }
  // position, heading and gradient at distance s along the line from Port de Pollença
  at(s, out = {}) {
    const u = Math.min(this.n - 1.001, Math.max(0, s / this.step)), i = Math.floor(u), t = u - i, p = this.p, m = (k, c) => p[Math.min(this.n - 1, Math.max(0, k))][c];
    const cr = c => { const a = m(i - 1, c), b = m(i, c), d = m(i + 1, c), e = m(i + 2, c); return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); };
    out.x = cr(0); out.y = cr(1); out.z = cr(2); const a = this.f[i], b = this.f[Math.min(this.n - 1, i + 1)]; let fx = a[0] * (1 - t) + b[0] * t, fz = a[1] * (1 - t) + b[1] * t; const l = Math.hypot(fx, fz) || 1; out.fx = fx / l; out.fz = fz / l;
    out.grade = this.g[i] * (1 - t) + this.g[Math.min(this.n - 1, i + 1)] * t; return out;
  }

  // latitude and longitude of a point in the world (inverse UTM, good to a few centimetres)
  static lonlat(x, z) {
    const a = 6378137, f = 1 / 298.257223563, k0 = .9996, e2 = f * (2 - f), ep = e2 / (1 - e2), M = (N0 - z) / k0, mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu) + 1097 * e1 ** 4 / 512 * Math.sin(8 * mu);
    const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), C = ep * c * c, T = t * t, N = a / Math.sqrt(1 - e2 * s * s), R = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, D = (x + E0 - 500000) / (N * k0);
    const lat = p - N * t / R * (D * D / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * ep) * D ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T * T - 252 * ep - 3 * C * C) * D ** 6 / 720), lon = (D - (1 + 2 * T + C) * D ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C * C + 8 * ep + 24 * T * T) * D ** 5 / 120) / c;
    return [lat * 180 / Math.PI, 3 + lon * 180 / Math.PI];
  }
  // metres climbed between two points, ignoring ripples under a metre
  gain(a, b) { const d = Math.sign(b - a) || 1; let up = 0, ref = this.at(a, {}).y; const o = {}; for (let s = a; d > 0 ? s <= b : s >= b; s += 10 * d) { const y = this.at(s, o).y; if (y > ref + 1) { up += y - ref; ref = y; } else if (y < ref - 1) ref = y; } return up; }
}

export const climbsFor = dir => CLIMBS.filter(c => Math.sign(c.b - c.a) === dir).sort((p, q) => (p.a - q.a) * dir);
// the climb the rider is on, or null
export const climbAt = (s, dir) => climbsFor(dir).find(c => (s - c.a) * dir >= 0 && (c.b - s) * dir > 0) || null;
export const nextClimb = (s, dir) => climbsFor(dir).find(c => (c.a - s) * dir > 0) || null;
export { ROUTE, CLIMBS };
