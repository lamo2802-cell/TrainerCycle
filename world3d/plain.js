// What stands out on the flat land: the round towers of the old wind pumps with their water tanks, the walls of Alcúdia
// and the big town churches. Where they stand comes from the map; whether a mill has kept its wheel is made up.
import * as THREE from './lib/three.module.min.js';
import { Mesher } from './stream.js';
import { C, O, KERB, tube, block, palm } from './town.js';

const RUST = C(.21, .105, .055), WOOD = C(.17, .12, .08), DARK = [9, .012, .018, .010], MARES = [1, .9, 99, 99];

function mill(kind) { // kind 0: with its wheel and tail, 1: only the axle is left, 2: whitewashed, wheel painted
  const M = new Mesher(4), wall = [1, kind === 2 ? -.2 : kind ? .78 : .93, 99, 99], n = 22, H = 7.2, ring = (r, y) => { const q = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.2832; q.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return q; }, skin = (a, b, y0, y1, e) => M.skin([a, b], [a, b].map((_, j) => a.map((_, k) => [k / n * 18, j ? y1 : y0])), e);
  skin(ring(3.05, -1), ring(2.8, H), -1, H, wall); skin(ring(2.95, H - .28), ring(2.95, H), 0, .28, wall); skin(ring(2.8, H - .28), ring(2.95, H - .28), 0, .2, wall); skin(ring(2.95, H), ring(2.62, H + .02), 0, .3, wall); skin(ring(2.62, H - .25), ring(2.62, H + .02), 0, .3, wall);
  for (let k = 0; k < n; k++) { const a = ring(2.62, H - .25); M.tri([0, H - .25, 0], a[k], a[k + 1], O, O, O, [3, .3, 0, 0]); }
  for (const [a, y, w, h] of [[.4, 0, .5, 2.05], [2.6, 3.6, .3, .9], [4.7, 3.9, .3, .9]]) { const r = 3.05 - .25 * (y + 1) / 8.2 + .05, c = Math.cos(a), s = Math.sin(a), p = (u, v) => { const q = r - (v - y) * .034; return [c * q - s * u, v, s * q + c * u]; }; M.quad(p(-w - .12, y), p(w + .12, y), p(w + .12, y + h + .16), p(-w - .12, y + h + .16), O, O, O, O, C(.42, .35, .24)); const q = (u, v) => { const t = p(u, v); return [t[0] + c * .02, t[1], t[2] + s * .02]; }; M.quad(q(-w, y), q(w, y), q(w, y + h), q(-w, y + h), O, O, O, O, y ? DARK : kind === 2 ? C(.05, .16, .12) : WOOD); }
  for (const [x, z] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) tube(M, [[x * 1.7, H - .2, z * 1.7], [x * .5, H + 2.7, z * .5]], [.06, .05], RUST, 5); tube(M, [[0, H + 2.7, -1.6], [0, H + 2.7, 1.2]], [.09, .09], RUST, 6);
  if (kind !== 1) { // the wheel: many thin blades between two hoops, like a flower
    const y = H + 2.7, z = -1.65, N = 24, R = 2.75, P = (r, a, d = 0) => [Math.cos(a) * r, y + Math.sin(a) * r, z + d], paint = kind === 2 ? [C(.62, .61, .57), C(.05, .20, .34)] : [C(.52, .50, .45), C(.40, .28, .19)];
    for (let k = 0; k < N; k++) { const a = k / N * 6.2832, w = 6.2832 / N; M.quad(P(1.05, a, .10), P(1.05, a + w * .72, -.04), P(R, a + w * .74, -.10), P(R, a, .16), O, O, O, O, paint[k % 6 ? 0 : 1]); if (k % 4 === 0) tube(M, [P(0, a), P(R + .02, a, .05)], [.045, .03], RUST, 4); }
    for (const r of [1.05, R]) { const q = []; for (let k = 0; k <= 32; k++) q.push(P(r, k / 32 * 6.2832, .04)); tube(M, q, q.map(() => .028), RUST, 4); }
    tube(M, [[0, y, 1.2], [0, y, 3.4]], [.05, .04], RUST, 5); for (let k = 0; k < 4; k++) M.quad([0, y - .3 - k * .16, 2.4 + k * .5], [0, y - .3 - (k + 1) * .16, 2.9 + k * .5], [0, y + .3 + (k + 1) * .16, 2.9 + k * .5], [0, y + .3 + k * .16, 2.4 + k * .5], O, O, O, O, k % 2 ? paint[1] : paint[0]);
  } return M.geo();
}

export function makePlain(world, kit, data, town) {
  const { stream, land } = world, { solid, flat, hm, sm, rnd, box, boxOf } = kit, H = (x, z) => land.height(x, z), low = world.q.level === 0, { strew, inside } = town;
  const pairs = p => { const c = []; for (let i = 0; i < p.length; i += 2) c.push([p[i], p[i + 1]]); return c; }, mid = c => [c.reduce((a, q) => a + q[0], 0) / c.length, c.reduce((a, q) => a + q[1], 0) / c.length], way = c => Math.sign(c.reduce((a, q, i) => { const b = c[(i + 1) % c.length]; return a + q[0] * b[1] - b[0] * q[1]; }, 0)) || 1;
  const lid = (M, c, y, e) => { for (const f of THREE.ShapeUtils.triangulateShape(c.map(q => new THREE.Vector2(...q)), [])) M.tri(...f.map(i => [c[i][0], y, c[i][1]]), ...f.map(i => c[i]), e); };

  world.grown = data.grove; const mills = [[], [], []]; for (const m of data.mill || []) { const r = rnd(m[0], m[1]); mills[r < .42 ? 0 : r < .74 ? 1 : 2].push(m); }
  mills.forEach((l, k) => strew('mill' + k, () => mill(k), l, low ? 1100 : 2200, ([x, z, r]) => [x, H(x, z), z, r / 2.95, .6 + rnd(z, x) * .8]));

  // ---- the stone tanks they filled, still used to water the fields
  for (const p of data.tank || []) { const c = pairs(p), [x, z] = mid(c); stream.add({ x, z, r: 520, ground: 1, into: solid, *make() {
    const M = new Mesher(4), o = -way(c), g = Math.min(...c.map(q => H(...q))), y = Math.min(g + 2.2, Math.max(...c.map(q => H(...q)))) + (rnd(x, z) < .5 ? .9 : 1.3), e = [1, .72 + .25 * rnd(z, x), 99, 99], n = c.length;
    const inn = c.map((q, i) => { const a = c[(i + n - 1) % n], b = c[(i + 1) % n], u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, nx = -(u[1] / lu + v[1] / lv), nz = u[0] / lu + v[0] / lv, l = Math.max(.6, nx * nx + nz * nz); return [q[0] - nx * o * .7 / l, q[1] - nz * o * .7 / l]; });
    c.forEach((a, i) => { const j = (i + 1) % n, b = c[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]), A = inn[i], B = inn[j]; M.quad([a[0], g - .6, a[1]], [b[0], g - .6, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], [0, 0], [L, 0], [L, y - g + .6], [0, y - g + .6], e); M.quad([a[0], y, a[1]], [b[0], y, b[1]], [B[0], y, B[1]], [A[0], y, A[1]], [0, 0], [L, 0], [L, .35], [0, .35], KERB); M.quad([A[0], y - .5, A[1]], [B[0], y - .5, B[1]], [B[0], y, B[1]], [A[0], y, A[1]], [0, 0], [L, 0], [L, .5], [0, .5], e); });
    lid(M, inn, y - .32, DARK); return new THREE.Mesh(M.geo(), hm); } }); }

  // ---- town walls and gates, with their battlements
  const teeth = (M, a, b, y, off, t) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return; const F = { x: (b[0] - a[0]) / L, z: (b[1] - a[1]) / L }, u = a[0] * F.x + a[1] * F.z, v = -a[0] * F.z + a[1] * F.x + off, n = Math.max(1, Math.round(L / 1.9)); for (let k = 0; k < n; k++) { const m = u + (k + .5) * L / n; box(M, F, m - .55, m + .55, v - t / 2, v + t / 2, y, y + 1.05, MARES); } };
  for (const [k, p] of data.city || []) { const c = pairs(p), [x, z] = mid(c), far = Math.max(...c.map(q => Math.hypot(q[0] - x, q[1] - z))); stream.add({ x, z, r: 1500 + far, ground: 1, into: solid, *make() {
    const M = new Mesher(4), closed = k > 0, n = c.length, o = -way(c), top = k === 2 ? 9.4 : 6.2, G = q => H(q[0], q[1]), lo = Math.min(...c.map(G)), Y = q => closed && far < 40 ? lo + top : G(q) + top;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = c[i], b = c[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .3) continue; const m = Math.max(1, Math.round(L / 24)), F = { x: (b[0] - a[0]) / L, z: (b[1] - a[1]) / L };
      for (let j = 0; j < m; j++) { const s = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], A = s(j / m), B = s((j + 1) / m), y = Math.max(Y(A), Y(B)), g = Math.min(G(A), G(B)) - 1, l = L / m, u = j * l;
        if (closed) { M.quad([A[0], g, A[1]], [B[0], g, B[1]], [B[0], y, B[1]], [A[0], y, A[1]], [u, 0], [u + l, 0], [u + l, y - g], [u, y - g], MARES); teeth(M, A, B, y, -o * .3, .55); }
        else { const U = A[0] * F.x + A[1] * F.z, v = -A[0] * F.z + A[1] * F.x; box(M, F, U - .3, U + l + .3, v - .85, v + .85, g, y, MARES); teeth(M, A, B, y, .55, .5); } }
      yield; }
    if (closed) lid(M, c, far < 40 ? lo + top : Math.min(...c.map(Y)), [3, .3, 0, 0]);
    if (k === 2) { // the way through, on both sides, between the two towers
      const B = boxOf(c), F = B, um = (B.u0 + B.u1) / 2, P = (u, v, y) => [F.x * u - F.z * v, y, F.z * u + F.x * v]; let hit = []; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n], u0 = a[0] * F.x + a[1] * F.z, u1 = b[0] * F.x + b[1] * F.z, v0 = -a[0] * F.z + a[1] * F.x, v1 = -b[0] * F.z + b[1] * F.x; if ((u0 - um) * (u1 - um) < 0 && Math.abs(u1 - u0) > 3) hit.push([(v0 + v1) / 2, 0]); }
      hit.sort((a, b) => a[0] - b[0]); hit.forEach(([v], i) => { const s = i ? 1 : -1, V = v + s * .05, g = lo - .2, w = 1.7, N = 10; for (const [r, d, e] of [[w + .35, 0, C(.40, .33, .22)], [w, .03, C(.02, .018, .015)]]) { const y = g + 3; M.quad(P(um - r, V + d * s, g), P(um + r, V + d * s, g), P(um + r, V + d * s, y), P(um - r, V + d * s, y), O, O, O, O, e); for (let k = 0; k < N; k++) { const a = k / N * Math.PI, b = (k + 1) / N * Math.PI; M.tri(P(um, V + d * s, y), P(um + Math.cos(a) * r, V + d * s, y + Math.sin(a) * r), P(um + Math.cos(b) * r, V + d * s, y + Math.sin(b) * r), O, O, O, e); } } });
    }
    return new THREE.Mesh(M.geo(), hm); } }); }

  // ---- towers against pirates: the round watchtowers on the cliffs (1) and the square ones in the villages (2); turn: which way the door or a wall looks
  for (const [X, Z, kind, w, h, turn] of data.fort || []) stream.add({ x: X, z: Z, r: 2600, ground: 1, into: solid, *make() {
    let x = X, z = Z; if (kind === 1) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (H(X + i * 2, Z + j * 2) > H(x, z) + .3) { x = X + i * 2; z = Z + j * 2; } // it stands on the top of its rock
    const M = new Mesher(4), low = kind === 1 ? Math.min(...[0, 1, 2, 3, 4, 5].map(k => H(x + Math.cos(k) * w, z + Math.sin(k) * w))) - 1 : 0, g = H(x, z) - (kind === 1 ? .6 : 0), wall = [1, .97, 99, 99];
    if (kind === 1) {
      const n = 28, ring = (r, y) => Array.from({ length: n + 1 }, (_, k) => { const a = k / n * 6.2832; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }), skin = (r0, y0, r1, y1) => M.skin([ring(r0, y0), ring(r1, y1)], [y0, y1].map(y => Array.from({ length: n + 1 }, (_, k) => [k / n * w * 6.28, y - g])), wall);
      skin(w * 1.16, Math.min(low, g - 1), w * 1.14, g); skin(w * 1.14, g, w, g + h - 1); skin(w + .16, g + h - 1.25, w + .16, g + h - 1); skin(w, g + h - 1, w - .03, g + h); skin(w - .03, g + h, w - .5, g + h); skin(w - .5, g + h - .95, w - .5, g + h); // it leans in a little; a ledge below the parapet
      for (const a of ring(w - .5, g + h - .95).map((q, k, l) => [q, l[k + 1]])) if (a[1]) M.tri([x, g + h - .95, z], a[0], a[1], O, O, O, [3, .3, 0, 0]);
      const c = turn, T = (s, u, y) => { const r = w * (1.16 - .16 * Math.min(1, (y - g + 2.5) / (h + 1.5))) + .04, a = c + s; return [x + Math.cos(a) * r - Math.sin(a) * u, y, z + Math.sin(a) * r + Math.cos(a) * u]; };
      for (const [s, u, y, k] of [[0, .42, g + 2.7, 1.75], [2.1, .2, g + 3.6, .6], [4.1, .2, g + 3.6, .6]]) { M.quad(T(s, -u - .16, y - .1), T(s, u + .16, y - .1), T(s, u + .16, y + k + .2), T(s, -u - .16, y + k + .2), O, O, O, O, C(.42, .36, .26)); const e = p => [p[0] + Math.cos(c + s) * .03, p[1], p[2] + Math.sin(c + s) * .03]; M.quad(e(T(s, -u, y)), e(T(s, u, y)), e(T(s, u, y + k)), e(T(s, -u, y + k)), O, O, O, O, DARK); } // the door was out of reach
      const foot = T(0, 0, g), dx = Math.cos(c), dz = Math.sin(c); for (const u of [-.28, .28]) tube(M, [[foot[0] + dx * 1.25 - dz * u, H(foot[0] + dx * 1.25, foot[2] + dz * 1.25) - .1, foot[2] + dz * 1.25 + dx * u], [foot[0] - dx * .1 - dz * u, g + 3.2, foot[2] - dz * .1 + dx * u]], [.035, .035], DARK, 5); for (let k = 1; k < 9; k++) { const t = k / 9, q = u => [foot[0] + dx * (1.25 - 1.32 * t) - dz * u, g + 2.85 * t, foot[2] + dz * (1.25 - 1.32 * t) + dx * u]; tube(M, [q(-.28), q(.28)], [.022, .022], DARK, 4); }
    } else {
      const F = { x: Math.cos(turn), z: Math.sin(turn) }, u = x * F.x + z * F.z, v = -x * F.z + z * F.x, q = w / 2, y = g + h, P = (a, b, c) => [F.x * a - F.z * b, c, F.z * a + F.x * b]; box(M, F, u - q, u + q, v - q, v + q, g - 2, y, wall); box(M, F, u - q - .14, u + q + .14, v - q - .14, v + q + .14, y - .5, y - .2, MARES);
      for (const s of [-1, 1]) { for (const k of [-1, 0, 1]) { box(M, F, u + k * (q - .55) - .5, u + k * (q - .55) + .5, v + s * (q - .25) - .25, v + s * (q - .25) + .25, y, y + .95, wall); if (!k) box(M, F, u + s * (q - .25) - .25, u + s * (q - .25) + .25, v - .5, v + .5, y, y + .95, wall); } const e = q + .04; for (const f of [.42, .72]) { const a = g + h * f; M.quad(P(u + s * e, v - .4, a), P(u + s * e, v + .4, a), P(u + s * e, v + .4, a + 1.2), P(u + s * e, v - .4, a + 1.2), O, O, O, O, DARK); M.quad(P(u - .4, v + s * e, a), P(u + .4, v + s * e, a), P(u + .4, v + s * e, a + 1.2), P(u - .4, v + s * e, a + 1.2), O, O, O, O, DARK); } }
    }
    return new THREE.Mesh(M.geo(), hm); } });

  // ---- big churches: a high nave over the side chapels, and the bell tower where the photos show it
  for (const [, kind, p] of data.b) { if (kind !== 2 && kind !== 9) continue; const c = pairs(p), B = boxOf(c); if (!B || B.area < 700 && kind === 2) continue; const [x, z] = mid(c), own = kind === 9 && TOWERS.find(t => Math.hypot(t[0] - x, t[1] - z) < 40); stream.add({ x, z, r: 2600, ground: 1, into: solid, *make() {
    const M = new Mesher(4), g = Math.min(...c.map(q => H(...q))), m = (B.v0 + B.v1) / 2, w = (B.v1 - B.v0) * (own?.[6] ? .505 : .27), in_ = own?.[6] ? 0 : 1.5, u0 = B.u0 + in_, u1 = B.u1 - in_, y = g + (own?.[5] || 14.5), rise = w * .42, P = (u, v, h) => [B.x * u - B.z * v, h, B.z * u + B.x * v], sl = Math.hypot(w, rise) + .5, L = u1 - u0, tile = [2, .45, 0, 0], sd = -1;
    for (const s of [-1, 1]) { M.quad(P(u0, m + s * w, g), P(u1, m + s * w, g), P(u1, m + s * w, y), P(u0, m + s * w, y), [0, 0], [L, 0], [L, y - g], [0, y - g], MARES); M.quad(P(u0 - .4, m + s * (w + .5), y - .2), P(u1 + .4, m + s * (w + .5), y - .2), P(u1 + .4, m, y + rise), P(u0 - .4, m, y + rise), [0, sl], [L, sl], [L, 0], [0, 0], tile);
      const n = Math.max(3, Math.round(L / 7)); for (let k = 0; k <= n; k++) { const u = u0 + L * k / n, a = m + s * w, b = a + s * 1.5; box(M, B, u - .45, u + .45, Math.min(a, b), Math.max(a, b), g, y - 2.4, MARES); if (k < n) { const q = u + L / n / 2, V = a + s * .04; M.quad(P(q - .55, V, y - 5.2), P(q + .55, V, y - 5.2), P(q + .55, V, y - 2.4), P(q - .55, V, y - 2.4), O, O, O, O, DARK); } } }
    for (const [u, s] of [[u0, -1], [u1, 1]]) { M.quad(P(u, m - w, g), P(u, m + w, g), P(u, m + w, y), P(u, m - w, y), [0, 0], [2 * w, 0], [2 * w, y - g], [0, y - g], MARES); M.tri(P(u, m - w, y), P(u, m + w, y), P(u, m, y + rise), [0, 0], [2 * w, 0], [w, rise], MARES); for (let k = 0; k < 16; k++) { const a = k / 8 * Math.PI, b = (k + 1) / 8 * Math.PI, V = u + s * .05, r = Math.min(1.7, w * .3), Y = y - 3; M.tri(P(V, m, Y), P(V, m + Math.cos(a) * r, Y + Math.sin(a) * r), P(V, m + Math.cos(b) * r, Y + Math.sin(b) * r), O, O, O, DARK); } } yield;
    for (const [tx, tz, t, h, cap] of TOWERS) { if (!t || Math.hypot(tx - x, tz - z) > 60) continue; const u = tx * B.x + tz * B.z, v = -tx * B.z + tz * B.x, q = t / 2; box(M, B, u - q, u + q, v - q, v + q, g - 1, g + h, MARES); for (const f of [.45, .68, .97]) box(M, B, u - q - .25, u + q + .25, v - q - .25, v + q + .25, g + h * f, g + h * f + .4, MARES);
      for (const f of [.51, .74]) for (const s of [-1, 1]) for (const k of [-.24, .24]) { const a = g + h * f, b = a + h * .15, e = q + .04; M.quad(P(u + s * e, v + k * t - .55, a), P(u + s * e, v + k * t + .55, a), P(u + s * e, v + k * t + .55, b), P(u + s * e, v + k * t - .55, b), O, O, O, O, DARK); M.quad(P(u + k * t - .55, v + s * e, a), P(u + k * t + .55, v + s * e, a), P(u + k * t + .55, v + s * e, b), P(u + k * t - .55, v + s * e, b), O, O, O, O, DARK); }
      const Y = g + h + .4, r = q + .5, c4 = [[-r, -r], [r, -r], [r, r], [-r, r]]; if (cap) for (let k = 0; k < 8; k++) { const a = (k - .5) / 4 * Math.PI, b = (k + .5) / 4 * Math.PI, R = q * 1.02, e = [11, ...(k & 1 ? [.085, .26, .27] : [.10, .30, .30])]; M.quad(P(u + Math.cos(a) * R, v + Math.sin(a) * R, Y), P(u + Math.cos(b) * R, v + Math.sin(b) * R, Y), P(u + Math.cos(b) * R, v + Math.sin(b) * R, Y + 1.6), P(u + Math.cos(a) * R, v + Math.sin(a) * R, Y + 1.6), O, O, O, O, MARES); M.tri(P(u + Math.cos(a) * R, v + Math.sin(a) * R, Y + 1.6), P(u + Math.cos(b) * R, v + Math.sin(b) * R, Y + 1.6), P(u, v, Y + 1.6 + t * cap), O, O, O, e); } // glazed green tiles
      else c4.forEach((a, i) => { const b = c4[(i + 1) % 4]; M.tri(P(u + a[0], v + a[1], Y), P(u + b[0], v + b[1], Y), P(u, v, Y + t * .32), [0, t], [t, t], [t / 2, 0], tile); }); }
    return new THREE.Mesh(M.geo(), hm); } }); }
}
const TOWERS = [[10891, 10629, 8.2, 36], [7961, 6954, 7.4, 27], [6904.3, 21077.2, 9.5, 34], [15508.5, 24132, 8, 24], [14658.8, 14357.5, 7.6, 21], [6400.6, 14654, 6.4, 22], [-1579, 12361, 7, 34], [-2447, 8599, 6, 24], [3067, 6442, 5, 22],
  [-26404, 13631, 6.5, 31, 1.15, 16], [-26084.5, 13532.6, 5, 21, .9, 12], [-24300.4, 9250.4, 7.5, 13, 0, 9],
  [-35734, 16058, 0, 0, 0, 9, 1], [-38481.7, 19761.3, 7, 15, 0, 9, 1], [-43682.5, 28193.5, 4.6, 24, 0, 17, 1],
  [-19763.5, 15112, 4, 21, 0, 14, 1], [-12077, 14083, 5.5, 26, 0, 15, 1], [-14599, 10876, 2.6, 11, 0, 8, 1], [-5388, 12612, 5, 24, 0, 13],
  [9311, 26152, 4.5, 23, 0, 15, 1], [4411, 29444, 6, 32, 1.2, 17, 1], [-1366, 33971, 3.6, 13, 0, 9, 1], [-364, 33857.6, 3.6, 13, 0, 9, 1], [-170, 34741, 2.4, 11, 0, 8, 1]]; // Muro, Sa Pobla, Sineu, Petra, Santa Margalida, Llubí, Inca, Selva, Campanet, the Charterhouse and the church of Valldemossa, Deià, Banyalbufar (no tower), Estellencs, Andratx, Bunyola, Alaró, Orient, Lloseta: where, how wide, about how high; steepness of a green glazed cap; height of the nave; 1: one roof from wall to wall
