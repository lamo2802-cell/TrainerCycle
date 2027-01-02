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
  static async load(base, id) { const ride = id?.parts ? id : RIDES.find(r => r.id === id) || RIDES[0]; /* its id, or a ride of its own */ return new Route(ride, await Promise.all(ride.parts.map(p => line(base, p[0], placeOf(ride))))); }
  // paved: the roads already in the world, when this route is laid on from a junction (see turns.js and Paved below)
  constructor(ride, parts, paved = null) {
    this.src = parts; this.place = placeOf(ride); this.hand = this.place.left ? -1 : 1; this.id = ride.id; this.ride = ride; this.circuit = !!ride.circuit; /* laps without end: the last point is the first, and any distance along it is a place on it */ this.ends = ride.ends; const p = this.p = [], join = []; this.parts = [];
    // a part is [road, direction] or, for a stretch of a road, [road, direction, from, to] in the road's own metres
    ride.parts.forEach(([id, d, from, to], k) => { const off = LINES[id].off || 0, k0 = from === undefined ? 0 : Math.round((from - off) / 2), k1 = to === undefined ? parts[k].length - 1 : Math.round((to - off) / 2), cut = k0 > 0 || k1 < parts[k].length - 1, w = parts[k].slice(k0, k1 + 1), q = d < 0 ? w.reverse() : w; if (k) { join.push(p.length - 1); p.push(...q.slice(1)); } else p.push(...q); this.parts.push({ id, d, i0: p.length - q.length, i1: p.length - 1, k0, k1, cut }); });
    // where two roads meet at a corner, ride round it
    const bent = [], ring = q => (LINES[q.id].rounds || []).map(o => [this.own2(q, o[0]), ...o]).filter(o => o[0] !== null); for (const j of join) {
      if (this.parts.some(q => ring(q).some(o => o[4] !== undefined && Math.hypot(p[j][0] - o[4], p[j][2] - o[5]) < o[2] * ROUND))) continue; // at a roundabout the lane goes round the island anyway
      // a turn is as tight as it is on the road, with room for a radius of about six metres; gentle joins are drawn out further
      let K = Math.min(9, j, p.length - 1 - j), sharp = false; if (K < 2) continue; { const a = p[j - K], b = p[j], c = p[j + K], t = Math.abs(Math.atan2((b[0] - a[0]) * (c[2] - b[2]) - (b[2] - a[2]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[2] - a[2]) * (c[2] - b[2]))) / 2; if ((sharp = t > .3)) K = Math.min(K, Math.max(5, Math.ceil(3 * Math.sin(t) / Math.max(.05, Math.cos(t) ** 2)) + 1)); }
      const a = p[j - K], b = p[j], c = p[j + K], y0 = a[1], y1 = c[1], was = p.slice(j - K - 2, j + K + 3), high = (x, z) => { let y = 0, w = 0; for (const q of was) { const k = 1 / ((q[0] - x) ** 2 + (q[2] - z) ** 2 + .5) ** 2; y += q[1] * k; w += k; } return y / w; }; /* round a corner the ground is as high as the two roads beside it */ for (let i = 1 - K; i < K; i++) { const t = (i + K) / (2 * K), u = 1 - t, m = v => u * u * a[v] + 2 * u * t * b[v] + t * t * c[v]; const x = m(0), z = m(2); p[j + i] = [x, sharp ? high(x, z) : y0 * u + y1 * t, z]; } if (K < 9 || Math.hypot(a[0] - c[0], a[2] - c[2]) < 30) bent.push([j - K, j + K]); }
    const n = this.n = p.length; let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]);
    this.step = len / (n - 1); this.length = len; this.close = new Map(); for (const [a, b] of bent) for (let i = a; i < b; i++) this.close.set(i, Math.max(.12, Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][2] - p[i][2]) / this.step)); // in a tight corner the points lie closer together
    // Roundabouts: c is the middle, a and b where the lane leaves the line of the road and comes back to it, A and B the
    // headings there. Where two roads meet at one, both know it, so it is only taken once
    this.rounds = []; for (const q of this.parts) for (const [i, , r, look, x, z] of ring(q)) {
      const o = { s: i * this.step, r, look }, U = r * ROUND; if (x === undefined) Object.assign(o, { a: o.s - U, b: o.s + U });
      else { const far = k => Math.hypot(p[k][0] - x, p[k][2] - z); let a = Math.max(0, Math.min(n - 1, Math.round(i))), b; for (let e = 0; e < 16 && far(a) > U; e++) a = Math.max(0, Math.min(n - 1, a + (far(Math.max(0, a - 1)) < far(a) ? -1 : 1))); b = a; while (a > 0 && far(a) < U) a--; while (b < n - 1 && far(b) < U) b++; if (far(a) < U - 2.5 || far(b) < U - 2.5 || this.rounds.some(e => e.c && Math.hypot(e.c.x - x, e.c.z - z) < 8 && b * this.step > e.a && a * this.step < e.b)) continue; let m = a; for (let k = a; k <= b; k++) if (far(k) < far(m)) m = k; const A = [x - p[a][0], z - p[a][2]], B = [p[b][0] - x, p[b][2] - z], la = Math.hypot(...A), lb = Math.hypot(...B); Object.assign(o, { s: m * this.step, a: a * this.step, b: b * this.step, c: { x, y: p[m][1], z }, A: [A[0] / la, A[1] / la], B: [B[0] / lb, B[1] / lb] }); }
      this.rounds.push(o);
    }
    this.minis = []; for (const [x, z, r] of this.place.minis || []) for (let i = 1; i < n - 1; i++) { const d = k => Math.hypot(p[k][0] - x, p[k][2] - z); if (d(i) < 6 && d(i) <= d(i - 1) && d(i) < d(i + 1)) { const h = Math.hypot(p[i + 1][0] - p[i - 1][0], p[i + 1][2] - p[i - 1][2]); this.minis.push([i * this.step, ((x - p[i][0]) * (p[i + 1][2] - p[i - 1][2]) - (z - p[i][2]) * (p[i + 1][0] - p[i - 1][0])) / h, r]); } } // how far to the left (at -1 hand) of the line each stands
    // everything along the roads, in metres along this ride
    const put = (key, make) => this.parts.flatMap(q => (LINES[q.id][key] || []).map(o => { let out = false; const v = make(o, s => { const m = this.own(q, s); if (m === null) out = true; return m; }, q.d); return out ? null : v; })).filter(Boolean); // what lies off the stretch we ride is left out
    this.climbs = put('climbs', (c, at) => ({ ...c, a: at(c.a), b: at(c.b) }));
    this.climbs.forEach((c, i) => { if (this.climbs.some((o, k) => k < i && o.name === c.name && Math.abs(o.b - c.b) < 60)) c.quiet = 1; }); // one name board at a top two climbs share
    this.places = put('places', (o, at) => ({ ...o, s: at(o.s) })).sort((a, b) => a.s - b.s).filter((o, i, all) => !i || o.name !== all[i - 1].name || o.s - all[i - 1].s > 300);
    this.towns = put('towns', (o, at, d) => ({ ...o, s: at(o.s), side: o.side * d }));
    this.stones = this.parts.flatMap(q => (LINES[q.id].stones || []).flatMap(o => { const out = []; for (let k = o.first; k <= o.last; k++) out.push({ s: this.own(q, o.from + k * 1000), road: o.road, cap: o.cap, n: k }); return out; })).filter(o => o.s > 0 && o.s < len);
    this.tunnels = put('tunnels', (o, at) => { const a = at(o.a), b = at(o.b); return { a: Math.min(a, b), b: Math.max(a, b) }; });
    const rail = put('rail', (o, at, d) => { const a = at(o.a), b = at(o.b); return { a: Math.min(a, b), b: Math.max(a, b), side: o.side * d }; }); this.railSide = s => rail.find(o => s >= o.a && s <= o.b)?.side || 0; // which side of us the tram is on
    this.gaps = put('gaps', (s, at) => ({ s: at(s) })).map(o => o.s);
    this.rocks = put('rocks', (s, at) => ({ s: at(s) })).map(o => o.s); this.crossings = put('crossings', (s, at) => ({ s: at(s) })).map(o => o.s); // where the tram crosses
    this.signs = put('signs', (o, at, d) => ({ ...o, at: o.s, s: at(o.s), dir: o.dir * d }));
    this.closed = this.parts.filter(q => LINES[q.id].closed).map(q => { const c = LINES[q.id].closed; return { gates: c.gates.map(s => this.own(q, s)), d: q.d }; })[0] || null; // d: the way cars would drive in
    const spans = key => this.parts.flatMap(q => (LINES[q.id][key] || []).map(([a, b]) => this.span(q, a, b))).filter(Boolean), paint = spans('centre'), lanes = spans('lanes'), unlined = spans('unlined'), wild = spans('wild'), plain = this.parts.flatMap(q => { const p = LINES[q.id].plain; return !p ? [] : p === true ? [[q.i0 * this.step, q.i1 * this.step]] : p.map(([a, b]) => this.span(q, a, b)); }).filter(Boolean); this.flat = s => plain.some(q => s >= q[0] && s <= q[1]); /* farmland, however high */ this.unlined = s => unlined.some(q => s >= q[0] && s <= q[1]); this.wild = s => wild.some(q => s >= q[0] && s <= q[1]); this.narrow = s => lanes.some(q => s >= q[0] && s <= q[1]); this.painted = s => paint.some(q => s >= q[0] && s <= q[1]);
    // again: there is a road here already; laid: so close that even its surface need not be drawn
    const back = spans('again').concat((ride.again || []).map(([id, a, b]) => this.span([...this.parts].reverse().find(q => q.id === id), a, b))); let old = paved && this.meet(paved); this.laid = s => back.some(q => s >= q[0] && s <= q[1]) || !!old && old[Math.max(0, Math.min(n - 1, Math.round(s / this.step)))] > 1; this.again = s => back.some(q => s >= q[0] && s <= q[1]) || !!old && old[Math.max(0, Math.min(n - 1, Math.round(s / this.step)))] > 0; // already drawn: this stretch was ridden before
    const stood = () => {
      if (back.length || old) for (const k of ['towns', 'stones', 'tunnels', 'signs']) this[k] = this[k].filter(o => !this.again(o.s ?? o.a));
      for (const [i, o] of this.rounds.entries()) o.again = o.c ? this.rounds.some((e, k) => k < i && e.c && Math.hypot(e.c.x - o.c.x, e.c.z - o.c.z) < 8) || !!paved?.rings.some(e => Math.hypot(e.x - o.c.x, e.z - o.c.z) < 8) : this.again(o.s); // ridden round again, but already drawn
    }; stood(); this.relay = () => { old = this.meet(paved); stood(); }; // once more, if another road was built before this one
    // Frenet-like frame per point: forward and right in plan
    this.f = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(n - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    this.g = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 3)], b = this.p[Math.min(n - 1, i + 3)]; return (b[1] - a[1]) / ((Math.min(n - 1, i + 3) - Math.max(0, i - 3)) * this.step); });
    // the arms of each roundabout that no ride has used yet
    const arms = [...paved?.arms || []]; for (const o of this.rounds) if (o.c) o.arms = [o.a, o.b].map(s => { const q = this.at(s, {}), had = arms.some(e => Math.hypot(e.x - q.x, e.z - q.z) < 9); arms.push(q); return !had; });
    if (this.circuit) { const a = this.p[1], b = this.p[n - 2], x = a[0] - b[0], z = a[2] - b[2], l = Math.hypot(x, z); this.f[0] = this.f[n - 1] = [x / l, z / l]; for (let i = -3; i < 4; i++) { const k = (i + n - 1) % (n - 1), h = j => this.p[(k + j + n - 1) % (n - 1)][1]; this.g[k] = (h(3) - h(-3)) / (6 * this.step); if (!k) this.g[n - 1] = this.g[0]; } } // no seam at the line
    for (const c of this.climbs) c.gain = this.at(c.b, {}).y - this.at(c.a, {}).y;
  }
  // which points lie on a road that is already there. Just beyond, the new road starts a little lower, so that its edge
  // comes out from under the old one instead of fighting with it
  meet(paved) { const p = this.p, out = new Uint8Array(this.n); for (let i = 0; i < this.n; i++) { const d = paved.near(p[i], 8); if (d < 3.5) out[i] = d < 1.2 ? 2 : 1; if (d > .3 && d < 7.5) p[i] = [p[i][0], p[i][1] - .06 * Math.min(1, d / 1.2, (7.5 - d) / 4), p[i][2]]; } return out; }
  // position, heading and gradient at distance s along the ride
  at(s, out = {}) {
    if (this.circuit) s = this.lap(s); const u = Math.min(this.n - 1.001, Math.max(0, s / this.step)), i = Math.floor(u), t = u - i, p = this.p, m = this.circuit ? (k, c) => p[k < 0 ? this.n - 2 : k > this.n - 1 ? 1 : k][c] : (k, c) => p[Math.min(this.n - 1, Math.max(0, k))][c];
    const cr = c => { const a = m(i - 1, c), b = m(i, c), d = m(i + 1, c), e = m(i + 2, c); return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); };
    out.x = cr(0); out.y = cr(1); out.z = cr(2); const a = this.f[i], b = this.f[Math.min(this.n - 1, i + 1)]; let fx = a[0] * (1 - t) + b[0] * t, fz = a[1] * (1 - t) + b[1] * t; const l = Math.hypot(fx, fz) || 1; out.fx = fx / l; out.fz = fz / l;
    out.grade = this.g[i] * (1 - t) + this.g[Math.min(this.n - 1, i + 1)] * t; return out;
  }

  // how high the tarmac is above the line, side metres from the middle, where a track is so wide that the wheels would show it
  crown(s, side) { if (this.ride.track !== 'grand' || !this.hw) return undefined; const w = this.hw[Math.min(this.n - 1, Math.round((this.circuit ? this.lap(s) : s) / this.step))] / 2, a = Math.abs(side); return (a < w ? .09 - .01375 * a / w : .07625 - .04125 * Math.min(1, (a - w) / w)) - .004; }
  lap(s) { const L = this.length; return s >= 0 && s < L ? s : (s % L + L) % L; } // metres since the line, however many laps ago it was

  // Roundabouts are ridden round, not through: out of the straight on a gentle arc, round the island on the lane, and back.
  round(s, more = 0) { return this.rounds.find(o => s > o.a - more && s < o.b + more) || null; }
  swing(s, dir) { // how far out the lane is at s, and how fast that changes
    const o = this.round(s); if (!o) return this.minis.length ? this.mini(s, dir) : [0, 0]; const u = (s - o.s) * dir, a = Math.abs(u), q = o.r * BEND, U = o.r * ROUND, sg = Math.sign(u);
    if (a < U * o.r / (o.r + q)) { const y = Math.sqrt(o.r * o.r - a * a); return [y, -u / y]; } const d = U - a, y = Math.sqrt(q * q - d * d); return [q - y, -sg * d / y];
  }
  // A mini roundabout is a painted dome beside or on the line: whoever would ride over it keeps out to its other side,
  // on a long gentle bow. 1.45 is where a rider is anyway, .95 the room left beside the paint
  mini(s, dir) { const W = 12; for (const [a, side, r] of this.minis) { const u = s - a; if (Math.abs(u) >= W) continue; const y = side * dir * -this.hand + r + .95 - 1.45; if (y > 0) return [y * (1 + Math.cos(Math.PI * u / W)) / 2, -y * Math.PI / W * Math.sin(Math.PI * u / W) / 2]; } return [0, 0]; }
  // the lane a rider going in direction dir follows, before moving to its right (or left, where people drive on the left).
  // The heading is given along the ride, as at() does; k is how much longer the lane is than the ride here
  lane(s, dir, out = {}) {
    if (this.circuit) s = this.lap(s); this.at(s, out); out.k = 1; { const o = this.round(s); if (o?.c) return this.roundabout(o, s, dir, out); } { const c = this.close.get(Math.floor(s / this.step)); if (c) out.k = c; } const [y, g] = this.swing(s, dir); if (!y) return out; const h = this.hand, x = out.fx, z = out.fz, k = out.k = Math.hypot(1, g); out.x -= z * y * dir * h; out.z += x * y * dir * h;
    out.fx = (x - z * g * h) / k; out.fz = (z + x * g * h) / k; return out;
  }

  // Round an island whose middle we know: in on an arc, along the ring to the way out, out on an arc
  roundabout(o, s, dir, out) {
    const { r, c } = o, X = out.x, Z = out.z, FX = out.fx, FZ = out.fz, h = this.hand, q = r * BEND, U = r * ROUND, A = dir > 0 ? o.A : [-o.B[0], -o.B[1]], B = dir > 0 ? o.B : [-o.A[0], -o.A[1]], th = Math.acos(U / (r + q)), tau = 2 * Math.PI; // A: the heading on the way in, B: on the way out
    // e: how far round it is from the way in to the way out
    const e = ((Math.atan2(B[1], B[0]) - Math.atan2(-A[1], -A[0])) * -h % tau + tau) % tau, mid = r * (e - 2 * th), long = o.b - o.a, x = Math.max(0, Math.min(1, dir > 0 ? (s - o.a) / long : (o.b - s) / long)); let P;
    // in a frame with x along the heading and y to the side the lane is on
    const put = (H, x, y, a, b) => { const N = [-H[1] * h, H[0] * h]; out.x = c.x + H[0] * x + N[0] * y; out.z = c.z + H[1] * x + N[1] * y; out.fx = (H[0] * a + N[0] * b) * dir; out.fz = (H[1] * a + N[1] * b) * dir; };
    if (mid < 1) { // straight out again at the very next way: one bend, without touching the ring
      const a = [c.x - A[0] * U, c.z - A[1] * U], b = [c.x + B[0] * U, c.z + B[1] * U], m = [c.x + (B[0] - A[0]) * r * .55, c.z + (B[1] - A[1]) * r * .55], v = 1 - x, d = k => v * (m[k] - a[k]) + x * (b[k] - m[k]), l = Math.hypot(d(0), d(1)) || 1; P = 2 * l; out.x = v * v * a[0] + 2 * v * x * m[0] + x * x * b[0]; out.z = v * v * a[1] + 2 * v * x * m[1] + x * x * b[1]; out.fx = d(0) / l * dir; out.fz = d(1) / l * dir;
    } else {
      const flare = q * (Math.PI / 2 - th), t = x * (P = 2 * flare + mid);
      if (t < flare) { const w = t / q; put(A, -U + q * Math.sin(w), q * (1 - Math.cos(w)), Math.cos(w), Math.sin(w)); }
      else if (t > P - flare) { const w = (P - t) / q; put(B, U - q * Math.sin(w), q * (1 - Math.cos(w)), Math.cos(w), -Math.sin(w)); }
      else { const w = th + (t - flare) / r; put(A, -r * Math.cos(w), r * Math.sin(w), Math.sin(w), Math.cos(w)); }
    }
    // the road may bend on its way in and need not point at the middle, so go over from one line to the other
    const near = Math.min(x, 1 - x) * long, w = 1 - Math.min(1, near / (U - r)), f = w * w * (3 - 2 * w); if (f > 0) { const H = x < .5 ? A : B, g = x < .5 ? near - U : U - near; out.x += (X - c.x - H[0] * g) * f; out.z += (Z - c.z - H[1] * g) * f; const a = out.fx + (FX - out.fx) * f, b = out.fz + (FZ - out.fz) * f, l = Math.hypot(a, b) || 1; out.fx = a / l; out.fz = b / l; }
    out.k = P / long; return out;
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
  own2(q, s) { const k = (s - (LINES[q.id].off || 0)) / 2; return k < q.k0 - 3 || k > q.k1 + 3 ? null : q.d > 0 ? q.i0 + k - q.k0 : q.i1 - k + q.k0; } // as a point of the ride
  span(q, a, b) { const off = LINES[q.id].off || 0; if (q.cut) { a = Math.max(a, q.k0 * 2 + off); b = Math.min(b, q.k1 * 2 + off); if (a >= b) return null; } return [this.own(q, a), this.own(q, b)].sort((x, y) => x - y); } // as much of a stretch as is ridden
  climbsFor(dir) { return this.climbs.filter(c => Math.sign(c.b - c.a) === dir).sort((p, q) => (p.a - q.a) * dir); }
  climbAt(s, dir) { return this.climbsFor(dir).find(c => (s - c.a) * dir >= 0 && (c.b - s) * dir > 0) || null; } // the climb the rider is on, or null
  nextClimb(s, dir) { return this.climbsFor(dir).find(c => (c.a - s) * dir > 0) || null; }
  tunnelAt(s, more = 0) { return this.tunnels.find(t => s > t.a - more && s < t.b + more) || null; }
}

// The centre lines of every road laid so far
export class Paved {
  constructor() { this.cells = new Map(); this.rings = []; this.arms = []; this.n = 0; }
  add(route) { const n = route.paved = this.n++; for (const o of route.rounds) if (o.c) { this.rings.push(o.c); this.arms.push(route.at(o.a, {}), route.at(o.b, {})); } for (const p of route.p) { const k = Math.floor(p[0] / 8) * 65536 + Math.floor(p[2] / 8); let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(p, n); } }
  // which: only the roads of which this is true, by their number (route.paved)
  near([x, y, z], r, which) { let d = r * r; const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const c = this.cells.get((i + u) * 65536 + j + v); if (c) for (let n = 0; n < c.length; n += 2) { const p = c[n], e = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (e < d && (!which || which(c[n + 1])) && (y === null || Math.abs(p[1] - y) < 3)) d = e; } } return Math.sqrt(d); } // how far the nearest one is, up to 8 m; y null: at any height
}

export { RIDES, PLACES };
