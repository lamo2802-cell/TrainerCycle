// Junctions. The map says which two of the roads that meet are one road: that one runs straight on with its line down the
// middle, and the others give way to it, whichever way the ride itself goes. Each junction is one piece of tarmac laid over
// the ends of its roads, with rounded corners, kerbs and footways in the villages, and its own paint.
// junctions.json, made by junc2.py: x, z, k: in a village, m: the two arms that go first, s: with traffic lights,
// r: how round the corner after each arm is, a: arms clockwise from above, each { w: half its width, c: class, f: how far out,
// p: points every 2 m in centimetres from the middle, y: their heights where a ride runs, o: one way out (1) or in (-1) }
import * as THREE from './lib/three.module.min.js';
import { Mesher } from './stream.js';
import { BEND, ROUND } from './route.js';

let all = [], rings = [], cells = new Map(); const CELL = 40;
export async function load() {
  if (all.length) return; const r = await fetch(new URL('./land-broughton/junctions.json', import.meta.url)); if (!r.ok) throw new Error('junctions ' + r.status);
  ({ j: all, o: rings } = await r.json()); cells = new Map(); for (const j of all) { for (const a of j.a) { const p = []; for (let i = 0; i < a.p.length; i += 2) p.push([j.x + a.p[i] / 100, j.z + a.p[i + 1] / 100]); a.p = p; if (a.y) a.y = a.y.map(v => v / 100); } j.R = Math.max(...j.a.map(a => a.f)) + 4; const k = Math.floor(j.x / CELL) + '_' + Math.floor(j.z / CELL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(j); }
}
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const around = function* (x, z) { const i = Math.floor(x / CELL), k = Math.floor(z / CELL); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) yield* cells.get((i + u) + '_' + (k + v)) || []; };
// the junction whose tarmac reaches this spot on the middle of a road, or null. more: metres further along each road
export const at = (x, z, more = 0) => {
  for (const o of rings) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d > 100) continue; if (d < o.R + 5 + more) return o; for (const a of o.a) if (d < a.d + 2 + more && dx * a.x + dz * a.z > 0 && Math.abs(dz * a.x - dx * a.z) < 9) return o; }
  for (const j of around(x, z)) { if (Math.hypot(x - j.x, z - j.z) > j.R + more) continue; for (const a of j.a) for (let i = 0; i < a.p.length && i * 2 <= a.f + more + 1; i++) if (Math.hypot(a.p[i][0] - x, a.p[i][1] - z) < 2.4 && Math.hypot(x - j.x, z - j.z) < a.f + more) return j; }
  return null; };
export const list = () => all;

// lines on the ground, as lists of [x, z]: moved to the right (w > 0), cut into metres, and one led over into another:
// P comes in, Q goes out, and the kerb goes from r metres before they meet to r after on a curve
export const shift = (pts, w) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = dist(a, b) || 1, v = typeof w === 'number' ? w : w(i); return [p[0] - (b[1] - a[1]) / l * v, p[1] + (b[0] - a[0]) / l * v]; });
export const fine = pts => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const n = Math.max(1, Math.round(dist(pts[i], pts[i + 1]))); for (let k = 0; k < n; k++) o.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n]); } o.push(pts[pts.length - 1]); return o; };
export const join = (P, Q, r) => {
  let bi = 0, bj = 0, bd = 1e9; P.forEach((p, i) => Q.forEach((q, j) => { const d = dist(p, q); if (d < bd) { bd = d; bi = i; bj = j; } })); const X = [(P[bi][0] + Q[bj][0]) / 2, (P[bi][1] + Q[bj][1]) / 2]; let i = bi, j = bj; while (i > 0 && dist(P[i], X) < r) i--; while (j < Q.length - 1 && dist(Q[j], X) < r) j++;
  const o = P.slice(0, i); for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t; o.push([u * u * P[i][0] + 2 * u * t * X[0] + t * t * Q[j][0], u * u * P[i][1] + 2 * u * t * X[1] + t * t * Q[j][1]]); } return [...o, ...Q.slice(j + 1)]; };
const upTo = (P, f) => { let l = 0; const o = [P[0]]; for (let i = 1; i < P.length; i++) { const d = dist(P[i - 1], P[i]); if (l + d >= f) { const t = (f - l) / d; o.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]); break; } o.push(P[i]); l += d; } return o; };
// how far a spot is from a line, how far along it that is, and which side: v > 0 to the right
const beside = (L, x, z) => { let b = [1e9, 0, 0], l = 0; for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], m = Math.hypot(dx, dz) || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / m / m)), e = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (e < b[0]) b = [e, l + t * m, (dx * (z - p[1]) - dz * (x - p[0])) / m]; l += m; } return b; };

// the give way line of an arm: where it lies and which way those who come up to it look, for the line and for the sign beside it
export function mouth(j, a) {
  const [m0, m1] = j.m.map(i => j.a[i]), way = [...m0.p].reverse().concat(m1.p.slice(1)), F = fine(a.p), mw = Math.max(m0.w, m1.w) + .15; let g = F.findIndex((p, i) => i > 1 && beside(way, ...p)[0] > mw); if (g < 0) g = Math.min(F.length - 3, 4);
  const p = F[g], q = F[Math.min(F.length - 1, g + 2)], l = dist(p, q) || 1, d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; return { way, F, g, mw, p, d, at: (u, v) => { const e = F[Math.max(0, Math.min(F.length - 1, Math.round(g + u)))], n = F[Math.max(1, Math.min(F.length - 1, Math.round(g + u) + 1))], o = F[Math.max(0, Math.min(F.length - 2, Math.round(g + u)))], s = dist(n, o) || 1, x = (n[0] - o[0]) / s, z = (n[1] - o[1]) / s; return [e[0] - z * v, e[1] + x * v]; } };
}

export function makeJunctions(world, kit, drive) {
  const { route, stream, land } = world, H = (x, z) => land.height(x, z), white = [4, .05, 1, 1], tar = [5, .6, 1, 1], kerb = [5, .9, 1, 1], slab = [5, .3, 1, 1], near = new Map();
  for (let i = 0; i < route.n; i += 3) for (const j of around(route.p[i][0], route.p[i][2])) { const d = Math.hypot(route.p[i][0] - j.x, route.p[i][2] - j.z); if (d < 9 && (!near.has(j) || d < near.get(j)[0] - (route.again(i * route.step) ? 99 : 0))) near.set(j, [d, i]); } // where a road is ridden twice, the first time counts
  for (const [j, [, i0]] of near) { if (world.had.has(j)) continue; world.had.add(j); const C = [j.x, j.z], K = j.a.length, R0 = route;
    stream.add({ x: j.x, z: j.z, r: 520, ground: 1, into: kit.solid, *make() {
      const arms = j.a.map(a => ({ ...a, p: upTo(a.p, a.f), l: fine(upTo(a.p, a.f)) })), rid = arms.filter(a => a.y), y0 = rid.reduce((s, a) => s + a.y[0], 0) / rid.length, major = j.m.map(i => arms[i]), way = [...major[0].l].reverse().concat(major[1].l.slice(1));
      // height of the road by a spot: the rides' own lines where they run, the land away from them
      const here = R0.p.slice(Math.max(0, i0 - 13), i0 + 14).map(p => [p[0], p[2], p[1]]), lines = [here, ...rid.map(a => a.p.map((p, i) => [p[0], p[1], a.y[i] ?? a.y[a.y.length - 1]]))], ends = arms.map(a => a.p[a.p.length - 1]);
      const to = (L, x, z) => { let d = 1e9, y = y0; for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))), e = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (e < d) { d = e; y = p[2] + (q[2] - p[2]) * t; } } return [d, y]; }, crown = d => .034 + .058 * Math.max(0, 1 - d * d / 10.5);
      const high = (x, z) => { let d = 9, w = 0, y = 0; const all = lines.map(L => to(L, x, z)); for (const [e, h] of all) { const k = 1 / (e * e + .4) ** 2; w += k; y += k * h; d = Math.min(d, e); } y /= w;
        const f = Math.max(0, Math.min(1, (d - 4.6) / 5)), g = f * f * (3 - 2 * f), h = H(x, z); let e = 9; for (const p of ends) e = Math.min(e, dist([x, z], p)); const up = crown(d) + .022 * Math.min(1, Math.max(0, e - 3.3) / 3); const [d0, h0] = all[0]; return Math.max(d > 3.6 ? h + .09 : -99, (y + up) * (1 - g) + (h + .105) * g, h0 + crown(d0) + .004 - Math.max(0, d0 - 3.6) * .06); }; // never under the road of this ride
      const P = (p, y) => [p[0], high(p[0], p[1]) + y, p[1]];
      // the kerb line round each corner, from the end of one road to the end of the next
      const corners = arms.map((a, i) => { const b = arms[(i + 1) % K]; return join(fine(shift(a.l, a.w)).reverse(), fine(shift(b.l, -b.w)), j.r[i]); }), round = corners.flatMap((c, i) => { const n = corners[(i + 1) % K][0]; return [...c, ...fine([c[c.length - 1], n]).slice(1, -1)]; });
      const M = new Mesher(4), f0 = R0.f[i0], p0 = R0.p[i0], md = (() => { const a = way[Math.max(0, major[0].l.length - 8)], b = way[Math.min(way.length - 1, major[0].l.length + 6)], l = dist(a, b), s = Math.sign((b[0] - a[0]) * f0[0] + (b[1] - a[1]) * f0[1]) || 1; return [(b[0] - a[0]) / l * s, (b[1] - a[1]) / l * s]; })();
      // the tarmac, in rings round the middle, with the same surface as the road the ride comes along
      { const V = [], T = [], F = [], Q = [], I = [], n = round.length, R = 7, S0 = i0 * R0.step, put = p => { const h = high(p[0], p[1]), dx = p[0] - p0[0], dz = p[1] - p0[2], s = S0 + dx * md[0] + dz * md[1]; V.push(p[0], h, p[1]); T.push((p[0] - C[0]) * -md[1] + (p[1] - C[1]) * md[0], s); F.push(md[0], md[1], 0, 0); Q.push(major[0].w, 2 + R0.kerb[i0], 1, 1); };
        put(C); for (let k = 1; k <= R; k++) { for (let i = 0; i < n; i++) put([C[0] + (round[i][0] - C[0]) * k / R, C[1] + (round[i][1] - C[1]) * k / R]); yield; } for (let i = 0; i < n; i++) { const m = (i + 1) % n; I.push(0, 1 + i, 1 + m); for (let k = 0; k < R - 1; k++) { const a = 1 + k * n; I.push(a + i, a + n + i, a + n + m, a + i, a + n + m, a + m); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(F, 4)); g.setAttribute('more', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); g.computeVertexNormals(); { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } var top = new THREE.Mesh(g, R0.roadMat); top.renderOrder = 1.1; }
      yield;
      // kerbs and footways in the villages, a low bank of earth elsewhere
      for (const line of corners) { let v = 0; const k1 = shift(line, -.13), out = shift(line, j.k ? -1.6 : -.7), low = i => drive(...out[i]) ? .02 : .1, n = line.length - 1; if (!j.k) { for (let i = 0; i < n; i++) M.quad(P(line[i], -.012), P(line[i + 1], -.012), P(out[i + 1], -.45), P(out[i], -.45), [0, 0], [1, 0], [1, 1], [0, 1], tar); continue; }
        for (const i of [0, n]) M.quad(P(line[i], -.6), P(out[i], -.6), P(out[i], .13), P(line[i], .1), [0, 0], [1.6, 0], [1.6, .2], [0, .2], kerb);
        for (let i = 0; i < n; i++) { const a = line[i], b = line[i + 1], l = dist(a, b); if (l < .02) continue; const y = low(i), z = low(i + 1); M.quad(P(a, -.15), P(b, -.15), P(b, z), P(a, y), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); M.quad(P(a, y), P(b, z), P(k1[i + 1], z), P(k1[i], y), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); M.quad(P(k1[i], y), P(k1[i + 1], z), P(out[i + 1], z + .03), P(out[i], y + .03), [v, 0], [v + l, 0], [v + l, 1.5], [v, 1.5], slab); M.quad(P(out[i], y + .03), P(out[i + 1], z + .03), P(out[i + 1], -.7), P(out[i], -.7), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); v += l; } yield; }
      // where a side street takes over: a strip under both, so that no grass shows between them
      for (const a of arms) if (!a.y) { const n = a.l.length - 1, e = a.l[n], q = a.l[Math.max(0, n - 2)], l = dist(e, q) || 1, d = [(e[0] - q[0]) / l, (e[1] - q[1]) / l], w = a.w + .02, X = (u, v) => { const p = [e[0] + d[0] * u - d[1] * v, e[1] + d[1] * u + d[0] * v]; return [p[0], high(e[0], e[1]) - .035 - (u > 0 ? .02 : 0), p[1]]; }; M.quad(X(-.6, -w), X(-.6, w), X(1.1, w), X(1.1, -w), [0, 0], [2 * w, 0], [2 * w, 1.7], [0, 1.7], tar); }
      // paint
      const paint = (a, b, w) => { const l = dist(a, b); if (l < .05) return; const m = Math.max(1, Math.ceil(l / .9)), sx = -(b[1] - a[1]) / l * w / 2, sz = (b[0] - a[0]) / l * w / 2, f = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < m; i++) { const p = f(i / m), q = f((i + 1) / m); M.quad(P([p[0] - sx, p[1] - sz], .014), P([p[0] + sx, p[1] + sz], .014), P([q[0] + sx, q[1] + sz], .014), P([q[0] - sx, q[1] - sz], .014), [0, 0], [1, 0], [1, 1], [0, 1], white); } };
      const dashes = (L, from, on, off) => { for (let i = from; i + 1 < L.length; i += on + off) for (let k = i; k < Math.min(L.length - 1, i + on); k++) paint(L[k], L[k + 1], .1); };
      if (!j.s && Math.max(major[0].c, major[1].c) < 5) dashes(way, 1, 4, 2);
      arms.forEach((a, i) => { const go = j.m.includes(i); if (go && !j.s || a.o === 1) return; const G = mouth({ ...j, a: arms }, a), { F, g } = G;
        if (j.s) { const u = 1.2; paint(G.at(u, .12), G.at(u, a.w - .15), .3); dashes(F, g + 3, 4, 2); return; }
        // along the edge of the bigger road, over the half that comes in: a double row of short marks
        const side = Math.sign(beside(G.way, ...F[Math.min(F.length - 1, g + 2)])[2]) || 1, lo = a.o === -1 ? -a.w : .12, hi = a.w + .5, minor = a.l.length > 4;
        for (const o of [.05, .37]) { const E = fine(shift(G.way, side * (G.mw + o))), on = [], step = .1; for (let k = 0; k < E.length - 1; k++) for (let t = 0; t < 1; t += step) { const p = [E[k][0] + (E[k + 1][0] - E[k][0]) * t, E[k][1] + (E[k + 1][1] - E[k][1]) * t], b = beside(F, ...p); if (b[2] > lo && b[0] < hi && b[1] > .5 && b[1] < F.length - 1) on.push(p); } if (on.length < 4) continue; let run = 0; for (let k = 0; k < on.length; k += 9) { const e = on[Math.min(on.length - 1, k + 6)]; if (dist(on[k], e) < .9) paint(on[k], e, .2); run++; } }
        if (minor && a.c < 5 && F.length - g > 6) { const t = [G.at(5.2, a.w / 2), G.at(2.4, a.w / 2 - .5), G.at(2.4, a.w / 2 + .5)]; for (let k = 0; k < 3; k++) paint(t[k], t[(k + 1) % 3], .15); }
        if (a.c < 5 && a.w > 2.7 && !a.o) dashes(F, g + 1, 4, 2); });
      // traffic lights: a pole at the left of each road that comes in, with its lamps
      if (j.s) arms.forEach(a => { const G = mouth({ ...j, a: arms }, a), p = G.at(2, a.w + .6), y = high(...p), d = G.d, go = !!a.y, B = { X: p[0], Z: p[1], x: d[0], z: d[1] }; kit.post(M, [p[0], 0, p[1]], y - .3, y + 3.3, .055, [4, .35, 1, 1]); kit.bx(M, B, -.02, .2, -.17, .17, y + 2.25, y + 3.3, [4, .35, 1, 1]); for (const [k, e] of [[0, [4, go ? .35 : .25, 1, 1]], [1, [4, .35, 1, 1]], [2, [4, go ? .45 : .35, 1, 1]]]) kit.bx(M, B, .2, .22, -.1, .1, y + 2.97 - k * .32, y + 3.17 - k * .32, e); });
      yield; const O = new THREE.Group(); O.add(top); if (!M.empty) O.add(new THREE.Mesh(M.geo(), kit.hm)); return O; } });
  }

  if (!world.had.has('nopark')) { world.had.add('nopark'); world.cars?.keep([], [...all.map(j => [j.x, j.z, j.R + 5]), ...rings.map(o => [o.x, o.z, o.R + 22])]); } // nobody parks close to a junction

  // ---- roundabouts: the ring, the roads that come in with an island between their two halves, and the grass in the middle.
  // The lanes are the ones a ride follows (see roundabout() in route.js), made the same for the roads no ride uses.
  for (const o of rings) {
    if (world.had.has(o)) continue; let i0 = -1; for (let i = 0; i < route.n; i += 4) if (Math.hypot(route.p[i][0] - o.x, route.p[i][2] - o.z) < o.R + 12) { i0 = i; break; } if (i0 < 0) continue; world.had.add(o);
    stream.add({ x: o.x, z: o.z, r: 620, ground: 1, into: kit.solid, *make() {
      const M = new Mesher(4), c = [o.x, o.z], R = o.R, q = R * BEND, U = R * ROUND, W = Math.asin(U / (R + q)), ri = R - 3.1, V = [], T = [], F = [], Q = [], I = [], S0 = i0 * route.step, up = .10;
      // height: level round the ring, then along each road to where its halves meet
      const high = (x, z) => { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < R + 6) return o.y + up; let b = null; for (const a of o.a) { const v = Math.abs(dz * a.x - dx * a.z), u = dx * a.x + dz * a.z; if (u > 0 && (!b || v < b[0])) b = [v, u, a]; } if (!b) return o.y + up; const [, u, a] = b, e = a.y ?? H(o.x + a.x * a.d, o.z + a.z * a.d), t = Math.max(0, Math.min(1, (u - R - 6) / Math.max(1, a.d - R - 6))); return Math.max(o.y + (e - o.y) * t + up, a.y === undefined ? H(x, z) + .08 : -99); };
      const P = (p, y) => [p[0], high(p[0], p[1]) + y, p[1]], put = (p, grass, y = 0) => { V.push(p[0], high(p[0], p[1]) + y, p[1]); T.push(grass ? 3 : p[0] - o.x, S0 + p[1] - o.z); F.push(0, 1, 0, 0); Q.push(grass ? .5 : 3.2, grass ? 0 : 2 + o.k, grass ? 0 : 1, grass ? 0 : 1); return V.length / 3 - 1; };
      const strip = (A, B) => { for (let i = 0; i < A.length; i++) { const a = put(A[i]), b = put(B[i]); if (i) I.push(a - 2, b - 2, b, a - 2, b, a); } };
      const N = 72, pol = (r, t) => [o.x + Math.cos(t) * r, o.z + Math.sin(t) * r], arc = (r, a, b) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) * r)), l = []; for (let i = 0; i <= n; i++) l.push(pol(r, a + (b - a) * i / n)); return l; };
      { const t = arc(ri - .3, 0, 2 * Math.PI), e = arc(R + 2.95, 0, 2 * Math.PI), m = Math.min(t.length, e.length) - 1, A = [], B = []; for (let i = 0; i <= m * 2; i++) { A.push(pol(ri - .3, i / m * Math.PI)); B.push(pol(R + 2.95, i / m * Math.PI)); } strip(A, B); } yield;
      // one half of a road, s: 1 for the half on the side the angles grow to, from where the halves meet to the ring; e: metres out from the lane
      const half = (a, s, e, far = a.d + 2) => { const n = [-a.z * s, a.x * s], l = []; const add = (u, v) => l.push([o.x + a.x * u + n[0] * v, o.z + a.z * u + n[1] * v]); for (let u = far; u > U; u -= 1.5) { const t = Math.max(0, Math.min(1, (u - a.d + 8) / 10)), w = e > 0 ? e + (a.w - e) * t * t * (3 - 2 * t) : e; add(u, w); } for (let i = 0; i <= 14; i++) { const w = W * i / 14; add(U - q * Math.sin(w) + Math.sin(w) * e, q * (1 - Math.cos(w)) + Math.cos(w) * e); } return l; };
      const arms = o.a.map(a => ({ ...a, th: Math.atan2(a.z, a.x), touch: Math.atan2(q * (1 - Math.cos(W)), U - q * Math.sin(W)) })), n = arms.length, corners = [];
      const paint = (a, b, w, y = .014) => { const l = dist(a, b); if (l < .05) return; const m = Math.max(1, Math.ceil(l / .9)), sx = -(b[1] - a[1]) / l * w / 2, sz = (b[0] - a[0]) / l * w / 2, f = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < m; i++) { const p = f(i / m), r = f((i + 1) / m); M.quad(P([p[0] - sx, p[1] - sz], y), P([p[0] + sx, p[1] + sz], y), P([r[0] + sx, r[1] + sz], y), P([r[0] - sx, r[1] - sz], y), [0, 0], [1, 0], [1, 1], [0, 1], white); } };
      for (let i = 0; i < n; i++) { const a = arms[i], b = arms[(i + 1) % n], out = half(a, 1, 2.95), inn = half(b, -1, 2.95).reverse(); let t0 = a.th + a.touch, t1 = b.th - b.touch; while (t1 < t0 - 1.2) t1 += 2 * Math.PI;
        corners.push(t1 > t0 + .05 ? [...out, ...arc(R + 2.95, t0, t1).slice(1, -1), ...inn] : join(fine(out), fine(inn), 4)); for (const s of [1, -1]) { const E = half(a, s, 2.95), C = half(a, s, 0).map(p => { const u = (p[0] - o.x) * a.x + (p[1] - o.z) * a.z; return [o.x + a.x * u, o.z + a.z * u]; }); strip(E, C); } yield; }
      // kerbs all round, with a footway in the town
      for (const line of corners) { const w = o.k ? 1.7 : .13, k1 = shift(line, -.13), out = shift(line, -w - .001); let v = 0; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], l = dist(a, b); if (l < .02) continue; M.quad(P(a, -.15), P(b, -.15), P(b, .1), P(a, .1), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); M.quad(P(a, .1), P(b, .1), P(k1[i + 1], .1), P(k1[i], .1), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); if (o.k) M.quad(P(k1[i], .1), P(k1[i + 1], .1), P(out[i + 1], .13), P(out[i], .13), [v, 0], [v + l, 0], [v + l, 1.6], [v, 1.6], slab); M.quad(P(out[i], .1), P(out[i + 1], .1), P(out[i + 1], -.6), P(out[i], -.6), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); v += l; } yield; }
      // between the halves of a road: a kerbed island, and before it paint; at the ring the give way line across the half that comes in
      for (const a of arms) {
        const L = half(a, 1, -1.5), Rr = half(a, -1, -1.5), ok = L.map((p, i) => { const g = (p[0] - Rr[i][0]) * -a.z + (p[1] - Rr[i][1]) * a.x, d = Math.hypot(p[0] - o.x, p[1] - o.z); return g > .5 && d > R + 3.7; }); const A = L.filter((_, i) => ok[i]), B = Rr.filter((_, i) => ok[i]);
        if (A.length > 1) { const k = A.length - 1; for (let i = 0; i < k; i++) { M.quad(P(A[i], .12), P(A[i + 1], .12), P(B[i + 1], .12), P(B[i], .12), [0, 0], [1, 0], [1, 1], [0, 1], slab); for (const X of [A, B]) M.quad(P(X[i], -.05), P(X[i + 1], -.05), P(X[i + 1], .12), P(X[i], .12), [0, 0], [1, 0], [1, .2], [0, .2], kerb); } for (const i of [0, k]) M.quad(P(A[i], -.05), P(B[i], -.05), P(B[i], .12), P(A[i], .12), [0, 0], [1, 0], [1, .2], [0, .2], kerb);
          const m = [(A[k][0] + B[k][0]) / 2, (A[k][1] + B[k][1]) / 2], p = [m[0] + a.x * .8, m[1] + a.z * .8]; kit.post(M, [p[0], 0, p[1]], high(...p), high(...p) + .95, .13, white); }
        for (let u = a.d; u > U + 1; u -= 6) paint([o.x + a.x * u, o.z + a.z * u], [o.x + a.x * Math.max(U, u - 4), o.z + a.z * Math.max(U, u - 4)], .1);
        // those who come in keep left, which is the side the angles shrink to
        for (const r of [R + 3.25, R + 3.57]) { const e0 = half(a, -1, 2.6), e1 = half(a, -1, -1.4), cut = E => { for (let i = 1; i < E.length; i++) if (Math.hypot(E[i][0] - o.x, E[i][1] - o.z) < r) return Math.atan2(E[i][1] - o.z, E[i][0] - o.x); return Math.atan2(E[E.length - 1][1] - o.z, E[E.length - 1][0] - o.x); }; let t0 = cut(e0), t1 = cut(e1); while (t1 < t0) t1 += 2 * Math.PI; if (t1 - t0 > 2) continue; for (let t = t0; t < t1 - .5 / r; t += .9 / r) paint(pol(r, t), pol(r, Math.min(t1, t + .6 / r)), .2); } }
      // the middle: a kerb, grass that rises a little, and black and white boards that face each road
      const K1 = arc(ri, 0, 2 * Math.PI), K2 = K1.map(p => [o.x + (p[0] - o.x) * (1 - .15 / ri), o.z + (p[1] - o.z) * (1 - .15 / ri)]); for (let i = 0; i < K1.length - 1; i++) { M.quad(P(K1[i], -.1), P(K1[i + 1], -.1), P(K1[i + 1], .13), P(K1[i], .13), [i, 0], [i + 1, 0], [i + 1, .2], [i, .2], kerb); M.quad(P(K1[i], .13), P(K1[i + 1], .13), P(K2[i + 1], .13), P(K2[i], .13), [i, 0], [i + 1, 0], [i + 1, .2], [i, .2], kerb); }
      { const rise = Math.min(.9, R * .045), rr = [ri - .13, ri * .8, ri * .5, ri * .2, .01], base = V.length / 3; rr.forEach((r, k) => { for (let i = 0; i <= N; i++) put(pol(r, i / N * 2 * Math.PI), 1, .10 + rise * (1 - (r / ri) ** 2)); }); for (let k = 0; k < rr.length - 1; k++) for (let i = 0; i < N; i++) { const a = base + k * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b + 1, a, b + 1, b); } }
      for (const a of arms) { const t = a.th - .28, p = pol(ri - 1.3, t), y = high(...p) + .35, n = [Math.cos(t), Math.sin(t)], s = [-n[1], n[0]], X = (u, h, d) => [p[0] + s[0] * u + n[0] * d, y + h, p[1] + s[1] * u + n[1] * d], bk = [4, .35, 1, 1]; M.quad(X(-1, 0, 0), X(1, 0, 0), X(1, .6, 0), X(-1, .6, 0), [0, 0], [1, 0], [1, 1], [0, 1], bk); M.quad(X(-1, 0, -.04), X(1, 0, -.04), X(1, .6, -.04), X(-1, .6, -.04), [0, 0], [1, 0], [1, 1], [0, 1], bk); // the arrows point the way the traffic goes: to its left
        for (const u of [-.72, -.08, .56]) { M.quad(X(u, .05, .015), X(u + .22, .05, .015), X(u + .44 - .02, .3, .015), X(u + .2, .3, .015), [0, 0], [1, 0], [1, 1], [0, 1], white); M.quad(X(u + .2, .3, .015), X(u + .42, .3, .015), X(u + .22, .55, .015), X(u, .55, .015), [0, 0], [1, 0], [1, 1], [0, 1], white); } for (const u of [-.8, .8]) { const e = X(u, 0, -.06); kit.post(M, [e[0], 0, e[2]], y - .8, y + .55, .035, bk); } }
      yield; const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', V, 3], ['uv', T, 2], ['info', F, 4], ['more', Q, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); g.setIndex(I); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
      const G = new THREE.Group(), t = new THREE.Mesh(g, route.roadMat); t.renderOrder = 1.1; G.add(t, new THREE.Mesh(M.geo(), kit.hm)); return G; } });
  }
}
