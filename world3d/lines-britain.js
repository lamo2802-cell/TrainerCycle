// The white lines along a British road, worked out for every point of a ride the way the Traffic Signs Manual (chapter 5)
// lays them: a broken line down the middle of roads wide enough for two lanes, longer marks (the warning line) where a driver
// can't see far enough and before junctions, double lines only where the map says so, edge lines on the A and B roads in the country.
// Marks are 2 m with 4 m between up to 40 mph and 3 m with 6 m above that; warning marks 4 and 2, or 6 and 3.
// route.ln: 0 no line, 1 and 2 middle and warning line up to 40 mph, 3 and 4 the same above, 5 double, 6 and 7 double with only
// the left or right one solid (as seen riding on), + 8 with edge lines, + 16 with cycle lanes. route.mph: the speed limit.
import { list as junctions } from './junctions-britain.js';

const SEE = { 30: 60, 40: 90, 50: 120, 60: 150 }; // how far a driver should see, m
const SNAP = 9; // in points of 2 m: 18 m holds a whole number of every kind of mark, so none is cut off where the kind changes

export function* paint(route, street, stretch) {
  const { n, p, hw } = route, ln = route.ln, mph = route.mph = new Uint8Array(n).fill(60), dbl = new Uint8Array(n), add = new Uint8Array(n), step = route.step, at = s => Math.max(0, Math.min(n - 1, Math.round(s / step)));
  for (const part of route.parts) { const o = street[part.id] || {}, put = (list, f) => { for (const [a, b, v] of list || []) { const r = stretch(route, part, a, b); if (r) for (let i = at(r[0]), e = at(r[1]); i <= e; i++) f(i, v); } };
    put(o.speed, (i, v) => { mph[i] = v; }); put(o.solid, (i, v) => { dbl[i] = v === 3 ? 5 : (v === 4) === (part.d > 0) ? 6 : 7; }); put(o.edge, i => { add[i] |= 8; }); put(o.cyc, i => { add[i] |= 16; }); }
  yield;
  // where it is too short a view: past the hedge on the inside of a bend, or over a crest
  const warn = new Uint8Array(n), blind = (i, j) => { const a = p[i], b = p[j], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; for (let k = i + 2; k < j; k += 2) { const q = p[k], t = ((q[0] - a[0]) * dx + (q[2] - a[2]) * dz) / l / l, off = Math.abs((q[0] - a[0]) * dz - (q[2] - a[2]) * dx) / l; if (off > hw[k] + 2.6 || q[1] > a[1] + (b[1] - a[1]) * t + 1.3) return true; } return false; };
  for (let i = 0; i < n; i++) { if (i % 1500 === 0) yield; if (!ln[i]) continue; const L = Math.round((SEE[mph[i]] || 90) / step); if (i + L < n && blind(i, i + L) || i - L >= 0 && blind(i - L, i)) warn[i] = 1; }
  // before a line to stop or give way at, before roundabouts and lights, and past the side roads that matter
  const grid = new Map(), key = (x, z) => Math.floor(x / 30) + '_' + Math.floor(z / 30); for (const j of junctions()) { const k = key(j.x, j.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(j); }
  yield; const met = new Map(); for (let i = 0; i < n; i++) { const X = Math.floor(p[i][0] / 30), Z = Math.floor(p[i][2] / 30); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of grid.get((X + u) + '_' + (Z + v)) || []) { const d = Math.hypot(p[i][0] - j.x, p[i][2] - j.z); if (d > 8) continue; const L = met.get(j) || met.set(j, []).get(j), e = L[L.length - 1]; if (e && i - e[1] < 40) { if (d < e[0]) { e[0] = d; e[1] = i; } } else L.push([d, i]); } }
  const long = i => Math.ceil((mph[i] > 40 ? 63 : 30) / step), mark = (i, d, m) => { for (let k = 0; k <= m; k++) { const e = i + d * k; if (e >= 0 && e < n) warn[e] = 1; } };
  for (const [j, L] of met) for (const [, i] of L) {
    const arm = d => { const q = p[Math.max(0, Math.min(n - 1, i + d * 6))]; let b = [1e9, 0]; j.a.forEach((a, k) => { const e = a.p[Math.min(a.p.length - 1, 6)], l = Math.hypot(e[0] - q[0], e[1] - q[2]); if (l < b[0]) b = [l, k]; }); return b[1]; };
    for (const d of [1, -1]) { const own = arm(d), side = j.a.some((a, k) => !j.m.includes(k) && a.c < 5); if (j.s || side || !j.m.includes(own)) mark(i, d, long(Math.max(0, Math.min(n - 1, i + d * 8))) + 5); }
  }
  for (const o of route.rounds || []) if (o.c) { const c = o.c, near = i => Math.hypot(p[i][0] - c.x, p[i][2] - c.z) < (o.R || 13) + 60; for (let i = 0; i < n; i++) if (near(i)) warn[i] = 1; }
  yield;
  // whole lengths of one kind: a short break between two warning lines is filled, a lone short one is made long enough to be seen
  const G = Math.ceil(n / SNAP), W = new Uint8Array(G), of = (a, g) => a[Math.min(n - 1, g * SNAP + 4)]; for (let g = 0; g < G; g++) for (let k = 0; k < SNAP; k++) if (warn[g * SNAP + k]) W[g] = 1;
  for (let g = 0; g < G; g++) if (!W[g]) { let e = g; while (e < G && !W[e]) e++; if (g && e < G && e - g < 4) W.fill(1, g, e); g = e; }
  for (let g = 0; g < G; g++) { const fast = of(mph, g) > 40, d = of(dbl, g); for (let i = g * SNAP; i < Math.min(n, g * SNAP + SNAP); i++) ln[i] = (!ln[i] ? 0 : d || (fast ? 3 : 1) + W[g]) + add[i]; }
  for (const part of route.parts) for (const at of street[part.id]?.pel || []) { const s = route.own(part, at); if (s !== null) for (let i = Math.max(0, Math.round((s - 21) / step)); i < Math.min(n, (s + 21) / step); i++) ln[i] &= 24; } // zigzags there instead (signs-britain.js)
}
