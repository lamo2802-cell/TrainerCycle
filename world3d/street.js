// What stands beside the road apart from houses and signs: car parks with cars in them, bus stops, viewpoints, the
// barriers that close the Formentor road to cars in summer, and the lighthouse at the end of it.
import * as THREE from './lib/three.module.min.js';
import { Mesher } from './stream.js';

const WHITE = [4, .05, 1, 1], ORANGE = [4, .15, 1, 1], RED = [4, .25, 1, 1], BLACK = [4, .35, 1, 1], GOLD = [4, .65, 1, 1], WOOD = [4, .75, 1, 1], STEEL = [4, .85, 1, 1], GLASS = [9, 0, 0, 0], STONE = [1, .8, 99, 99], LIME = [1, -.2, 99, 99], PAVE = [5, .5, 1, 1];

// the street file, turned into metres along this ride
// had: what stands there already, from before the rider turned onto this ride
export function readStreet(route, data, had = new Set()) {
  const first = k => !had.has(k) && !!had.add(k), out = { stops: [], lots: [], info: [], bench: [], bins: [], bikes: [] }, speeds = [], cell = new Map(), key = (x, z) => Math.floor(x / 16) + '_' + Math.floor(z / 16);
  route.p.forEach((p, i) => { if (i % 2) return; const k = key(p[0], p[2]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); });
  // nearest point of the road, if there is one within r (up to 32 m)
  const near = out.near = (x, z, r = 32) => { let best = -1, d = r * r; const n = Math.ceil(r / 16), a = Math.floor(x / 16), b = Math.floor(z / 16); for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) for (const i of cell.get((a + u) + '_' + (b + v)) || []) { const p = route.p[i], e = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (e < d) { d = e; best = i; } } if (best < 0) return null; const f = route.f[best], p = route.p[best]; return { s: best * route.step, d: Math.sqrt(d), side: (x - p[0]) * -f[1] + (z - p[2]) * f[0] > 0 ? 1 : -1 }; };
  for (const q of route.parts) for (const [a, b, v] of data[q.id]?.speed || []) { const r = route.span(q, a, b); if (r) speeds.push([...r, v]); }
  for (const id of new Set(route.parts.map(q => q.id))) {
    const o = data[id]; if (!o) continue; const on = s => route.on(id, s);
    for (const [x, z] of o.bus || []) { const q = near(x, z); if (q && !route.again(q.s)) out.stops.push({ s: q.s, d: q.side, x, z }); }
    for (const [s, area, c] of o.park || []) { if (!first('park' + c[0] + ',' + c[1])) continue; const p = []; for (let i = 0; i < c.length; i += 2) p.push([c[i], c[i + 1]]); out.lots.push({ id, line: s, s: on(s), area, p }); }
    for (const k of ['info', 'bench', 'bins', 'bikes']) for (const [x, z] of o[k] || []) if (first(k + x + ',' + z)) out[k].push([x, z]);
  }
  route.speeds = speeds; return out;
}
const WALK = [[[15436, -10695], [15429, -10705], [15422, -10715], [15412, -10711], [15401, -10703], [15398, -10695], [15387, -10694]], [[15422, -10716], [15427, -10721.5], [15434, -10720], [15443, -10721]]]; // the paths at Mirador es Colomer
// the places people walk and park on, where the ground is kept smooth
export function treads(data) {
  const plans = Object.values(data).flatMap(o => (o.park || []).map(l => { const p = []; for (let i = 0; i < l[2].length; i += 2) p.push([l[2][i], l[2][i + 1]]); return [p, 2.6]; })); plans.push([[[24104, -14291], [24118, -14270], [24153, -14283], [24150, -14303], [24126, -14319], [24104, -14304]], 1]);
  for (const w of WALK) for (let i = 1; i < w.length; i++) plans.push([[w[i - 1], w[i]], 3.4]);
  return plans.map(([p, m]) => { const x = p.map(q => q[0]), z = p.map(q => q[1]); return { x0: Math.min(...x) - m, x1: Math.max(...x) + m, z0: Math.min(...z) - m, z1: Math.max(...z) + m, in: (a, b) => depth(p, a, b) > -m }; });
}
// distance to the edge of a plan, more than nothing inside it
function depth(p, x, z) { let d = 1e9, inn = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, (x - a[0] - ex * t) ** 2 + (z - a[1] - ez * t) ** 2); if (a[1] > z !== b[1] > z && x < ex * (z - a[1]) / ez + a[0]) inn = !inn; } return Math.sqrt(d) * (inn ? 1 : -1); }

export function makeStreet(world, kit, street) {
  const { route, stream, land } = world, { box, post, car, boxOf, rnd, solid, flat, hm, sm, at } = kit, H = (x, z) => land.height(x, z), live = [];
  const put = (x, z, r, make, into = solid) => stream.add({ x, z, r, ground: 1, into, make }), done = M => M.empty ? null : new THREE.Mesh(M.geo(), hm), O2 = {};
  // a frame standing at a point and looking along (fx, fz): u to its right, v ahead
  const frame = (x, z, fx, fz) => { const l = Math.hypot(fx, fz) || 1, F = { x: -fz / l, z: fx / l }, u = x * F.x + z * F.z, v = -x * F.z + z * F.x; return { F, u, v, box: (M, a, b, c, d, y0, y1, e) => box(M, F, u + a, u + b, v - d, v - c, y0, y1, e), p: (a, b, y) => [x + F.x * a + fx / l * b, y, z + F.z * a + fz / l * b] }; };
  const beam = (M, a, b, r, e) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, n = Math.abs(d[1]) / l > .9 ? [1, 0, 0] : [0, 1, 0], c = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], s = c(d, n), sl = Math.hypot(...s), S = s.map(v => v / sl * r), t = c(S, d), T = t.map(v => v / l), Q = [[1, 1], [-1, 1], [-1, -1], [1, -1]], g = (p, [i, j]) => p.map((v, k) => v + S[k] * i + T[k] * j); for (let k = 0; k < 4; k++) M.quad(g(a, Q[k]), g(b, Q[k]), g(b, Q[(k + 1) % 4]), g(a, Q[(k + 1) % 4]), [0, 0], [l, 0], [l, r], [0, r], e); };

  // ---- car parks: laid over the bumps in the ground
  const lay = (x, z) => { let y = -1e9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) y = Math.max(y, H(x + a * 1.5, z + b * 1.5)); return y; };
  const bare = new Set(), bk = (x, z) => Math.floor(x / 2) * 262144 + Math.floor(z / 2);
  for (const L of street.lots) {
    const xs = L.p.map(p => p[0]), zs = L.p.map(p => p[1]), x0 = Math.min(...xs) - 2, x1 = Math.max(...xs) + 2, z0 = Math.min(...zs) - 2, z1 = Math.max(...zs) + 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tar = L.area > 600; L.cx = cx; L.cz = cz;
    for (let z = z0; z < z1; z += 1.4) for (let x = x0; x < x1; x += 1.4) if (depth(L.p, x, z) > -.6) bare.add(bk(x, z));
    put(cx, cz, 760, function* () {
      const st = 1.6, nx = Math.ceil((x1 - x0) / st), nz = Math.ceil((z1 - z0) / st), M = new Mesher(4), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), dp = new Float32Array(id.length); let n = 0;
      for (let j = 0; j <= nz; j++) { for (let i = 0; i <= nx; i++) { const x = x0 + i * st, z = z0 + j * st, k = j * (nx + 1) + i; dp[k] = depth(L.p, x, z); if (dp[k] < -2.4 || Math.max(Math.abs(H(x + 3, z) - H(x - 3, z)), Math.abs(H(x, z + 3) - H(x, z - 3))) > 1.35) continue; const q = street.near(x, z, 8), ry = q && q.d < 5.4 ? route.at(q.s, O2).y - .16 : 0; id[k] = n++; M.P.push(x, ry ? ry + (lay(x, z) + .08 - ry) * Math.max(0, Math.min(1, (q.d - 3.9) / 1.4)) : lay(x, z) + .08, z); M.T.push(100 - dp[k] - .4, 0); M.E.push(tar ? 0 : 1, 0, 100, 0); } if (j % 6 === 0) yield; }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, a = id[k], b = id[k + 1], c = id[k + nx + 1], d = id[k + nx + 2]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; M.I.push(a, c, b, b, c, d); }
      if (M.empty) return null; const o = new THREE.Mesh(M.geo(), sm); o.renderOrder = .5; return o;
    }, flat);
    // bays in rows, some empty; none where cars may not go
    const none = L.id === 'formentor' && L.line > 8900, full = L.id === 'formentor' && L.line === 8766 ? .93 : .68;
    if (!none || tar) put(cx, cz, 420, function* () {
      const M = new Mesher(4), B = boxOf(L.p); if (!B) return null; const W = B.v1 - B.v0, rows = []; if (W < 7.5) rows.push([(B.v0 + B.v1) / 2, W < 4.6 ? 0 : 1]); else for (let v = B.v0 + 3, k = 0; v < B.v1 - 1.5; k++) { rows.push([v, k & 1 ? 1 : -1]); v += k & 1 ? 5.1 : 11; }
      const P = (u, v) => [B.x * u - B.z * v, B.z * u + B.x * v]; let n = 0;
      for (const [v, way] of rows) { const step = way ? 2.6 : 6.2, hu = way ? .95 : 2.1, hv = way ? 2.2 : .95; for (let u = B.u0 + step * .7; u < B.u1 - step * .5; u += step) {
        const [x, z] = P(u, v), cs = [[-hu, -hv], [hu, -hv], [-hu, hv], [hu, hv]].map(([a, b]) => P(u + a, v + b)); if (cs.some(q => depth(L.p, ...q) < .15) || kit.near(x, z)) continue; const q = street.near(x, z, 9); if (q && q.d < 6.2) continue; const hs = cs.map(q => lay(...q)), lo = Math.min(...hs), hi = Math.max(...hs); if (hi - lo > (tar ? .75 : 1)) continue;
        if (tar && way) for (const a of [-1.3, 1.3]) { const g = [[a - .05, -2.4], [a + .05, -2.4], [a + .05, 2.4], [a - .05, 2.4]].map(([a, b]) => { const p = P(u + a, v + b); return [p[0], lay(...p) + .115, p[1]]; }); M.quad(...g, [0, 0], [0, 0], [0, 0], [0, 0], WHITE); }
        const r = rnd(x, z); if (none || r > full) { yield; continue; } const s = rnd(z, x) > .3 ? 1 : -1, fx = (way ? -B.z * way : B.x) * s, fz = (way ? B.x * way : B.z) * s, j = (rnd(x + 5, z) - .5) * .35, a = lay(x - fx * 1.4, z - fz * 1.4), b = lay(x + fx * 1.4, z + fz * 1.4); car(M, x + fx * j, z + fz * j, fx, fz, (a + b) / 2 + .09, (b - a) / 2.8, r / full * .99); if (++n % 2 === 0) yield; } }
      return done(M);
    });
  }

  // ---- benches, information boards, recycling bins and bicycle racks where they really are
  const aside = (x, z) => { const q = street.near(x, z, 32); if (!q) return null; const p = route.at(q.s, {}), d = [p.x - x, p.z - z], l = Math.hypot(...d) || 1; return { d: [d[0] / l, d[1] / l], x: l < 4.6 ? p.x - d[0] / l * 4.6 : x, z: l < 4.6 ? p.z - d[1] / l * 4.6 : z }; };
  const each = (list, r, draw) => { for (const [x, z] of list) { const a = aside(x, z) || { d: [1, 0], x, z }; put(a.x, a.z, r, function* () { const M = new Mesher(4), f = frame(a.x, a.z, ...a.d); draw(M, f, H(a.x, a.z), a); yield; return done(M); }); } };
  each(street.bench, 240, (M, f, y, a) => { (world.seats ||= new Map()).set(a.x + ',' + a.z, [-.45, .45].map(u => { const p = f.p(u, -.02, y - .04); return [p[0], p[1], p[2], ...a.d]; })); for (const u of [-.75, .75]) f.box(M, u - .05, u + .05, -.25, .22, y - .3, y + .42, STEEL); for (const v of [-.2, -.03, .14]) f.box(M, -.95, .95, v - .07, v + .07, y + .42, y + .46, WOOD); f.box(M, -.95, .95, -.30, -.25, y + .58, y + .70, WOOD); f.box(M, -.95, .95, -.32, -.27, y + .76, y + .88, WOOD); });
  each(street.bins, 300, (M, f, y) => { [[4, .55], [4, .65], [4, .45], [4, .95]].forEach((e, i) => { const u = (i - 1.5) * 1.5; f.box(M, u - .62, u + .62, -.55, .55, y - .3, y + 1.35, [...e, 1, 1]); f.box(M, u - .66, u + .66, -.6, .6, y + 1.35, y + 1.45, BLACK); f.box(M, u - .25, u + .25, .55, .57, y + .95, y + 1.15, BLACK); }); });
  each(street.info, 260, (M, f, y) => { for (const u of [-.85, .85]) f.box(M, u - .05, u + .05, -.05, .05, y - .3, y + 2.1, WOOD); f.box(M, -.95, .95, -.04, .035, y + .85, y + 1.95, WOOD); f.box(M, -1.1, 1.1, -.25, .25, y + 2.1, y + 2.16, WOOD); f.box(M, -.8, .8, .03, .05, y + .95, y + 1.85, WHITE); f.box(M, -.74, -.06, .045, .056, y + 1.15, y + 1.75, [4, .55, 1, 1]); f.box(M, .06, .74, .045, .056, y + 1.45, y + 1.75, [4, .45, 1, 1]); for (let k = 0; k < 4; k++) f.box(M, .06, .7 - k % 2 * .14, .045, .056, y + 1.32 - k * .08, y + 1.35 - k * .08, BLACK); });
  // a bicycle leaning on a rack
  const bicycle = (M, f, u, y, sd) => { const t = .1, P = (b, h) => f.p(u + h * t, b, y + h), paint = [4, sd, 1, 1]; for (const b of [-.5, .5]) for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832, c = (k + 1) / 14 * 6.2832; beam(M, P(b + Math.cos(a) * .33, .34 + Math.sin(a) * .33), P(b + Math.cos(c) * .33, .34 + Math.sin(c) * .33), .014, BLACK); if (k % 2 === 0) beam(M, P(b, .34), P(b + Math.cos(a) * .33, .34 + Math.sin(a) * .33), .003, STEEL); } for (const [a, b, r] of [[[-.5, .34], [-.12, .3], .012], [[-.12, .3], [-.24, .82], .017], [[-.5, .34], [-.22, .76], .009], [[-.22, .78], [.34, .82], .016], [[-.12, .3], [.36, .72], .021], [[.35, .9], [.5, .34], .014]]) beam(M, P(...a), P(...b), r, paint); beam(M, P(-.34, .93), P(-.12, .94), .03, BLACK); const h = P(.4, .93); for (const s of [-1, 1]) { const e = f.p(u + .09 + s * .2, .4, y + .93); beam(M, h, e, .013, BLACK); beam(M, e, f.p(u + .09 + s * .2, .52, y + .9), .013, BLACK); } };
  const rack = (M, x, z, fx, fz, n, y = H(x, z), k0 = 0) => { const f = frame(x, z, fx, fz); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * .75; for (const v of [-.38, .38]) f.box(M, u - .02, u + .02, v - .02, v + .02, y - .2, y + .75, STEEL); f.box(M, u - .02, u + .02, -.4, .4, y + .72, y + .76, STEEL); if (rnd(x + k * 3, z) < .75) bicycle(M, f, u + .12, y, [.05, .25, .35, .55, .45, .15][(k + k0) % 6]); } };
  each(street.bikes, 160, (M, f, y, a) => rack(M, a.x, a.z, ...a.d, 5, y));

  // ---- a bus: the way to the lighthouse when the road is closed to cars
  const bus = (M, x, z, fx, fz) => {
    const f = frame(x, z, fx, fz), ya = H(x - fx * 3, z - fz * 3), yb = H(x + fx * 3, z + fz * 3), y = Math.max(ya, yb, lay(x, z)) + .08, w = 1.24, L = 5.9;
    f.box(M, -w, w, -L, L, y + .32, y + .95, RED); f.box(M, -w + .015, w - .015, -L + .02, L - .02, y + .95, y + 2.95, [4, .05, 1, 1]); f.box(M, -w - .004, w + .004, -L + .5, L - .15, y + 1.18, y + 2.32, GLASS); f.box(M, -w + .12, w - .12, L - .03, L + .012, y + 1.0, y + 2.45, GLASS); f.box(M, -w + .2, w - .2, -L - .012, -L + .03, y + 1.5, y + 2.35, GLASS); f.box(M, -w - .002, w + .002, -L - .002, L + .002, y + 2.42, y + 2.6, RED); f.box(M, -.95, .95, L - .02, L + .02, y + 2.62, y + 2.88, BLACK); f.box(M, -.9, .9, -3.6, -.4, y + 2.95, y + 3.16, WHITE); f.box(M, -w + .03, w - .03, -L + .2, L - .2, y + .2, y + .34, BLACK);
    for (let v = -4.3; v < 5; v += 1.55) f.box(M, -w - .008, w + .008, v - .05, v + .05, y + 1.18, y + 2.32, BLACK); for (const s of [-1, 1]) { f.box(M, s * .95 - .16, s * .95 + .16, L - .02, L + .02, y + .55, y + .72, WHITE); f.box(M, s * 1.05 - .1, s * 1.05 + .1, -L - .02, -L + .02, y + .7, y + 1.0, ORANGE); f.box(M, s * 1.42 - .1, s * 1.42 + .1, L - .1, L + .05, y + 1.7, y + 2.2, BLACK); beam(M, f.p(s * 1.1, L - .2, y + 2.4), f.p(s * 1.42, L, y + 2.2), .02, BLACK); }
    for (const v of [-3.1, 3.5]) for (const s of [-1, 1]) for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832, b = (k + 1) / 14 * 6.2832, q = (t, r, u) => f.p(s * u, v + Math.cos(t) * r, y + .47 + Math.sin(t) * r); M.tri(q(0, 0, 1.262), q(a, .27, 1.262), q(b, .27, 1.262), [0, 0], [0, 0], [0, 0], STEEL); M.quad(q(a, .27, 1.262), q(b, .27, 1.262), q(b, .48, 1.255), q(a, .48, 1.255), [0, 0], [0, 0], [0, 0], [0, 0], BLACK); }
  };

  // ---- the summer closure of the Formentor road: a barrier with lights and a message board at each end of the car part
  if (route.closed) route.closed.gates.forEach((s, i) => { if (route.again(s)) return;
    const d = route.closed.d, q = route.at(s, {}), F = [q.fx * d, q.fz * d], X = (x, v = 0) => { const p = route.at(s + v * d, {}); return [p.x - p.fz * x * d, p.y, p.z + p.fx * x * d]; }; let cur = null;
    put(q.x, q.z, 420, function* () {
      const G = new THREE.Group(), M = new Mesher(4), b = X(3.95), f = frame(b[0], b[2], ...F), y = b[1]; f.box(M, -.2, .2, -.22, .22, y - 1.2, y + 1.08, ORANGE); f.box(M, -.21, .21, -.23, .23, y + 1.08, y + 1.13, BLACK); // the box the arm turns on
      const c = X(4.7, -3), g = frame(c[0], c[2], ...F), yc = c[1]; g.box(M, -.05, .05, -.05, .05, yc - 1.5, yc + 3.4, STEEL); g.box(M, -.17, .17, -.12, .1, yc + 2.35, yc + 3.05, BLACK); g.box(M, -.3, .3, -.05, .5, yc + 3.4, yc + 3.6, WHITE); // lights, and the camera that reads number plates
      const e = X(5.35, -42), h = frame(e[0], e[2], ...F), ye = Math.max(e[1], H(e[0], e[2]) - .3); for (const u of [-.8, .8]) h.box(M, u - .06, u + .06, .1, .22, Math.min(e[1], H(e[0], e[2])) - 1, ye + 3.7, STEEL); h.box(M, -1.45, 1.45, -.05, .12, ye + 2.0, ye + 3.75, BLACK); G.add(new THREE.Mesh(M.geo(), hm)); yield;
      const sign = (f, u0, u1, v, y0, y1, w, k, draw) => { const B = new Mesher(4); B.quad(f.p(u0, v, y0), f.p(u1, v, y0), f.p(u1, v, y1), f.p(u0, v, y1), [0, 1], [1, 1], [1, 0], [0, 0], [0, 0, 0, 0]); const o = kit.board(B, kit.picture(w, k, draw)); G.add(o); return o; };
      sign(h, -1.36, 1.36, -.07, ye + 2.08, ye + 3.67, 512, 300, (x, w, k) => { x.fillStyle = '#080808'; x.fillRect(0, 0, w, k); x.fillStyle = '#ffa414'; x.textAlign = 'center'; x.textBaseline = 'middle'; const T = i ? ['CAP DE FORMENTOR', 'TANCAT · CERRADO · CLOSED', '10 – 22 h', 'BUS + BICI: OK'] : ['FORMENTOR', 'P PLATJA: LLIURE', 'FAR: TANCAT 10 – 22 h', 'BUS + BICI: OK']; T.forEach((t, n) => { let px = 50; do { x.font = `700 ${px}px "Courier New", monospace`; px -= 2; } while (x.measureText(t).width > w - 30); x.fillText(t, w / 2, 42 + n * 72); }); x.fillStyle = 'rgba(0,0,0,.34)'; for (let v = 0; v < k; v += 5) x.fillRect(0, v, w, 1.6); for (let v = 0; v < w; v += 5) x.fillRect(v, 0, 1.6, k); });
      sign(h, -1.36, 1.36, .13, ye + 2.08, ye + 3.67, 8, 8, x => { x.fillStyle = '#555'; x.fillRect(0, 0, 8, 8); }); yield;
      const light = on => sign(g, -.15, .15, -.13, yc + 2.37, yc + 3.03, 64, 140, x => { x.fillStyle = '#050505'; x.fillRect(0, 0, 64, 140); [['#ff2a1c', '#2a0806'], ['#21e070', '#06200f']].forEach(([a, c], k) => { x.fillStyle = (k === 1) === on ? a : c; x.beginPath(); x.arc(32, 37 + k * 66, 23, 0, 7); x.fill(); }); });
      const stop = light(false), go = light(true); go.visible = false; yield;
      const text = [['up', i ? 'Excepte bus, taxi i bicicletes' : 'Accés regulat a l’estiu']]; sign(g, -.55, .55, -.07, yc + 1.55, yc + 2.0, 256, 104, (x, w, k) => { x.fillStyle = '#f6f5f0'; x.fillRect(0, 0, w, k); x.strokeStyle = '#111'; x.lineWidth = 5; x.strokeRect(5, 5, w - 10, k - 10); x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; const t = text[0][1].split(' '), m = Math.ceil(t.length / 2); x.font = '700 32px "Arial Narrow", Arial'; x.fillText(t.slice(0, m).join(' '), w / 2, 34, w - 24); x.fillText(t.slice(m).join(' '), w / 2, 72, w - 24); });
      // the arm itself: five striped pieces that swing up as riders come near
      const arm = new Mesher(4), L = 3.7, n = 10; for (let k = 0; k < n; k++) f.box(arm, -.1 - L * (k + 1) / n, -.1 - L * k / n, -.31, -.25, y + .9, y + 1.02, k & 1 ? RED : WHITE); const o = new THREE.Mesh(arm.geo(), hm); o.frustumCulled = false; G.add(o); const P0 = Float32Array.from(o.geometry.attributes.position.array), N0 = Float32Array.from(o.geometry.attributes.normal.array);
      const turn = a => { const c = Math.cos(a), t = Math.sin(a), rx = f.F.x, rz = f.F.z, A = o.geometry.attributes.position, B = o.geometry.attributes.normal; for (let k = 0; k < P0.length; k += 3) { const w = (P, Q, x0, y0, z0) => { const dx = P[k] - x0, dy = P[k + 1] - y0, dz = P[k + 2] - z0, u = dx * rx + dz * rz, u2 = u * c + dy * t, h2 = -u * t + dy * c; Q[k] = x0 + dx + (u2 - u) * rx; Q[k + 1] = y0 + h2; Q[k + 2] = z0 + dz + (u2 - u) * rz; }; w(P0, A.array, b[0], y + .96, b[2]); w(N0, B.array, 0, 0, 0); } A.needsUpdate = B.needsUpdate = true; };
      cur = { G, a: 0, set(v) { this.a = v; const k = v * v * (3 - 2 * v); turn(k * 1.45); stop.visible = k < .5; go.visible = k >= .5; } }; return G;
    });
    live.push((focus, dt) => { if (!cur?.G.parent) return; const near = Math.hypot(focus.x - q.x, focus.z - q.z) < 55, a = Math.max(0, Math.min(1, cur.a + (near ? dt : -dt) / 1.6)); if (a !== cur.a) cur.set(a); });
  });

  // ---- a paved path with a low stone wall on each side
  const path = (pts, w, wall) => put(pts[0][0], pts[0][1], 620, function* () {
    const M = new Mesher(4), q = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.1)); for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    const r = q.map((p, i) => { const a = q[Math.max(0, i - 2)], b = q[Math.min(q.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return { p, nx, nz, y: Math.max(H(...p), H(p[0] + nx * w / 2, p[1] + nz * w / 2), H(p[0] - nx * w / 2, p[1] - nz * w / 2)) + .06 }; });
    const P = (o, x, y) => [o.p[0] + o.nx * x, y, o.p[1] + o.nz * x], far = o => H(o.p[0], o.p[1]) - 2.6;
    for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], s = i * 1.1, y = a.y, h = w / 2; M.quad(P(a, -h, y), P(b, -h, y), P(b, h, y), P(a, h, y), [0, s], [0, s + 1.1], [w, s + 1.1], [w, s], PAVE); M.quad(P(b, -h, Math.min(y, b.y) - .3), P(b, h, Math.min(y, b.y) - .3), P(b, h, Math.max(y, b.y)), P(b, -h, Math.max(y, b.y)), [0, 0], [w, 0], [w, .2], [0, .2], [5, .9, 1, 1]); // each stretch is level, with a step to the next
      if (wall) for (const sd of [-1, 1]) { const x0 = sd * h, x1 = sd * (h + .42), t = Math.max(a.y, b.y) + .82, bot = Math.min(far(a), y - .5); for (const x of [x0, x1]) M.quad(P(a, x, bot), P(b, x, bot), P(b, x, t), P(a, x, t), [s, 0], [s + 1.1, 0], [s + 1.1, t - bot], [s, t - bot], STONE); M.quad(P(a, x0, t), P(b, x0, t), P(b, x1, t), P(a, x1, t), [s, 0], [s + 1.1, 0], [s + 1.1, .42], [s, .42], STONE); for (const c of [a, b]) M.quad(P(c, x0, bot), P(c, x1, bot), P(c, x1, t), P(c, x0, t), [0, 0], [.42, 0], [.42, t - bot], [0, t - bot], STONE); }
      if (i % 5 === 0) yield; }
    return done(M);
  });
  const formentor = route.on('formentor', 5062) !== null && !world.had?.has('formentor'); if (formentor) world.had?.add('formentor');
  if (formentor) {
    // Mirador es Colomer: the walled walk out along the cliff, and the pointed stone to the engineer who built the road
    path(WALK[0], 2.3, 1); path(WALK[1], 2.0, 1);
    put(15445, -10697, 900, function* () { const M = new Mesher(4), y = H(15445, -10697), f = frame(15445, -10697, .4, .9); f.box(M, -1.5, 1.5, -1.3, 1.3, y - 1, y + .3, STONE); f.box(M, -1.0, 1.0, -.8, .8, y + .3, y + .65, STONE); const ring = [[.62, .46, .65], [.5, .38, 2.6], [.36, .27, 4.2], [.03, .03, 4.9]]; for (let k = 0; k < 3; k++) { const a = ring[k], b = ring[k + 1], q = ([w, d, h], i) => f.p([-w, w, w, -w][i], [-d, -d, d, d][i], y + h); for (let i = 0; i < 4; i++) M.quad(q(a, i), q(a, (i + 1) % 4), q(b, (i + 1) % 4), q(b, i), [0, a[2]], [a[0] * 2, a[2]], [b[0] * 2, b[2]], [0, b[2]], STONE); } f.box(M, -.34, .34, .40, .47, y + 1.3, y + 1.95, BLACK); yield; return done(M); });
    // buses at the beach and at the lighthouse
    for (const [x, z, fx, fz] of [[24120, -14257.4, .76, .65], [17436.4, -10712, -.1, 1]]) { const q = street.near(x, z, 9), l = Math.hypot(fx, fz); if (q && q.d < 4.6) { const p = route.at(q.s, {}), e = 4.9 * q.side; put(x, z, 640, function* () { const M = new Mesher(4), k = Math.sign(p.fx * fx + p.fz * fz) || 1; bus(M, p.x - p.fz * e, p.z + p.fx * e, p.fx * k, p.fz * k); yield; return done(M); }); } else put(x, z, 640, function* () { const M = new Mesher(4); bus(M, x, z, fx / l, fz / l); yield; return done(M); }); }
    lighthouse();
  }

  // ---- the lighthouse at Cap de Formentor: a white tower standing in the middle of its house, on a walled terrace
  function lighthouse() {
    put(24123.8, -14295.9, 6000, function* () {
      const M = new Mesher(4), C = [24123.8, -14295.9], y0 = Math.max(H(...C), 140) - 1, N = 32, p = (k, r, h) => { const a = k / N * 2 * Math.PI; return [C[0] + Math.cos(a) * r, y0 + h, C[1] + Math.sin(a) * r]; };
      const ring = (r0, h0, r1, h1, e) => { for (let k = 0; k < N; k++) { const L = 2 * Math.PI / N * Math.max(r0, r1); M.quad(p(k, r0, h0), p(k + 1, r0, h0), p(k + 1, r1, h1), p(k, r1, h1), [k * L, 0], [k * L + L, 0], [k * L + L, h1 - h0], [k * L, h1 - h0], e); } }, grey = [4, .95, 1, 1];
      ring(2.35, 0, 1.95, 14.6, LIME); for (const [h, r] of [[6.4, 2.20], [14.4, 1.98]]) { ring(r, h, r + .12, h + .06, LIME); ring(r + .12, h + .06, r + .12, h + .26, LIME); ring(r + .12, h + .26, r, h + .32, LIME); } yield;
      // two balconies, the lower one the wider, each on a curved bracket with an iron rail
      const gallery = (r, R, h) => { ring(r, h - .9, r + (R - r) * .35, h - .35, LIME); ring(r + (R - r) * .35, h - .35, R - .08, h - .12, LIME); ring(R - .08, h - .12, R, h - .1, LIME); ring(R, h - .1, R, h + .06, LIME); ring(R, h + .06, 0, h + .07, grey); ring(R - .08, h + .06, R - .08, h + 1.1, [6, 0, 1.04, 0]); ring(R - .11, h + 1.08, R - .05, h + 1.12, BLACK); for (let k = 0; k < N; k += 4) { const a = p(k, R - .08, h); beam(M, a, [a[0], a[1] + 1.1, a[2]], .022, BLACK); } };
      gallery(1.95, 3.0, 15.6); ring(1.62, 15.6, 1.55, 17.5, LIME); gallery(1.55, 2.25, 17.7); yield;
      // lantern: grey ironwork, clear glass with the lens inside, dome, ball and weather vane
      ring(1.32, 17.7, 1.32, 18.3, grey); for (let k = 0; k < 16; k++) { const a = p(k * 2, 1.32, 18.3), b = p(k * 2, 1.32, 20.4); beam(M, a, b, .03, grey); } for (const h of [18.3, 19.0, 19.7, 20.4]) ring(1.35, h - .03, 1.35, h + .03, grey); ring(.3, 17.7, .3, 18.5, grey); for (let k = 0; k < 7; k++) { const t = [.34, .52, .64, .68, .64, .52, .34], q = 18.5 + k * .24; ring(t[k], q, t[k] + .05, q + .1, [8, .2, 0, 0]); ring(t[k] + .05, q + .1, t[Math.min(6, k + 1)], q + .24, GLASS); }
      ring(1.62, 20.4, 1.62, 20.52, grey); ring(1.62, 20.52, 1.38, 21.0, grey); ring(1.38, 21.0, .95, 21.4, grey); ring(.95, 21.4, .3, 21.62, grey); ring(.3, 21.62, .2, 21.8, grey); ring(.2, 21.8, .26, 21.95, grey); ring(.26, 21.95, .06, 22.15, grey); ring(.03, 22.15, .02, 23.4, BLACK); beam(M, [C[0] - .5, y0 + 22.8, C[1]], [C[0] + .5, y0 + 22.8, C[1]], .025, BLACK); yield;
      for (const h of [7.6, 10.8]) for (const k of [2, 12, 22]) { const r = 2.37 - h * .0274, a = p(k - .9, r + .02, h), b = p(k + .9, r + .02, h); M.quad(a, b, [b[0], b[1] + 1.15, b[2]], [a[0], a[1] + 1.15, a[2]], [0, 0], [1, 0], [1, 1], [0, 1], GLASS); beam(M, a, b, .05, LIME); }
      return done(M);
    });
    // terrace: café tables under parasols, benches, bins, a board with the story, and somewhere to leave the bike
    put(24118, -14285, 900, function* () {
      const M = new Mesher(4); for (const [x, z] of [[24113.6, -14285.2], [24116.8, -14281.6], [24119.6, -14278.6], [24110.2, -14289.4]]) { const y = H(x, z), T = (r, h, e, r2 = r, h2 = h) => { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832, b = (k + 1) / 12 * 6.2832; M.quad([x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + h, z + Math.sin(b) * r], [x + Math.cos(b) * r2, y + h2, z + Math.sin(b) * r2], [x + Math.cos(a) * r2, y + h2, z + Math.sin(a) * r2], [k * .44, 0], [k * .44 + .44, 0], [k * .44 + .44, 1], [k * .44, 1], e); } };
        T(.42, .74, WHITE, 0, .745); T(.42, .70, WHITE, .42, .74); T(.03, 0, STEEL, .03, 2.7); T(.25, .04, BLACK, 0, .05); const cl = [4, .05, 1, 1]; T(1.45, 2.3, cl, .02, 2.78); T(1.45, 2.14, cl, 1.45, 2.3); for (let k = 0; k < 3; k++) { const a = k * 2.1 + x, f = frame(x + Math.cos(a) * .85, z + Math.sin(a) * .85, -Math.cos(a), -Math.sin(a)); for (const [u, v] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) f.box(M, u - .015, u + .015, v - .015, v + .015, y, y + (v < 0 ? .85 : .45), STEEL); f.box(M, -.2, .2, -.2, .2, y + .43, y + .46, [4, .45, 1, 1]); f.box(M, -.2, .2, -.21, -.18, y + .6, y + .86, [4, .45, 1, 1]); } yield; }
      for (const [x, z, fx, fz] of [[24107.6, -14298, -1, .2], [24110, -14305, -.7, -.7]]) { const f = frame(x, z, fx, fz), y = H(x, z); f.box(M, -.9, .9, -.2, .2, y + .38, y + .46, STONE); for (const u of [-.6, .6]) f.box(M, u - .15, u + .15, -.18, .18, y - .2, y + .38, STONE); }
      yield; rack(M, 24126.5, -14274.6, .75, -.66, 7); return done(M);
    });
  }
  world.bare = (x, z) => bare.has(bk(x, z));
  return { live, rack };
}
