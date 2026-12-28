// The old wooden tram from Sóller down to its port. The rails run beside the road for the last two kilometres, behind the
// beach, and the tram comes the other way now and then. The rails come from the map (source/isl/extra.py).
import * as THREE from './lib/three.module.min.js';
import { Mesher } from './stream.js';
import { C, O, STEEL, tube, block } from './town.js';

const WOOD = C(.40, .135, .035), CREAM = C(.68, .60, .43), ROOF = C(.40, .39, .36), DARK = C(.035, .03, .028), SEAT = C(.30, .16, .07), RAIL = C(.30, .27, .25), BRASS = C(.60, .42, .12), GLASS = [9, .012, .014, .014];
const TIED = [13, .3, 0, 0], SLAB = [5, .5, 1, 1], PORT = 4720; // in the port (z below this) the rails lie in paving, before it on gravel
const VS = `in vec4 info; out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; flat out vec4 vI; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vQ=near_(vP); vN=mat3(modelMatrix)*normal; vU=uv; vI=info; gl_Position=projectionMatrix*toEye(vP); }`;

// a car, x forwards. motor: closed, with platforms, lamps and the pole for the wire; else an open summer car with benches
function carriage(motor) {
  const M = new Mesher(4), L = motor ? 4.6 : 4.2, W = 1.06, B = (x0, x1, y0, y1, z0, z1, e) => block(M, x0, x1, y0, y1, z0, z1, e), cab = L - 1.15;
  B(-L, L, .72, .86, -W, W, DARK); for (const s of [-1, 1]) { B(-L, L, .52, .84, s * W - .03, s * W + .03, motor ? WOOD : CREAM); }
  for (const c of motor ? [-1.35, 1.35] : [-2.1, 2.1]) { B(c - .85, c + .85, .30, .62, -.62, .62, DARK); for (const d of [-.55, .55]) for (const s of [-.46, .46]) { const n = 14, q = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.2832; q.push([c + d + Math.cos(a) * .36, .36 + Math.sin(a) * .36]); } for (let k = 0; k < n; k++) for (const w of [-.05, .05]) M.tri([c + d, .36, s + w], [...q[k], s + w], [...q[k + 1], s + w], O, O, O, RAIL); for (let k = 0; k < n; k++) M.quad([...q[k], s - .05], [...q[k + 1], s - .05], [...q[k + 1], s + .05], [...q[k], s + .05], O, O, O, O, RAIL); } }
  // roof: a low vault, and on the motor car a raised middle
  const arch = (w, y, rise, x, e) => { const n = 10, P = (k, X) => { const u = -1 + 2 * k / n; return [X, y + rise * (1 - u * u), u * w]; }; for (let k = 0; k < n; k++) M.quad(P(k, -x), P(k, x), P(k + 1, x), P(k + 1, -x), O, O, O, O, e); for (const X of [-x, x]) for (let k = 0; k < n; k++) M.tri([X, y - .02, 0], P(k, X), P(k + 1, X), O, O, O, e); };
  B(-L - .1, L + .1, 2.72, 2.80, -W - .12, W + .12, CREAM); arch(W + .14, 2.80, .22, L + .12, ROOF); if (motor) { B(-cab, cab, 2.92, 3.14, -.52, .52, CREAM); arch(.62, 3.14, .12, cab + .1, ROOF); }
  for (const s of [-1, 1]) { const z = s * W, a = z - .035, b = z + .035;
    B(-L, L, 2.46, 2.74, a, b, motor ? WOOD : CREAM);
    if (motor) { // panelled sides, a cream band, and windows between slim posts
      B(-cab, cab, .84, 1.50, a, b, WOOD); B(-cab, cab, 1.50, 1.60, z - .05, z + .05, CREAM); B(-cab, cab, 1.6, 2.46, z - .012 - s * .03, z + .012 - s * .03, GLASS); const n = 6; for (let k = 0; k <= n; k++) { const x = -cab + 2 * cab * k / n; B(x - .055, x + .055, .84, 2.46, z - .045, z + .045, k % n ? CREAM : WOOD); if (k < n) B(x + .14, x + 2 * cab / n - .14, .96, 1.40, z + s * .036, z + s * .046, C(.31, .095, .025)); }
      for (const x of [-L + .04, L - .04]) B(x - .035, x + .035, .84, 2.72, z - .04, z + .04, BRASS);
    } else { for (let k = 0; k <= 7; k++) { const x = -L + .05 + (2 * L - .1) * k / 7; B(x - .035, x + .035, .84, 2.5, a, b, WOOD); } B(-L, L, 1.42, 1.47, a, b, BRASS); B(-L - .05, L + .05, .34, .39, z + s * .02, z + s * .30, WOOD); } }
  if (motor) for (const s of [-1, 1]) { // the ends: a round-shouldered dash, glass above it, the lamp
    B(s * cab - .03, s * cab + .03, .84, 2.72, -W, W, WOOD); const n = 8, P = (k, y, o = 0) => { const a = -1 + 2 * k / n; return [s * (L + .22 * (1 - a * a) + o), y, a * W]; }; for (let k = 0; k < n; k++) { const q = (y0, y1, e, o) => M.quad(P(k, y0, o), P(k + 1, y0, o), P(k + 1, y1, o), P(k, y1, o), O, O, O, O, e); q(.5, 1.52, WOOD); q(1.52, 1.62, CREAM, .02); q(2.42, 2.78, CREAM); if (k < 6 && k > 1) q(1.62, 2.42, GLASS); }
    for (const k of [0, 2, 4, 6, 8]) { const p = P(k, 0); B(p[0] - .035, p[0] + .035, 1.55, 2.5, p[2] - .035, p[2] + .035, CREAM); } const x = s * (L + .22); tube(M, [[x, 1.18, 0], [x + s * .16, 1.18, 0]], [.15, .17], BRASS, 12); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832, b = (k + 1) / 12 * 6.2832; M.tri([x + s * .165, 1.18, 0], [x + s * .165, 1.18 + Math.sin(a) * .15, Math.cos(a) * .15], [x + s * .165, 1.18 + Math.sin(b) * .15, Math.cos(b) * .15], O, O, O, C(.95, .88, .62)); } B(x - .1, x + .1, .5, .62, -.5, .5, DARK); }
  else for (let k = 0; k < 7; k++) { const x = -L + .65 + (2 * L - 1.3) * k / 6; B(x - .22, x + .22, 1.22, 1.27, -W + .08, W - .08, SEAT); B(x - .24, x - .20, 1.27, 1.78, -W + .08, W - .08, SEAT); for (const z of [-.9, 0, .9]) B(x - .2, x + .2, .84, 1.22, z - .03, z + .03, DARK); }
  if (motor) { for (const s of [-1, 1]) { tube(M, [[-.9, 3.3, s * .4], [.2, 4.25, s * .4]], [.025, .02], STEEL, 5); tube(M, [[.2, 4.25, s * .4], [-.35, 5.27, s * .4]], [.02, .018], STEEL, 5); } tube(M, [[-.35, 5.28, -.65], [-.35, 5.28, .65]], [.025, .025], STEEL, 5); }
  return M.geo();
}

// rails: the old line; tracks: the railway of today, where no train is running yet
export function makeTram(world, kit, rails, tracks = []) {
  const { stream, land } = world, { solid, flat, hm } = kit, H = (x, z) => land.height(x, z), way = [...rails, ...tracks].map(p => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return { x: q[0], y: q[1], z: q[2], cross: q[3], fx: (b[0] - a[0]) / l, fz: (b[2] - a[2]) / l }; }));
  const on = (p, u, y) => [p.x - p.fz * u, p.y + y, p.z + p.fx * u];
  const road = p => world.junctions?.on(p.x, p.z) || kit.near(p.x, p.z); // where a street crosses the rails there is no bed of grass
  const main = way.slice(0, rails.length).reduce((a, b) => b.length > a.length ? b : a, []), today = new Set(way.slice(rails.length));
  way.forEach(p => { for (let a = 0; a < p.length - 1; a += 24) { const l = p.slice(a, a + 25), m = l[l.length >> 1]; stream.add({ x: m.x, z: m.z, r: 900, ground: 1, into: flat, *make() {
    const M = new Mesher(4); let s = a * 4; for (let i = 0; i < l.length - 1; i++) { const A = l[i], B = l[i + 1], q = (u0, y0, u1, y1, e) => M.quad(on(A, u0, y0), on(B, u0, y0), on(B, u1, y1), on(A, u1, y1), [u0, s], [u0, s + 4], [u1, s + 4], [u1, s], e), bed = A.z < PORT ? SLAB : TIED, port = bed === SLAB, w = port ? 1.55 : 1.35, over = A.cross && B.cross || road(A) && road(B), h = over ? .05 : port ? .17 : .09; s += 4;
      if (!over) q(-w, h, w, h, bed); if (!over) for (const d of [-1, 1]) { if (port) q(d * w, h, d * (w + .12), -.75, [5, .9, 1, 1]); else { const [a, b, c, e] = [on(A, d * w, h), on(B, d * w, h), on(B, d * 2.3, 0), on(A, d * 2.3, 0)]; c[1] = H(c[0], c[2]) - .04; e[1] = H(e[0], e[2]) - .04; M.quad(a, b, c, e, O, O, O, O, bed); } }
      for (const d of [-.457, .457]) { q(d - .032, h + .065, d + .032, h + .065, RAIL); for (const f of [-1, 1]) q(d + f * .032, h + .065, d + f * .045, h - .01, C(.13, .075, .045)); }
      if (!port && !over) for (let k = 0; k < 6; k++) { const t = (k + .5) / 6, P = (u, v) => { const x = on(A, u, .115), z = on(B, u, .115), r = t + v / 4; return x.map((c, j) => c + (z[j] - c) * r); }; M.quad(P(-.85, -.1), P(.85, -.1), P(.85, .1), P(-.85, .1), O, O, O, O, C(.10, .07, .048)); }
      // a stone wall outside the rails where the ground falls away to the beach
      for (const d of [-1, 1]) { const f = on(A, d * 5, 0), g = on(A, d * 1.9, 0); if (!port || A.y - H(f[0], f[2]) < 1.1 || data(g) < 2 || world.paved.near([g[0], null, g[2]], 8) < 6 || kit.track(f[0], f[2])) continue; const Q = (u0, y0, u1, y1) => { const r = Math.abs(y1 - y0) + u1 - u0; M.quad(on(A, d * u0, y0), on(B, d * u0, y0), on(B, d * u1, y1), on(A, d * u1, y1), [s, y0 + 3], [s + 4, y0 + 3], [s + 4, y0 + 3 + r], [s, y0 + 3 + r], [1, .9, 99, 99]); }; Q(1.75, -.3, 1.75, .85); Q(1.75, .85, 2.2, .85); Q(2.2, .85, 2.2, -2.2); }
    } return new THREE.Mesh(M.geo(), hm); } });
    // masts and the wire over the rails
    stream.add({ x: m.x, z: m.z, r: 420, ground: 1, into: solid, *make() { const M = new Mesher(4); for (let i = 0; i < l.length - 1; i += 8) { const A = l[i], B = l[Math.min(l.length - 1, i + 8)], sd = u => { const q = on(A, u, 0); return Math.min(world.paved.near([q[0], null, q[2]], 8), data(q)); }, d = sd(2.3) > sd(-2.3) ? 1 : -1, f = on(A, d * 2.1, 0), g = H(f[0], f[2]);
      if (p === main || today.has(p)) { tube(M, [[f[0], g - .4, f[2]], [f[0], g + 1.1, f[2]], [f[0], A.y + 6, f[2]]], [.10, .085, .06], C(.05, .07, .06), 7); tube(M, [on(A, d * 2.1, 5.75), on(A, d * -.3, 5.85)], [.03, .025], STEEL, 5); tube(M, [on(A, 0, 5.84), on(A, 0, 5.32)], [.012, .012], STEEL, 4); } tube(M, [on(A, 0, 5.32), on(B, 0, 5.32)], [.011, .011], STEEL, 4); } return new THREE.Mesh(M.geo(), hm); } }); } });
  function data(q) { return kit.near?.(q[0], q[2]) ? 1 : 8; } // keep the masts out of the side streets too
  // room for the rails: no plants on them
  const cells = new Set(), key = (x, z) => Math.floor(x / 2) * 262144 + Math.floor(z / 2); for (const p of way) for (const q of p) for (let u = -3; u <= 3; u += 1.5) for (let v = -2; v < 2; v += 2) cells.add(key(q.x - q.fz * u + q.fx * v, q.z + q.fx * u + q.fz * v)); const bare = world.bare; world.bare = (x, z) => cells.has(key(x, z)) || bare(x, z);

  if (!main.length) return () => {};
  // the train: a motor car and two open ones, up and down the long line. It sets off so that it meets the rider.
  const len = (main.length - 1) * 4, mat = kit.houseMat(VS), G = new THREE.Group(), cars = [[true, 0], [false, 9.6], [false, 18.6]]; let s = null, dir = 1, wait = 0, v = 0; G.userData.cast = true; G.visible = false; world.scene.add(G);
  const meshes = cars.map(([motor]) => { const o = new THREE.Mesh(carriage(motor), mat); o.matrixAutoUpdate = false; G.add(o); return o; }), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const at = s => { const k = Math.max(0, Math.min(main.length - 1.001, s / 4)), i = Math.floor(k), t = k - i, a = main[i], b = main[i + 1]; return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + .19, a.z + (b.z - a.z) * t]; };
  const gate = main.flatMap((p, i) => p.cross && !main[i - 1]?.cross ? [i * 4 + 4] : []); // where a road crosses: the tram waits for whoever is coming
  let seen = 0; return (focus, dt) => {
    let best = 1e9, at0 = 0; if (s === null || seen++ % 30 === 0) { for (let i = 0; i < main.length; i += 4) { const d = Math.hypot(main[i].x - focus.x, main[i].z - focus.z); if (d < best) { best = d; at0 = i * 4; } } G.visible = best < 1500; }
    if (!G.visible) return; if (s === null) { dir = at0 > len / 2 ? 1 : -1; s = Math.max(40, Math.min(len - 40, at0 - dir * 420)); }
    let end = dir > 0 ? len - 34 - s : s - 34, held = false; for (const g of gate) { const to = (g - s) * dir - 26, p = main[g / 4]; if (to > -3 && to < end && Math.hypot(p.x - focus.x, p.z - focus.z) < 75) { end = Math.max(0, to); held = true; } }
    if (wait > 0) wait -= dt; else { v += Math.max(-.7 * dt, Math.min(.5 * dt, Math.min(6.2, Math.sqrt(Math.max(0, end) * 1.1)) - v)); s += dir * v * dt; if (end < .6 && held) v = 0; else if (end < .6) { dir = -dir; wait = 25; v = 0; } }
    // the motor car leads: it runs round its train at each end
    meshes.forEach((o, i) => { const c = s - dir * (cars[i][1] - 9.3), a = at(c - 2.4), b = at(c + 2.4); X.set((b[0] - a[0]) * dir, (b[1] - a[1]) * dir, (b[2] - a[2]) * dir).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X); m4.makeBasis(X, Y, Z); m4.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.matrix.copy(m4); o.matrixWorldNeedsUpdate = true; });
  };
}
