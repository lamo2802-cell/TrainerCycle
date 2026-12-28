// Junctions in Mallorca. The map says which two of the roads that meet are one road: that one runs on with its lines, and
// the others stop or give way to it, whichever way the ride itself goes. The corners are rounded, and the lines, the
// triangle or STOP on the ground and the sign beside them are the Spanish ones.
// data.j, made by source/isl/junc.py and junc2.py: [x, z, the road that goes first, half its width, 1: it is painted,
// the tarmac and the unpaved corners as [1: unpaved, plan], the line round each corner, marks], and a mark is
// [1 give way, 2 stop, 3 lights, the line from the middle of the road to its edge x, z, x, z, the way out x, z,
// 1: with a line down the middle, the sign x, z, class of the road]
import * as THREE from './lib/three.module.min.js';
import { Mesher } from './stream.js';

const CELL = 32, WHITE = [11, .62, .61, .57], STEEL = [4, .85, 1, 1], BLACK = [4, .35, 1, 1], O = [0, 0];
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
// the nearest spot on a line [x, z, x, z ...]: how far, and the way the line goes there
const along = (L, x, z) => { let d = 1e9, fx = 1, fz = 0; for (let i = 0; i < L.length - 2; i += 2) { const a = L[i + 2] - L[i], b = L[i + 3] - L[i + 1], l = Math.hypot(a, b) || 1, t = Math.max(0, Math.min(1, ((x - L[i]) * a + (z - L[i + 1]) * b) / l / l)), e = Math.hypot(L[i] + a * t - x, L[i + 1] + b * t - z); if (e < d) { d = e; fx = a / l; fz = b / l; } } return { d, fx, fz }; };

// every junction so far, found by where it is. A ride that turns off brings more of them
class Junctions {
  constructor() { this.cells = new Map(); this.had = new Set(); }
  add(list) { return (list || []).filter(j => { const k = j[0] + '_' + j[1]; if (this.had.has(k)) return false; this.had.add(k); const a = Math.floor(j[0] / CELL), b = Math.floor(j[1] / CELL); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const c = (a + u) + '_' + (b + v); if (!this.cells.has(c)) this.cells.set(c, []); this.cells.get(c).push(j); } return true; }); }
  near(x, z) { return this.cells.get(Math.floor(x / CELL) + '_' + Math.floor(z / CELL)) || []; }
  // the paint of a road that goes [fx, fz] through this spot, hw to each side: 1 the middle, 2 and 4 the left and right edge;
  // through: 8 and 16 where that edge is a broken line, because a road comes out there
  paint(x, z, fx, fz, hw) {
    let on = 7; for (const j of this.near(x, z)) { if (Math.hypot(j[0] - x, j[1] - z) > 30) continue; const a = along(j[2], x, z), first = a.d < 1.3 && Math.abs(a.fx * fx + a.fz * fz) > .95; if (!first && a.d < j[3] + .7) on &= ~1;
      for (const [s, bit] of [[-1, 2], [1, 4]]) { const p = w => [x - fz * w * s, z + fx * w * s], q = p(hw + .5), open = j[5].some(o => inside(o[1], ...q)); if (open) on |= bit * 4; if (!first && (open || along(j[2], ...p(hw - .3)).d < j[3] - .1)) on &= ~bit; } }
    return on; }
  // is this spot on the tarmac of a junction?
  on(x, z) { return this.near(x, z).some(j => inside(j[5][0][1], x, z)); }
}

// opens the edge lines of a ride's road where other roads join it: route.open 1: a broken line, 2: none; route.uncut: no line in the middle
export function openRoad(world, route, fresh) {
  const J = world.junctions ||= new Junctions(), list = J.add(fresh), mid = route.unmid = new Uint8Array(route.n), open = route.open;
  for (let i = 0; i < route.n; i++) { const p = route.p[i], f = route.f[i]; if (!J.near(p[0], p[2]).length) continue; const q = J.paint(p[0], p[2], f[0], f[1], 2.9); if (!(q & 1)) mid[i] = 1; [2, 4].forEach((b, k) => { if (!(q & b)) open[i * 2 + k] = 2; else if (q & b * 4) open[i * 2 + k] = Math.max(1, open[i * 2 + k]); }); }
  return list;
}

const LETTERS = { S: [[1, .85], [.75, 1], [.25, 1], [0, .85], [0, .62], [1, .4], [1, .15], [.75, 0], [.25, 0], [0, .15]], T: [[0, 1], [1, 1], null, [.5, 1], [.5, 0]], O: [[.25, 0], [0, .15], [0, .85], [.25, 1], [.75, 1], [1, .85], [1, .15], [.75, 0], [.25, 0]], P: [[0, 0], [0, 1], [.75, 1], [1, .85], [1, .6], [.75, .45], [0, .45]] };
let face = null; // both signs in one picture
function signs(kit) { if (face) return face; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), poly = (n, X, Y, r, a, col) => { x.fillStyle = col; x.beginPath(); for (let k = 0; k < n; k++) x.lineTo(X + Math.cos(a + k / n * 6.28319) * r, Y + Math.sin(a + k / n * 6.28319) * r); x.fill(); };
  x.lineJoin = 'round'; const tri = (r, col, w) => { x.fillStyle = x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let k = 0; k < 3; k++) x.lineTo(128 + Math.cos(Math.PI / 2 + k * 2.0944) * r, 92 + Math.sin(Math.PI / 2 + k * 2.0944) * r); x.closePath(); x.fill(); x.stroke(); }; tri(118, '#c4161c', 26); tri(80, '#f6f5f0', 8);
  poly(8, 384, 128, 126, .3927, '#f6f5f0'); poly(8, 384, 128, 117, .3927, '#c4161c'); x.fillStyle = '#f6f5f0'; x.font = '700 92px "Arial Narrow", Oswald, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('STOP', 384, 134, 196);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return face = kit.boardMat(t); }

export function makeJunctions(world, kit, list, paint) {
  const { stream, land } = world, H = (x, z) => land.height(x, z), low = world.q.level === 0; if (!list.length) return; const board = signs(kit);
  // the ground at a junction: the road of a ride where there is one, the land away from it
  const cell = 16, index = r => { if (r.byCell) return r.byCell; const m = r.byCell = new Map(); r.p.forEach((p, i) => { const k = Math.floor(p[0] / cell) + '_' + Math.floor(p[2] / cell); if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); return m; };
  const road = (x, z) => { let d = 64, y = 0; for (const r of world.routes) { const m = index(r), a = Math.floor(x / cell), b = Math.floor(z / cell); let e = d, n = -1; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const i of m.get((a + u) + '_' + (b + v)) || []) { const p = r.p[i], q = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (q < e) { e = q; n = i; } } if (n < 0) continue; const p = r.p[n], f = r.f[n], t = (x - p[0]) * f[0] + (z - p[2]) * f[1], o = r.p[Math.max(0, Math.min(r.n - 1, n + Math.sign(t)))]; d = e; y = p[1] + (o[1] - p[1]) * Math.min(1, Math.abs(t) / r.step); } return [Math.sqrt(d), y]; };
  const ground = (x, z) => Math.max(H(x, z), H(x - .6, z), H(x + .6, z), H(x, z - .6), H(x, z + .6)) + .05, away = (d, y, h) => { const t = (d - 2.9) / 3.6, k = t * t * (3 - 2 * t); return Math.max(h, y + .035 + (h - y - .035) * k); };
  const high = (x, z) => { const [d, y] = road(x, z), h = ground(x, z); return d < 2.9 ? y + .09 - d * .0155 : d > 6.5 ? h : away(d, y, h); }; // for paint
  const under = (x, z) => { const [d, y] = road(x, z), h = ground(x, z); return d < 2.6 ? y - .03 : d > 6.5 ? h : away(Math.max(2.9, d), y, h); }; // the tarmac: under that of a ride
  for (const j of list) { const [X, Z, first, half, painted, corners, rounds, marks] = j; stream.add({ x: X, z: Z, r: low ? 380 : 560, ground: 1, roads: 1, into: kit.flat, *make() {
    const G = new THREE.Group(), T = new Mesher(4), W = new Mesher(4), P = (x, z, u = 0) => [x, high(x, z) + u, z];
    for (const [soil, c] of corners) { const V = []; for (let i = 0; i < c.length; i += 2) V.push(new THREE.Vector2(c[i], c[i + 1])); const cut = (a, b, d) => { const q = [[a, b, d], [b, d, a], [d, a, b]], l = q.map(([u, v]) => u.distanceTo(v)), k = l.indexOf(Math.max(...l)); if (l[k] < 1.9) { T.tri(...[a, b, d].map(p => [p.x, under(p.x, p.y), p.y]), O, O, O, [soil, 0, 99, 0]); return; } const [u, v, w] = q[k], m = u.clone().add(v).multiplyScalar(.5); cut(u, m, w); cut(m, v, w); }; // small enough to follow the ground
      for (const t of THREE.ShapeUtils.triangulateShape(V, [])) { const [a, b, d] = t.map(i => V[i]); (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) < 0 ? cut(a, b, d) : cut(a, d, b); } yield; }
    yield;
    const line = (a, b, w, on = 0, off = 0) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .04) return; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, step = on || Math.min(l, 1.2), n = on ? Math.max(1, Math.round((l + off) / (on + off))) : Math.ceil(l / step), pitch = on ? (l + off) / n : l / n, len = on ? pitch - off : pitch; for (let k = 0; k < n; k++) { const s = k * pitch, q = (t, v) => P(a[0] + ux * t - uz * v, a[1] + uz * t + ux * v, .022); W.quad(q(s, -w / 2), q(s, w / 2), q(s + len, w / 2), q(s + len, -w / 2), O, O, O, O, WHITE); } };
    const path = (l, w) => { for (let i = 0; i < l.length - 2; i += 2) line([l[i], l[i + 1]], [l[i + 2], l[i + 3]], w); };
    for (const [kind, x0, z0, x1, z1, ux, uz, mid, , , cl] of marks) {
      const rx = uz, rz = -ux, L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, at = (u, v) => [cx + ux * u + rx * v, cz + uz * u + rz * v]; // u: back along the road, v: to the right of those who come
      const o = kind === 1 ? .2 : .25, a = [x0 + ux * o, z0 + uz * o], b = [x1 + ux * o, z1 + uz * o]; if (kind === 1) line(a, b, .38, .6, .35); else line(a, b, .42);
      if (mid && painted) line([x0 + ux * .5 - rx * .1, z0 + uz * .5 - rz * .1], [x0 + ux * 8 - rx * .1, z0 + uz * 8 - rz * .1], .1);
      if (L > 1.7 && cl < 6) { if (kind === 1) { const t = [at(5.6, 0), at(2.6, -.6), at(2.6, .6)]; for (let k = 0; k < 3; k++) line(t[k], t[(k + 1) % 3], .17); }
        if (kind === 2) [...'STOP'].forEach((c, i) => { let was = null; for (const p of LETTERS[c]) { if (!p) { was = null; continue; } const q = at(1.9 + (1 - p[1]) * 1.9, -.99 + i * .55 + p[0] * .33); if (was) line(was, q, .11); was = q; } }); }
    }
    // the first road's own lines, where the tarmac of a ride that turns here lies over them
    if (painted) for (let i = 0, s = 0; i < first.length - 2; i += 2) { const dx = first[i + 2] - first[i], dz = first[i + 3] - first[i + 1], l = Math.hypot(dx, dz), fx = dx / l, fz = dz / l; for (; s < l; s += .9) { const x = first[i] + fx * s, z = first[i + 1] + fz * s; if (road(x, z)[0] > 4.4) continue; const hid = p => { const r = world.routes.some(r => { const m = index(r); let e = 9, f = null; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const n of m.get((Math.floor(p[0] / cell) + u) + '_' + (Math.floor(p[1] / cell) + v)) || []) { const q = Math.hypot(r.p[n][0] - p[0], r.p[n][2] - p[1]); if (q < e) { e = q; f = r.f[n]; } } return f && Math.abs(f[0] * fx + f[1] * fz) > .95 && e < 3.4; }); return r; };
      if (!hid([x, z]) && Math.floor(((x - X) * fx + (z - Z) * fz) / .9 + 400) % 4 < 2) line([x, z], [x + fx * .9, z + fz * .9], .1); for (const sd of [-1, 1]) { const w = (half - .3) * sd, p = [x - fz * w, z + fx * w], q = [x - fz * (half + .5) * sd, z + fx * (half + .5) * sd]; if (!hid(p) && road(...p)[0] < 4.4 && !inside(corners[0][1], ...q)) line(p, [p[0] + fx * .9, p[1] + fz * .9], .1); } } s -= l; yield; }
    for (const r of rounds) path(r, .1);
    if (!T.empty) { const o = new THREE.Mesh(T.geo(), kit.sm); o.renderOrder = .8; G.add(o); } if (!W.empty) { const o = new THREE.Mesh(W.geo(), paint); o.renderOrder = 1.25; G.add(o); }
    return G.children.length ? G : null; } });
    // the signs, and the lights
    if (marks.some(m => m[8])) stream.add({ x: X, z: Z, r: low ? 300 : 460, ground: 1, roads: 1, into: kit.solid, *make() { const G = new THREE.Group(), M = new Mesher(4), B = new Mesher(4); for (const [kind, , , , , ux, uz, , sx, sz] of marks) {
      if (!sx) continue; const rx = uz, rz = -ux, g = Math.max(H(sx, sz), high(sx, sz) - .5) - .06, w = kind === 2 ? .66 : .78, y = g + 1.75, u0 = kind === 2 ? .5 : 0, q = (v, h, k = .04) => [sx + ux * k + rx * v, h, sz + uz * k + rz * v]; kit.post(M, [sx, 0, sz], g - .4, y + (kind === 3 ? 1.1 : w * .8), .032, STEEL);
      if (kind < 3) B.quad(q(-w / 2, y), q(w / 2, y), q(w / 2, y + w), q(-w / 2, y + w), [u0, 1], [u0 + .5, 1], [u0 + .5, 0], [u0, 0], [0, 0, 0, 0]);
      else { const F = { x: ux, z: uz }, u = sx * ux + sz * uz, v = -sx * uz + sz * ux; kit.box(M, F, u - .05, u + .18, v - .16, v + .16, y, y + 1, BLACK); [[0, [11, .02, .5, .14]], [1, [11, .16, .09, .01]], [2, [11, .14, .01, .01]]].forEach(([k, e]) => kit.box(M, F, u + .18, u + .2, v - .1, v + .1, y + .08 + k * .31, y + .28 + k * .31, e)); }
    } if (!M.empty) G.add(new THREE.Mesh(M.geo(), kit.hm)); if (!B.empty) G.add(new THREE.Mesh(B.geo(), board)); return G; } }); }
  world.cars?.keep([], list.map(j => [j[0], j[1], 9]));
}
