// Where the roads we have built meet, and what a rider coming to such a place can do there. Everything is worked out
// from the lines themselves, so a new road brings its junctions with it. No 3D code here.
import { LINES, RIDES, PLACES } from './route-info.js';
import { Route } from './route.js';

const FAR = 46, APART = 9; // metres from the middle of a junction to where its roads are told apart, and how far apart they must be there
const key = (x, z) => Math.floor(x / 8) * 65536 + Math.floor(z / 8), flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

// lines: Map of line id -> points two metres apart. Returns [{ x, z, y, arms: [{ x, z, on: [{ id, i, d }] }] }]: an arm is a
// way out of the junction, i the point of the line nearest its middle and d the direction along the line that leads out
export function findJunctions(lines) {
  const cells = new Map(), all = [...lines]; for (const [id, P] of all) for (let i = 0; i < P.length; i++) { const k = key(P[i][0], P[i][2]); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(id, i); }
  // the road beside a point: another line, or the same one more than 200 m on, within r metres and at the same height
  const beside = (id, i, r) => { const p = lines.get(id)[i], out = new Map(); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const c = cells.get(key(p[0] + u * 8, p[2] + v * 8)); if (c) for (let k = 0; k < c.length; k += 2) { if (c[k] === id && Math.abs(c[k + 1] - i) < 100) continue; const q = lines.get(c[k])[c[k + 1]], d = flat(p, q); if (d < r && Math.abs(p[1] - q[1]) < 2.5) { const n = c[k] === id ? id + (c[k + 1] > i ? '+' : '-') : c[k]; if (!(out.get(n)?.d < d)) out.set(n, { d, i: c[k + 1] }); } } } return out; };
  // a junction is where such a neighbour begins or stops running alongside
  const marks = []; for (const [id, P] of all) { let on = new Map(); const n = P.length; for (let i = 0; i < n; i += 2) { const now = beside(id, i, 7); for (const k of now.keys()) if (!on.has(k) || i + 2 >= n) marks.push(P[i]); for (const k of on.keys()) if (!now.has(k)) marks.push(P[i - 2]); on = now; } }
  const groups = []; for (const p of marks) { const near = groups.filter(g => g.some(q => flat(p, q) < 60 && Math.abs(p[1] - q[1]) < 6)), g = [p]; for (const o of near) { g.push(...o); groups.splice(groups.indexOf(o), 1); } groups.push(g); }
  const out = []; for (const g of groups) {
    const c = [0, 1, 2].map(k => g.reduce((s, p) => s + p[k], 0) / g.length), arms = [];
    for (const [id, P] of all) { // every time a line passes by, both ways out
      let i = 0; while (i < P.length) { if (flat(P[i], c) > FAR * .8 || Math.abs(P[i][1] - c[1]) > 5) { i++; continue; } let best = i, j = i; while (j < P.length && flat(P[j], c) <= FAR) { if (flat(P[j], c) < flat(P[best], c)) best = j; j++; }
        for (const d of [1, -1]) { let k = best; while (P[k] && flat(P[k], c) < FAR) k += d; if (!P[k]) continue; const a = arms.find(a => Math.hypot(a.x - P[k][0], a.z - P[k][2]) < APART); if (a) a.on.push({ id, i: best, d }); else arms.push({ x: P[k][0], z: P[k][2], on: [{ id, i: best, d }] }); } i = j + 1; }
    }
    if (arms.length > 2 || arms.length === 2 && !all.some(([id]) => arms.every(a => a.on.some(o => o.id === id)))) out.push({ x: c[0], y: c[1], z: c[2], arms });
  }
  return out;
}

const at = i => 2 * i, own = (id, i) => (LINES[id].off || 0) + at(i), lineAt = (id, s) => Math.round((s - (LINES[id].off || 0)) / 2); // a point of a line <-> the line's own metres
const turnOf = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); // from one heading to another, right is more than nothing

// The junctions of one place, for the rider: what is coming, what each way is called, and the ride that goes there
export class Turns {
  static async load(base, place) {
    const t = new Turns(), ids = [...new Set(RIDES.filter(r => !r.circuit && (r.place || 'mallorca') === place).flatMap(r => r.parts.map(p => p[0])))]; t.place = place; t.lines = new Map();
    for (const [i, P] of (await Promise.all(ids.map(id => Route.line(base, id, PLACES[place])))).entries()) t.lines.set(ids[i], P);
    // where the names are, for calling the ends of a road something
    t.names = ids.flatMap(id => (LINES[id].places || []).map(o => { const p = t.lines.get(id)[lineAt(id, o.s)]; return p && { name: o.name, x: p[0], z: p[2] }; })).filter(Boolean);
    t.list = findJunctions(t.lines); return t;
  }
  nameAt(p) { let b = null, d = 1e9; for (const n of this.names) { const e = Math.hypot(n.x - p[0], n.z - p[2]); if (e < d) { d = e; b = n; } } return b ? b.name : ''; }
  // what lies along a way out: the next town on that road (or place, where it has no towns), and the end of the road
  ahead({ id, i, d }) {
    const L = LINES[id], P = this.lines.get(id), s = own(id, i), here = this.nameAt(P[i]), end = d > 0 ? P.length - 1 : 0, link = at(Math.abs(end - i)); if (link < 500) { const J = this.list.find(j => Math.hypot(j.x - P[end][0], j.z - P[end][2]) < 45), out = J && J.arms.find(a => !a.on.some(q => q.id === id)); if (out && out.on[0].id !== id) { const o = this.ahead(out.on[0]); return { ...o, far: o.far + link }; } } // a short link to another road
    const towns = (L.towns || []).filter(t => t.side === d).map(t => ({ s: t.s, name: t.name })), list = (towns.length ? towns : L.places || []).filter(o => (o.s - s) * d > 250 && o.name !== here).sort((a, b) => (a.s - b.s) * d);
    const last = this.nameAt(P[end]), next = list[0]?.name || last; return { name: next, end: last, far: list[0] ? Math.abs(list[0].s - s) : at(Math.abs(end - i)) };
  }
  // the junctions along a route, once for each time it comes by
  along(route) { if (route.circuit) return [];
    const p = route.p, out = []; for (const J of this.list) for (let i = 0; i < p.length;) { const f = Math.hypot(p[i][0] - J.x, p[i][2] - J.z); if (f > 30 || Math.abs(p[i][1] - J.y) > 6) { i += Math.max(1, Math.floor((f - 30) / 2.3)); continue; } let b = i, m = f, k = i; for (; k < p.length; k++) { const e = Math.hypot(p[k][0] - J.x, p[k][2] - J.z); if (e > FAR) break; if (e < m) { m = e; b = k; } } out.push({ J, i: b, s: b * route.step }); i = k + 1; }
    return out.sort((a, b) => a.s - b.s);
  }
  // Every way on from a junction for a rider arriving on this route: { arm, angle, stay, name, end, far }, from left to right.
  // stay marks the way the ride goes by itself
  ways(route, { J, i }, dir) {
    const p = route.p, walk = d => { let k = i; while (p[k] && Math.hypot(p[k][0] - J.x, p[k][2] - J.z) < FAR) k += d; return p[k]; }, from = walk(-dir), to = walk(dir), pick = q => q && J.arms.map(a => [Math.hypot(a.x - q[0], a.z - q[2]), a]).sort((a, b) => a[0] - b[0])[0], a = pick(from), b = pick(to), inn = a && a[0] < 22 ? a[1] : null, stay = b && b[0] < 22 ? b[1] : null;
    const u = from || p[i], A = [J.x - u[0], J.z - u[2]]; const all = J.arms.filter(q => q !== inn).map(q => { const w = { arm: q, angle: turnOf(A, [q.x - J.x, q.z - J.z]), stay: q === stay }; const o = w.on = w.stay && q.on.find(o => route.parts.some(P => P.id === o.id && i >= P.i0 - 5 && i <= P.i1 + 5)) || q.on[0]; return Object.assign(w, this.ahead(o)); }).sort((a, b) => a.angle - b.angle);
    // two ways to the same town: say what each of them goes past
    for (const w of all) if (all.some(o => o !== w && o.name === w.name)) { const { id, i, d } = w.on, here = this.nameAt(this.lines.get(id)[i]), q = (LINES[id].places || []).filter(o => (o.s - own(id, i)) * d > 250 && o.name !== here && o.name !== w.name).sort((a, b) => (a.s - b.s) * d)[0]; if (q && Math.abs(q.s - own(id, i)) < w.far) w.via = q.name; }
    return all;
  }
  // the ride that leaves this route at a junction and takes one of its arms: the road ridden so far, then the new one to its end
  plan(route, { J, i }, dir, way) {
    const o = way.on, P = this.lines.get(o.id), R = 30, clamp = (x, n) => Math.max(0, Math.min(n - 1, x)), part = a => route.parts.find(q => a >= q.i0 && a <= q.i1), raw = (q, a) => q.d > 0 ? q.k0 + a - q.i0 : q.k1 - a + q.i0, dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), J3 = [J.x, 0, J.z];
    let cut, k; const near = (id, i) => (LINES[id].rounds || []).map(r => lineAt(id, r[0])).find(n => Math.abs(n - i) < 34 && dist(this.lines.get(id)[n], J3) < 60), ring = route.rounds.find(r => Math.abs(r.s - i * route.step) < 66), mine = near(o.id, o.i);
    if (ring && mine !== undefined) { cut = Math.round(ring.s / route.step); k = mine; } // a roundabout: by its middle
    else { // otherwise at the last point the two roads share, or where they cross. The lines are compared, not the ride, which cuts the corners
      let best = null, low = 1e9; const all = []; for (let a = clamp(i - R, route.n); a <= clamp(i + R, route.n); a++) { const q = part(a), Q = this.lines.get(q.id), n = raw(q, a), u = Q[n], w = Q[clamp(n + q.d * dir * 4, Q.length)]; let m = 1e9, b = 0; for (let j = clamp(o.i - R, P.length); j <= clamp(o.i + R, P.length); j++) { const e = dist(u, P[j]); if (e < m) { m = e; b = j; } } const v = P[clamp(b + o.d * 4, P.length)], l = dist(u, w) * dist(P[b], v) || 1, same = ((w[0] - u[0]) * (v[0] - P[b][0]) + (w[2] - u[2]) * (v[2] - P[b][2])) / l > .5; all.push({ m, a, b, same, c: m + .15 * dist(u, J3) }); low = Math.min(low, m); }
      for (const q of all) if (q.same && q.m <= low + .8 && (!best || (q.a - best.a) * dir > 0)) best = q; if (!best) for (const q of all) if (!best || q.c < best.c) best = q; cut = best.a; k = best.b;
    }
    // the road behind us, turned the way we are going; ten kilometres of it is enough to turn round on
    const back = []; let left = 5000; const parts = dir > 0 ? [...route.parts].reverse() : route.parts; for (const q of parts) { const a = Math.max(q.i0, dir > 0 ? 0 : cut), b = Math.min(q.i1, dir > 0 ? cut : route.n - 1); if (b - a < 2 || left < 2) continue; const n = Math.min(left, b - a), x = dir > 0 ? b - n : a, y = dir > 0 ? b : a + n; left -= n; const e = [raw(q, x), raw(q, y)].sort((a, b) => a - b); back.unshift([q.id, q.d * dir, own(q.id, e[0]), own(q.id, e[1])]); }
    const on = [], add = (id, i, d) => { const n = this.lines.get(id).length, e = d > 0 ? [i, n - 1] : [0, i]; if (e[1] - e[0] > 5) on.push([id, d, own(id, e[0]), own(id, e[1])]); }; add(o.id, k, o.d);
    // where that road ends at a junction the ride goes on, straight ahead, unless it is where rides begin and end
    const used = new Set([o.id + o.d]); for (let last = o, n = 0; n < 4 && on.length; n++) {
      const Q = this.lines.get(last.id), e = last.d > 0 ? Q.length - 1 : 0, E = Q[e], B = Q[last.d > 0 ? Math.max(0, e - 22) : Math.min(e + 22, Q.length - 1)]; let next = null;
      if (Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][2] - Q[Q.length - 1][2]) < 40) break; // a road that comes back to where it began: that is home
      { const J = this.list.find(j => Math.hypot(j.x - E[0], j.z - E[2]) < 45 && Math.abs(j.y - E[1]) < 6); if (J) { const out = J.arms.filter(a => !a.on.some(q => q.id === last.id && Math.abs(q.i - e) < 40 && q.d === -last.d)), home = RIDES.some(r => [[r.parts[0], 0], [r.parts[r.parts.length - 1], 1]].some(([q, z]) => { const L = this.lines.get(q[0]), f = L && L[q[1] > 0 === !z ? 0 : L.length - 1]; return f && q[2] === undefined && Math.hypot(f[0] - E[0], f[2] - E[2]) < 40; })); if (out.length > 1 || out.length && (!home || at(Math.abs(e - last.i)) < 500)) next = out.map(a => [Math.abs(turnOf([E[0] - B[0], E[2] - B[2]], [a.x - E[0], a.z - E[2]])), a]).sort((a, b) => a[0] - b[0])[0][1].on[0]; } }
      if (!next) break; const key = next.id + next.d; if (used.has(key) || on.length > 4) break; used.add(key); const was = on.length; add(next.id, next.i, next.d); if (on.length === was) break; last = next;
    }
    const joined = []; for (const q of back.concat(on)) { const l = joined[joined.length - 1]; if (l && l[0] === q[0] && l[1] === q[1] && Math.abs((q[1] > 0 ? l[3] - q[2] : l[2] - q[3])) < 3) { l[2] = Math.min(l[2], q[2]); l[3] = Math.max(l[3], q[3]); } else joined.push([...q]); }
    const start = back[0], fin = on[on.length - 1], tip = ([id, d, a, b], z) => this.nameAt(this.lines.get(id)[lineAt(id, d > 0 === z ? b : a)]);
    return { ride: { id: 'turn', name: '', place: this.place, free: true, parts: joined, ends: [start ? tip(start, false) : '', tip(fin, true)] }, lead: back.reduce((n, q) => n + q[3] - q[2], 0) / 2, cut }; // lead: the point of the new ride where the roads part, cut: the same point of the old one
  }
  // the points of its roads, as Route wants them
  points(ride) { return ride.parts.map(q => this.lines.get(q[0])); }
}
