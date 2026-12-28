// The line of the road: position, heading and gradient at any distance along it. No 3D code here, so the page can draw
// the profile and the map before the world itself is loaded.
import { gunzip } from './decode.js';
import { LINES, RIDES, PLACES, placeOf } from './route-info.js';

// east, south and height in centimetres, each as the change from the point before
const unpack = q => { const n = q.length / 3, p = new Array(n); let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { x += q[i]; z += q[n + i]; y += q[2 * n + i]; p[i] = [x / 100, y / 100, z / 100]; } return p; };
export const BEND = .8, ROUND = Math.sqrt(1 + 2 * BEND); // the arc into a roundabout and where it starts, as parts of its radius
const lines = new Map(); // each road is fetched once
const line = (base, id, place) => { if (!lines.has(id)) lines.set(id, fetch(base + place.land + LINES[id].file).then(async r => { if (!r.ok) throw new Error('road ' + r.status); const b = await gunzip(new Uint8Array(await r.arrayBuffer())); return unpack(new Int32Array(b.buffer, b.byteOffset, b.byteLength >> 2)); }).catch(e => { lines.delete(id); throw e; })); return lines.get(id); };

export class Route {
  // the points of one road, for drawing it on a map
  static line(base, id, place = PLACES.mallorca) { return line(base, id, place); }
  static async load(base, id) { const ride = RIDES.find(r => r.id === id) || RIDES[0]; return new Route(ride, await Promise.all(ride.parts.map(p => line(base, p[0], placeOf(ride))))); }
  constructor(ride, parts) {
    this.place = placeOf(ride); this.hand = this.place.left ? -1 : 1; this.id = ride.id; this.ride = ride; this.ends = ride.ends; const p = this.p = [], join = []; this.parts = [];
    // a part is [road, direction] or, for a stretch of a road, [road, direction, from, to] in the road's own metres
    ride.parts.forEach(([id, d, from, to], k) => { const off = LINES[id].off || 0, k0 = from === undefined ? 0 : Math.round((from - off) / 2), k1 = to === undefined ? parts[k].length - 1 : Math.round((to - off) / 2), cut = k0 > 0 || k1 < parts[k].length - 1, w = parts[k].slice(k0, k1 + 1), q = d < 0 ? w.reverse() : w; if (k) { join.push(p.length - 1); p.push(...q.slice(1)); } else p.push(...q); this.parts.push({ id, d, i0: p.length - q.length, i1: p.length - 1, k0, k1, cut }); });
    // where two roads meet at a corner, ride round it
    const K = 9; for (const j of join) { const a = p[j - K], b = p[j], c = p[j + K], y0 = a[1], y1 = c[1]; for (let i = 1 - K; i < K; i++) { const t = (i + K) / (2 * K), u = 1 - t, m = v => u * u * a[v] + 2 * u * t * b[v] + t * t * c[v]; p[j + i] = [m(0), y0 * u + y1 * t, m(2)]; } }
    const n = this.n = p.length; let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]);
    this.step = len / (n - 1); this.length = len;
    this.rounds = this.parts.flatMap(q => (LINES[q.id].rounds || []).map(([s, r, look]) => ({ s: this.own(q, s), r, look }))).filter(o => o.s !== null);
    // everything along the roads, in metres along this ride
    const put = (key, make) => this.parts.flatMap(q => (LINES[q.id][key] || []).map(o => { let out = false; const v = make(o, s => { const m = this.own(q, s); if (m === null) out = true; return m; }, q.d); return out ? null : v; })).filter(Boolean); // what lies off the stretch we ride is left out
    this.climbs = put('climbs', (c, at) => ({ ...c, a: at(c.a), b: at(c.b) }));
    this.climbs.forEach((c, i) => { if (this.climbs.some((o, k) => k < i && o.name === c.name && Math.abs(o.b - c.b) < 60)) c.quiet = 1; }); // one name board at a top two climbs share
    this.places = put('places', (o, at) => ({ ...o, s: at(o.s) })).sort((a, b) => a.s - b.s).filter((o, i, all) => !i || o.name !== all[i - 1].name || o.s - all[i - 1].s > 300);
    this.towns = put('towns', (o, at, d) => ({ ...o, s: at(o.s), side: o.side * d }));
    this.stones = this.parts.flatMap(q => (LINES[q.id].stones || []).flatMap(o => { const out = []; for (let k = o.first; k <= o.last; k++) out.push({ s: this.own(q, o.from + k * 1000), road: o.road, cap: o.cap, n: k }); return out; })).filter(o => o.s > 0 && o.s < len);
    this.tunnels = put('tunnels', (o, at) => { const a = at(o.a), b = at(o.b); return { a: Math.min(a, b), b: Math.max(a, b) }; });
    this.gaps = put('gaps', (s, at) => ({ s: at(s) })).map(o => o.s);
    this.rocks = put('rocks', (s, at) => ({ s: at(s) })).map(o => o.s);
    this.signs = put('signs', (o, at, d) => ({ ...o, at: o.s, s: at(o.s), dir: o.dir * d }));
    this.closed = this.parts.filter(q => LINES[q.id].closed).map(q => { const c = LINES[q.id].closed; return { gates: c.gates.map(s => this.own(q, s)), d: q.d }; })[0] || null; // d: the way cars would drive in
    const spans = key => this.parts.flatMap(q => (LINES[q.id][key] || []).map(([a, b]) => this.span(q, a, b))).filter(Boolean), paint = spans('centre'), lanes = spans('lanes'), unlined = spans('unlined'), plain = this.parts.flatMap(q => { const p = LINES[q.id].plain; return !p ? [] : p === true ? [[q.i0 * this.step, q.i1 * this.step]] : p.map(([a, b]) => this.span(q, a, b)); }).filter(Boolean); this.flat = s => plain.some(q => s >= q[0] && s <= q[1]); /* farmland, however high */ this.unlined = s => unlined.some(q => s >= q[0] && s <= q[1]); this.narrow = s => lanes.some(q => s >= q[0] && s <= q[1]); this.painted = s => paint.some(q => s >= q[0] && s <= q[1]);
    const back = spans('again').concat((ride.again || []).map(([id, a, b]) => this.span([...this.parts].reverse().find(q => q.id === id), a, b))); this.again = s => back.some(q => s >= q[0] && s <= q[1]); // already drawn: this stretch was ridden before
    if (back.length) for (const k of ['towns', 'stones', 'tunnels', 'signs']) this[k] = this[k].filter(o => !this.again(o.s ?? o.a));
    for (const o of this.rounds) o.again = this.again(o.s); // ridden round again, but already drawn
    // Frenet-like frame per point: forward and right in plan
    this.f = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(n - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    this.g = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 3)], b = this.p[Math.min(n - 1, i + 3)]; return (b[1] - a[1]) / ((Math.min(n - 1, i + 3) - Math.max(0, i - 3)) * this.step); });
    for (const c of this.climbs) c.gain = this.at(c.b, {}).y - this.at(c.a, {}).y;
  }
  // position, heading and gradient at distance s along the ride
  at(s, out = {}) {
    const u = Math.min(this.n - 1.001, Math.max(0, s / this.step)), i = Math.floor(u), t = u - i, p = this.p, m = (k, c) => p[Math.min(this.n - 1, Math.max(0, k))][c];
    const cr = c => { const a = m(i - 1, c), b = m(i, c), d = m(i + 1, c), e = m(i + 2, c); return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); };
    out.x = cr(0); out.y = cr(1); out.z = cr(2); const a = this.f[i], b = this.f[Math.min(this.n - 1, i + 1)]; let fx = a[0] * (1 - t) + b[0] * t, fz = a[1] * (1 - t) + b[1] * t; const l = Math.hypot(fx, fz) || 1; out.fx = fx / l; out.fz = fz / l;
    out.grade = this.g[i] * (1 - t) + this.g[Math.min(this.n - 1, i + 1)] * t; return out;
  }

  // Roundabouts are ridden round, not through: out of the straight on a gentle arc, round the island on the lane, and back.
  round(s, more = 0) { return this.rounds.find(o => Math.abs(s - o.s) < o.r * ROUND + more) || null; }
  swing(s, dir) { // how far out the lane is at s, and how fast that changes
    const o = this.round(s); if (!o) return [0, 0]; const u = (s - o.s) * dir, a = Math.abs(u), q = o.r * BEND, U = o.r * ROUND, sg = Math.sign(u);
    if (a < U * o.r / (o.r + q)) { const y = Math.sqrt(o.r * o.r - a * a); return [y, -u / y]; } const d = U - a, y = Math.sqrt(q * q - d * d); return [q - y, -sg * d / y];
  }
  // the lane a rider going in direction dir follows, before moving to its right (or left, where people drive on the left).
  // The heading is given along the ride, as at() does; k is how much longer the lane is than the ride here
  lane(s, dir, out = {}) {
    this.at(s, out); out.k = 1; const [y, g] = this.swing(s, dir); if (!y) return out; const h = this.hand, x = out.fx, z = out.fz, k = out.k = Math.hypot(1, g); out.x -= z * y * dir * h; out.z += x * y * dir * h;
    out.fx = (x - z * g * h) / k; out.fz = (z + x * g * h) / k; return out;
  }

  // latitude and longitude of a point in the world (inverse UTM, good to a few centimetres)
  lonlat(x, z) { return Route.lonlat(x, z, this.place); }
  static lonlat(x, z, { utm: [E0, N0], zone } = PLACES.mallorca) {
    const a = 6378137, f = 1 / 298.257223563, k0 = .9996, e2 = f * (2 - f), ep = e2 / (1 - e2), M = (N0 - z) / k0, mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu) + 1097 * e1 ** 4 / 512 * Math.sin(8 * mu);
    const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), C = ep * c * c, T = t * t, N = a / Math.sqrt(1 - e2 * s * s), R = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, D = (x + E0 - 500000) / (N * k0);
    const lat = p - N * t / R * (D * D / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * ep) * D ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T * T - 252 * ep - 3 * C * C) * D ** 6 / 720), lon = (D - (1 + 2 * T + C) * D ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C * C + 8 * ep + 24 * T * T) * D ** 5 / 120) / c;
    return [lat * 180 / Math.PI, zone * 6 - 183 + lon * 180 / Math.PI];
  }
  // metres climbed between two points, ignoring ripples under a metre
  gain(a, b) { const d = Math.sign(b - a) || 1; let up = 0, ref = this.at(a, {}).y; const o = {}; for (let s = a; d > 0 ? s <= b : s >= b; s += 10 * d) { const y = this.at(s, o).y; if (y > ref + 1) { up += y - ref; ref = y; } else if (y < ref - 1) ref = y; } return up; }
  // where a point of one of the roads is on this ride, or null if the ride does not use that road. A road's own metres
  // start at `off` where its file starts part of the way along
  // and points are two of its own metres apart
  on(id, s) { for (const q of this.parts) if (q.id === id) { const m = this.own(q, s); if (m !== null) return m; } return null; }
  own(q, s) { // the same for one part of the ride; a point just past the end of a stretch counts as its end
    let k = (s - (LINES[q.id].off || 0)) / 2; if (q.cut) { if (k < q.k0 - 20 || k > q.k1 + 20) return null; k = Math.max(q.k0, Math.min(q.k1, k)); }
    return (q.d > 0 ? q.i0 + k - q.k0 : q.i1 - k + q.k0) * this.step;
  }
  span(q, a, b) { const off = LINES[q.id].off || 0; if (q.cut) { a = Math.max(a, q.k0 * 2 + off); b = Math.min(b, q.k1 * 2 + off); if (a >= b) return null; } return [this.own(q, a), this.own(q, b)].sort((x, y) => x - y); } // as much of a stretch as is ridden
  climbsFor(dir) { return this.climbs.filter(c => Math.sign(c.b - c.a) === dir).sort((p, q) => (p.a - q.a) * dir); }
  climbAt(s, dir) { return this.climbsFor(dir).find(c => (s - c.a) * dir >= 0 && (c.b - s) * dir > 0) || null; } // the climb the rider is on, or null
  nextClimb(s, dir) { return this.climbsFor(dir).find(c => (c.a - s) * dir > 0) || null; }
  tunnelAt(s, more = 0) { return this.tunnels.find(t => s > t.a - more && s < t.b + more) || null; }
}

export { RIDES, PLACES };
