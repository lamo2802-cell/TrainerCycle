// What makes the towns look lived in: roundabouts, side-street pavements, zebra crossings, street lamps, palms, pools,
// beaches with straw parasols, piers and the boats tied up to them. Where things stand comes from the map (places.json).
import * as THREE from './lib/three.module.min.js';
import { mat } from './glsl.js';
import { Mesher } from './stream.js';
import { ROUND } from './route.js';

export const C = (r, g, b) => [11, r, g, b], WHITE = C(.62, .61, .57), HULL = C(.72, .73, .72), KERB = [5, .9, 1, 1], SLAB = [5, .5, 1, 1], STEEL = C(.20, .21, .22), O = [0, 0];

// ---- things that are drawn many times: each is built once, around its own foot, and set down with a place, a size and a turn
const VS = `in vec4 info; in vec4 iPos; in vec2 iTurn; out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; flat out vec4 vI; vec3 turn(vec3 p){ float c=cos(iTurn.x),s=sin(iTurn.x); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); } void main(){ vP=turn(position)*iPos.w+iPos.xyz; vQ=near_(vP); vN=turn(normal); vU=uv; vI=info; if(info.x>10.5&&info.x<11.5) vI.yzw*=iTurn.y; gl_Position=projectionMatrix*toEye(vP); }`;

export const tube = (M, pts, r, e, seg = 7) => { // a round bar through some points, r: thickness at each
  const rows = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), x = new THREE.Vector3(0, 0, 1).cross(t); if (x.lengthSq() < .01) x.set(1, 0, 0); x.normalize(); const y = new THREE.Vector3().crossVectors(t, x), q = []; for (let k = 0; k <= seg; k++) { const w = k / seg * 6.2832, c = Math.cos(w) * r[i], s = Math.sin(w) * r[i]; q.push([p[0] + x.x * c + y.x * s, p[1] + x.y * c + y.y * s, p[2] + x.z * c + y.z * s]); } return q; });
  M.skin(rows, rows.map((q, i) => q.map((_, k) => [k, i])), e);
};
export const block = (M, x0, x1, y0, y1, z0, z1, e) => { const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], O, O, O, O, e); } M.quad(...p.map(q => [q[0], y1, q[1]]), O, O, O, O, e); M.quad(...p.map(q => [q[0], y0, q[1]]), O, O, O, O, e); };
const seeded = s => () => { s = Math.imul(s ^ s >>> 15, s | 1); s ^= s + Math.imul(s ^ s >>> 7, s | 61); return ((s ^ s >>> 14) >>> 0) / 4294967296; };

// the island of a roundabout: how high it is at each distance from its middle; bed: with a ring of flowers inside the paving
function isle(o, c, y) { const R = o.r, ri = R - 3.1, rise = Math.min(1.1, R * .035), bed = ri > 7.5 && o.look !== 'olives', foot = .2 + rise * .55, rings = [[ri, .16], [ri - 1.4, .19], ...bed ? [[ri - 2.7, .19 + (foot - .19) * 1.3 / (ri * .28 - 1.4) * .9]] : [], [Math.min(ri * .72, ri - 1.6 - (bed ? 1.3 : 0)), foot], [ri * .4, .2 + rise * .9], [0, .2 + rise]]; return { x: c.x, z: c.z, y, ri, look: o.look, bed, rings }; }

export function palm(seed, H) { // a date palm: rough trunk, a crown of arching feathers and some old ones hanging below
  const M = new Mesher(4), R = seeded(seed), lean = (R() - .5) * .7, trunk = [], th = []; for (let i = 0; i <= 14; i++) { const t = i / 14; trunk.push([lean * t * t, t * H - .2, 0]); th.push((.21 - .05 * t) * (i % 2 ? 1.08 : .94) * (t > .92 ? 1.35 : 1)); } tube(M, trunk, th, C(.145, .115, .085), 8);
  const top = [lean, H - .2, 0]; for (let f = 0; f < 44; f++) {
    const old = f > 36, a = f * 2.39996 + R() * .3, up = old ? -.5 - R() * .5 : 1.15 - f / 36 * 1.35 + R() * .15, L = (old ? 1.7 : 2.9) * (.85 + R() * .3), dx = Math.cos(a), dz = Math.sin(a), g = old ? C(.20, .155, .085) : f > 18 ? C(.085, .115, .034) : C(.055, .100, .030), n = 9; let x = 0, y = 0, an = up; const line = [];
    for (let i = 0; i <= n; i++) { line.push([x, y, an]); x += Math.cos(an) * L / n; y += Math.sin(an) * L / n; an -= (old ? .10 : .21) + i * .012; }
    const P = (i, side, drop) => { const [x, y] = line[i]; return [top[0] + dx * x - dz * side, top[1] + y + drop, top[2] + dz * x + dx * side]; };
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (const q of [0, .5]) { const t = (i + q) / n, w = Math.sin(Math.min(1, t * 1.25 + .16) * 2.6) * .56 + .08, a0 = P(i, 0, 0), a1 = P(i + 1, 0, 0), m = k => a0.map((v, c) => v + (a1[c] - v) * k), tip = P(Math.min(n, i + 1), s * w, -w * .38 - .02), k0 = m(q), k1 = m(q + .44); tip[0] += dx * .1; tip[2] += dz * .1; M.tri(k0, k1, tip, O, O, O, g); }
  } return M.geo();
}
function cypress(seed, H) { // a slim dark flame of many upright sprays, on a short trunk
  const M = new Mesher(4), R = seeded(seed), n = 11, rows = 9; tube(M, [[0, -.4, 0], [0, .7, 0]], [.13, .11], C(.15, .115, .085), 5);
  const W = t => .74 * Math.sin(Math.min(1, t * 1.9 + .32) * 1.571) * Math.pow(1 - t, .62) + .03; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const t = j / rows, a = (i + (j & 1) * .5 + R() * .4) / n * 6.2832, y = .35 + t * (H - .7), w = W(t) * (.86 + R() * .26), h = H / rows * (1.25 + R() * .7), k = .55 * (.8 + R() * .4), x = Math.cos(a), z = Math.sin(a), up = W(Math.min(1, t + h / H)) * .8, g = R(), c = C(.030 + g * .020, .050 + g * .028, .022 + g * .008);
    const l = [x * w - z * k * w, y, z * w + x * k * w], r = [x * w + z * k * w, y, z * w - x * k * w], tip = [x * up, y + h, z * up], out = [x * w * 1.16, y + h * .3, z * w * 1.16]; M.tri(l, out, tip, O, O, O, c); M.tri(out, r, tip, O, O, O, c); M.tri(l, r, out, O, O, O, c); } return M.geo();
}
function lamp() { const M = new Mesher(4); tube(M, [[0, -.4, 0], [0, .9, 0], [0, 1, 0], [0, 5.2, 0], [.12, 5.75, 0], [.5, 6.05, 0], [1.35, 6.15, 0]], [.085, .085, .055, .045, .04, .035, .03], STEEL, 6); block(M, 1.1, 1.75, 6.06, 6.18, -.13, .13, STEEL); block(M, 1.18, 1.68, 6.04, 6.065, -.09, .09, C(.7, .69, .62)); return M.geo(); }
function parasol() { // a straw parasol and two loungers
  const M = new Mesher(4), straw = C(.36, .27, .15), n = 14; tube(M, [[0, -.5, 0], [0, 2.35, 0]], [.04, .035], C(.24, .17, .10), 6);
  for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; M.tri([0, 2.55, 0], p(a, 1.35, 2.02), p(b, 1.35, 2.02), O, O, O, k & 1 ? straw : C(.31, .23, .13)); M.quad(p(a, 1.35, 2.02), p(b, 1.35, 2.02), p(b, 1.42, 1.80), p(a, 1.42, 1.80), O, O, O, O, straw); }
  for (const s of [-1, 1]) { const x = s * .85; block(M, x - .32, x + .32, .24, .30, -.35, 1.05, C(.60, .60, .58)); M.quad([x - .32, .29, -.35], [x + .32, .29, -.35], [x + .32, .72, -.95], [x - .32, .72, -.95], O, O, O, O, C(.09, .27, .42)); block(M, x - .28, x + .28, .30, .34, -.33, 1.0, C(.09, .27, .42)); for (const z of [-.25, .95]) for (const q of [-.28, .28]) block(M, x + q - .02, x + q + .02, -.05, .25, z - .02, z + .02, C(.5, .5, .5)); } return M.geo();
}
function boat(kind) { // bow towards -z; kind 0: small motor boat, 1: yacht with mast, 2: wooden fishing boat
  const M = new Mesher(4), L = [2.7, 4.6, 2.9][kind], W = [1.05, 1.5, 1.05][kind], F = [.75, 1.0, .62][kind], side = kind === 2 ? C(.62, .62, .58) : HULL, n = 9, rows = [], deck = [];
  for (let i = 0; i <= n; i++) { const t = i / n, z = L - 2 * L * t, w = W * (t < .45 ? .88 + .12 * t / .45 : Math.sqrt(Math.max(0, 1 - ((t - .45) / .55) ** 2.2))), h = F * (1 + .35 * t * t); rows.push([[-w, h, z], [-w * .95, h * .45, z], [-w * .6, -.3, z * .97], [0, -.45, z * .95], [w * .6, -.3, z * .97], [w * .95, h * .45, z], [w, h, z]]); deck.push([w * .95, h - .05, z]); }
  M.skin(rows, rows.map(r => r.map(() => O)), side); for (let i = 0; i < n; i++) { const a = deck[i], b = deck[i + 1]; M.quad([-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]], O, O, O, O, kind === 2 ? C(.27, .17, .09) : C(.52, .50, .45)); } { const r = rows[0]; for (let i = 1; i < 6; i++) M.tri(r[0], r[i], r[i + 1], O, O, O, side); }
  const glass = [9, 0, 0, 0]; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = rows[i][s < 0 ? 0 : 6], b = rows[i + 1][s < 0 ? 0 : 6], d = s * .012; M.quad([a[0] + d, a[1] - .1, a[2]], [b[0] + d, b[1] - .1, b[2]], [b[0] + d, b[1] - .2, b[2]], [a[0] + d, a[1] - .2, a[2]], O, O, O, O, kind === 2 ? C(.05, .18, .34) : C(.03, .07, .17)); }
  if (kind === 1) { block(M, -.85, .85, F, F + .5, -1.6, 1.2, HULL); block(M, -.87, .87, F + .15, F + .36, -1.4, .9, glass); tube(M, [[0, F, -.9], [0, 11.5, -.9]], [.07, .05], C(.55, .56, .56), 6); tube(M, [[0, F + 1.25, -.8], [0, F + 1.25, 3.3]], [.13, .11], C(.05, .10, .22), 6); for (const [x, z] of [[0, -4.5], [0, 4.4], [-1.35, -.6], [1.35, -.6]]) tube(M, [[x, F + .1, z], [0, 11.3, -.9]], [.012, .012], STEEL, 3); }
  else if (kind === 0) { block(M, -.7, .7, F, F + .35, -.9, .3, HULL); M.quad([-.7, F + .3, -.55], [.7, F + .3, -.55], [.6, F + .85, -.1], [-.6, F + .85, -.1], O, O, O, O, glass); block(M, -.22, .22, F - .1, F + .55, L - .1, L + .35, C(.02, .02, .025)); block(M, -.7, .7, F, F + .25, 1.0, 1.5, C(.45, .44, .40)); }
  else { block(M, -.5, .5, F, F + .75, .2, 1.2, C(.60, .60, .56)); tube(M, [[0, F, -.3], [0, 3.2, -.3]], [.045, .03], C(.27, .17, .09), 5); } return M.geo();
}
function seaplane() { // the flying boat on its mast in the middle of the harbour roundabout
  const M = new Mesher(4), w = C(.66, .67, .66), red = C(.50, .05, .04), body = [], fr = [[-5.2, .05, 1.0], [-4.9, .42, .9], [-3.6, .72, .72], [-1.5, .85, .62], [.6, .80, .66], [2.6, .55, .9], [4.6, .30, 1.2], [6.2, .12, 1.45]]; for (const [z, r, y] of fr) { const q = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.2832; q.push([Math.cos(a) * r * .82, y + Math.sin(a) * r * (Math.sin(a) < 0 ? 1.05 : .9), z]); } body.push(q); } M.skin(body, body.map(q => q.map(() => O)), w);
  tube(M, [[0, -7.5, .2], [0, -.2, .2]], [.26, .18], C(.42, .42, .40), 10); const wing = (x0, x1, y, z0, z1, t, e) => block(M, x0, x1, y - t, y + t, z0, z1, e); wing(-8.2, 8.2, 2.35, -1.4, .7, .11, w); for (const s of [-1, 1]) { wing(s * 6.9 - .02, s * 8.22, 2.35, -1.42, .72, .115, red); tube(M, [[s * 1.5, 2.55, -1.9], [s * 1.5, 2.55, .6]], [.36, .26], w, 9); block(M, s * 1.5 - .06, s * 1.5 + .06, 1.55, 3.55, -2.02, -1.96, C(.03, .03, .03)); block(M, s * 1.5 - 1, s * 1.5 + 1, 2.49, 2.61, -2.02, -1.96, C(.03, .03, .03)); tube(M, [[s * 6.4, .75, -1.6], [s * 6.4, .75, .9]], [.17, .1], w, 7); tube(M, [[s * 6.4, .8, -.3], [s * 6.4, 2.3, -.3]], [.04, .04], STEEL, 4); tube(M, [[s * .7, 1.2, -.3], [s * 2.6, 2.3, -.3]], [.05, .05], STEEL, 4); } block(M, -.55, .55, 1.4, 2.3, -1.2, .4, w); block(M, -.5, .5, 1.38, 1.75, -2.6, -1.9, [9, 0, 0, 0]);
  wing(-2.3, 2.3, 2.2, 5.1, 6.3, .07, w); M.quad([0, 1.4, 4.6], [0, 1.4, 6.4], [0, 3.6, 6.7], [0, 3.6, 5.7], O, O, O, O, red); return M.geo();
}

function horse() { // the horse on the big roundabout above the port of Alcúdia, rearing on its rock
  const M = new Mesher(4), h = C(.085, .055, .038), dark = C(.03, .022, .018), rock = [1, .97, 99, 99]; for (const [w, y0, y1] of [[1.7, -.6, .5], [1.25, .5, 1.0], [.85, 1, 1.35]]) block(M, -w, w, y0, y1, -w * 1.15, w * 1.15, rock);
  tube(M, [[0, 2.75, .95], [0, 3.0, .75], [0, 3.45, .25], [0, 3.95, -.25], [0, 4.3, -.55]], [.30, .52, .50, .50, .38], h, 10); tube(M, [[0, 4.15, -.5], [0, 4.85, -.75], [0, 5.35, -1.0]], [.36, .25, .18], h, 9); tube(M, [[0, 5.3, -.9], [0, 5.35, -1.3], [0, 5.05, -1.65]], [.19, .19, .10], h, 8); tube(M, [[0, 4.4, -.35], [0, 5.0, -.52], [0, 5.55, -.78]], [.10, .14, .08], dark, 6);
  for (const s of [-1, 1]) { tube(M, [[s * .28, 2.95, .7], [s * .34, 2.4, .45], [s * .33, 1.95, .8], [s * .32, 1.35, .7]], [.30, .20, .11, .10], h, 7); tube(M, [[s * .25, 4.05, -.5], [s * .3, 4.0, -1.05], [s * .29, 3.5, -1.2 - s * .12], [s * .29, 3.15, -1.0]], [.20, .13, .09, .08], h, 7); tube(M, [[s * .08, 5.45, -.92], [s * .1, 5.68, -.95]], [.05, .015], h, 4); }
  tube(M, [[0, 2.95, 1.05], [0, 2.9, 1.45], [0, 2.2, 1.6], [0, 1.6, 1.5]], [.08, .14, .15, .04], dark, 6); return M.geo();
}

const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const bounds = p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };

export function makeTown(world, kit, data, tiles, walk) {
  const { route, stream, land } = world, { solid, flat, hm, sm, rnd } = kit, H = (x, z) => land.height(x, z), low = world.q.level === 0;
  // paint and thin slabs lie just above the ground they are on
  const paint = hm.clone(); Object.assign(paint, { uniforms: hm.uniforms, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 });
  const im = kit.houseMat(VS), dm = mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: 'void main(){ outColor=vec4(1.); }' });
  const models = new Map(), model = (n, make) => { if (!models.has(n)) models.set(n, make()); return models.get(n); };
  const many = (n, make, list) => { const g0 = model(n, make), g = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 2); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; list.forEach((q, i) => { A.set(q.slice(0, 4), i * 4); B.set([q[4], q[5] ?? 1], i * 2); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); });
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iTurn', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = list.length; g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2 + 4, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 14); const o = new THREE.Mesh(g, im); o.userData.depth = dm; return o; };
  // set a list of [x, z, ...] down square by square; foot(q) gives [x, y, z, size, turn, tint] or null
  const strew = (n, make, list, r, foot, S = 192) => { const t = new Map(); for (const q of list) { const k = Math.floor(q[0] / S) + '_' + Math.floor(q[1] / S); if (!t.has(k)) t.set(k, []); t.get(k).push(q); } for (const [k, l] of t) { const [i, j] = k.split('_').map(Number); stream.add({ x: (i + .5) * S, z: (j + .5) * S, r, ground: 1, into: solid, *make() { const L = l.map(foot).filter(Boolean); return L.length ? many(n, make, L) : null; } }); } };
  const ro = {}, onRoad = kit.street.near, clear = (x, z, d) => { const q = onRoad(x, z, d + 2); return !q || q.d > d; };

  // ---- roundabouts: a flat ring of tarmac, the island, and what stands on it
  for (const o of route.rounds) { if (o.again && !o.arms?.some(Boolean)) continue; // again: only its arms are new
    const c = o.c || route.at(o.s, {}), y = c.y + .07, R = o.r, ri = R - 3.1, U = R * ROUND, P = (r, a, h = 0) => [c.x + Math.cos(a) * r, y + h, c.z + Math.sin(a) * r], N = 72;
    stream.add({ x: c.x, z: c.z, r: 900, ground: 1, into: flat, *make() {
      const G = new THREE.Group(), T = new Mesher(4), e = [0, 0, 99, 0]; // tarmac: the ring, then the two arms the ride uses, as wide as the lanes on them
      if (!o.again) for (let k = 0; k < N; k++) { const a = k / N * 6.2832, b = (k + 1) / N * 6.2832; T.quad(P(ri - .4, a), P(ri - .4, b), P(R + 3.6, b), P(R + 3.6, a), O, O, O, O, e); }
      const W = new Mesher(4), K = new Mesher(4), q = {}, S = u => u < 0 ? o.a + U + u : o.b - U + u /* u: metres from the middle */, edge = (u, dir, lat) => { route.lane(S(u), dir, q); const f = dir * route.hand; return [q.x - q.fz * lat * f, y, q.z + q.fx * lat * f]; }, mid = u => { const p = route.at(S(u), {}); return [p.x, y, p.z]; };
      for (const end of [-1, 1]) { if (o.arms && !o.arms[end < 0 ? 0 : 1]) continue; const n = 22; for (let i = 0; i < n; i++) { const u0 = end * (R * .15 + (U + 1.5 - R * .15) * i / n), u1 = end * (R * .15 + (U + 1.5 - R * .15) * (i + 1) / n); for (const d of [-1, 1]) { const a = edge(u0, d, 2.95), b = edge(u1, d, 2.95); if (d * end * route.hand < 0) T.quad(mid(u0), mid(u1), b, a, O, O, O, O, e); else T.quad(mid(u1), mid(u0), a, b, O, O, O, O, e); if (route.lane(S(u0), d, q) && Math.hypot(q.x - c.x, q.z - c.z) > R + .35) { const a1 = edge(u0, d, 2.6), b1 = edge(u1, d, 2.6), a2 = edge(u0, d, 2.72), b2 = edge(u1, d, 2.72), h = p => [p[0], p[1] + .015, p[2]]; W.quad(h(a1), h(b1), h(b2), h(a2), O, O, O, O, WHITE); } } }
        // the island that parts the two lanes, and the broken line where you give way
        const tip = mid(end * U * .97), a = [], b = []; for (let i = 0; i <= 8; i++) { const u = end * (R + 4.2 + (U * .97 - R - 4.2) * i / 8), lat = Math.max(-9, -1.15); const l = edge(u, 1, lat - .3), r = edge(u, -1, lat - .3); a.push(l); b.push(r); } const gap = Math.hypot(a[0][0] - b[0][0], a[0][2] - b[0][2]);
        if (gap > 1.2) { let j = 0; const up = p => [p[0], y + .14, p[2]]; for (let i = 0; i < 8; i++) { const g = Math.hypot(a[i + 1][0] - b[i + 1][0], a[i + 1][2] - b[i + 1][2]), ok = (a[i + 1][0] - b[i + 1][0]) * (a[0][0] - b[0][0]) + (a[i + 1][2] - b[i + 1][2]) * (a[0][2] - b[0][2]) > .2 * gap /* not past where the two lanes meet */; if (!ok || g < .25) break; K.quad(up(a[i]), up(a[i + 1]), up(b[i + 1]), up(b[i]), O, [1, 0], [1, 1], [0, 1], SLAB); for (const [p, r] of [[a[i], a[i + 1]], [b[i], b[i + 1]]]) K.quad(p, r, up(r), up(p), O, [1, 0], [1, .1], [0, .1], KERB); j = i + 1; } K.quad(a[0], b[0], up(b[0]), up(a[0]), O, [1, 0], [1, .1], [0, .1], KERB); K.quad(a[j], b[j], up(b[j]), up(a[j]), O, [1, 0], [1, .1], [0, .1], KERB); }
      }
      yield; if (!o.again) { for (const [r, w, on] of [[ri + .28, .12, 1], [R + 3.05, .2, .5]]) for (let k = 0; k < N * 2; k++) { if (on < 1 && k % 2) continue; const a = k / N * 3.1416, b = (k + 1) / N * 3.1416; W.quad(P(r, a, .015), P(r, b, .015), P(r + w, b, .015), P(r + w, a, .015), O, O, O, O, WHITE); }
      // the island: kerb, a ring of paving, then planted ground that rises to the middle
      const { rings, bed } = isle(o, c, y); for (let k = 0; k < N; k++) { const a = k / N * 6.2832, b = (k + 1) / N * 6.2832, arc = ri * 6.2832 / N; K.quad(P(ri, a, -.1), P(ri, b, -.1), P(ri, b, .16), P(ri, a, .16), O, [arc, 0], [arc, .1], [0, .1], KERB); rings.slice(1).forEach(([r, h], i) => K.quad(P(rings[i][0], a, rings[i][1]), P(rings[i][0], b, rings[i][1]), P(r, b, h), P(r, a, h), [k * arc, 0], [k * arc + arc, 0], [k * arc + arc, 1.4], [k * arc, 1.4], i ? [13, bed && i === 1 ? .5 : o.look === 'olives' ? .15 : .9, 0, 0] : SLAB)); } }
      const t = new THREE.Mesh(T.geo(), sm); t.renderOrder = .8; G.add(t); const w = new THREE.Mesh(W.geo(), paint); w.renderOrder = 1.2; G.add(w); if (!K.empty) G.add(new THREE.Mesh(K.geo(), hm)); return G; } }); if (o.again) continue;
    (world.isles ||= []).push(isle(o, c, y)); for (const L of world.plants?.layers || []) if (L.isle) L.cells.clear(); // plants.js grows grass and flowers on it
    // planting
    const top = .2 + Math.min(1.1, R * .035) * .8, palms = [], n = o.look === 'seaplane' ? 7 : o.look !== 'palms' ? 0 : Math.max(3, Math.round(ri / 4)); for (let k = 0; k < n; k++) { const a = k / n * 6.2832 + .4, r = ri * (o.look === 'seaplane' ? .72 : .52); palms.push([...P(r, a, top - .25), .82 + .3 * rnd(k, R), k * 2.1]); }
    stream.add({ x: c.x, z: c.z, r: 1100, ground: 1, into: solid, *make() { const G = new THREE.Group(); if (palms.length) G.add(many('palm0', () => palm(7, 6.4), palms)); if (o.look === 'horse') G.add(many('horse', horse, [[c.x, y + .9, c.z, 1.1, 2.2, 1]])); if (o.look === 'seaplane') G.add(many('plane', seaplane, [[c.x, y + 8.4, c.z, .95, .7, 1]])); return G; } });
    if (o.look === 'olives') for (let k = 0; k < 7; k++) { const p = P(k ? ri * .6 : 0, k * 1.05); (world.planted ||= []).push([p[0], p[2], .62 + .2 * rnd(k, 3), y + top - .3]); }
  }

  // ---- pavements beside the streets of the towns
  const homes = new Set(); for (const b of data.b.concat(data.old?.b || [])) { const c = b[2]; for (let i = 0; i < c.length; i += 2) homes.add(Math.floor(c[i] / 12) + '_' + Math.floor(c[i + 1] / 12)); } const home = (x, z) => { const a = Math.floor(x / 12), b = Math.floor(z / 12); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (homes.has((a + u) + '_' + (b + v))) return true; return false; }; // no pavement along a country road
  const sg = data.near; for (const t of tiles.values()) if (t.b.length >= 26 && t.r.length) stream.add({ x: t.x, z: t.z, r: 560, ground: 1, roads: t.r.some(l => kit.own.has(l[2])), into: flat, *make() {
    const M = new Mesher(4), lines = []; let m = 0; for (const [cl, hw, id, c] of t.r) { if (cl > 5 || cl === 4) continue; const pts = [...walk(c, 4)]; for (const s of [-1, 1]) { let was = null, run = 0; const ok = pts.map(([x, z, fx, fz]) => {
      const X = x - fz * (hw + 1.4) * s, Z = z + fx * (hw + 1.4) * s, bad = !home(X, Z) || world.junctions.on(X, Z) || kit.side(X, Z, id) || kit.side(x - fz * (hw + .3) * s, z + fx * (hw + .3) * s, id) || !clear(X, Z, 6.4) || kit.taken(id, x, z) || route.rounds.some(o => { const q = o.c ||= route.at(o.s, {}); return Math.hypot(q.x - X, q.z - Z) < o.r + 6; }); return !bad; });
      for (let i = 0; i < pts.length; i++) { const [x, z, fx, fz, l] = pts[i], X = x - fz * (hw + 1.4) * s, Z = z + fx * (hw + 1.4) * s; if (!ok[i]) { was = null; run = 0; continue; } if (!run) while (ok[i + run]) run++; if (run < 4) continue; // no stray slabs
      const h = Math.max(H(x - fz * hw * s, z + fx * hw * s), H(X, Z)) + .06, P = (w, u) => [x - fz * w * s, h + u, z + fx * w * s], a = P(hw + .02, -.12), b = P(hw + .02, .13), d = P(hw + 1.45, .15), e = P(hw + 1.45, -.5); const mid = P(hw + .75, .145); if (was && Math.hypot(was[4][0] - x, was[4][1] - z) < 6) { lines[lines.length - 1].push(mid); const L = l - was[5]; M.quad(was[1], b, d, was[2], [was[5], 0], [l, 0], [l, 1.45], [was[5], 1.45], SLAB); M.quad(was[0], a, b, was[1], [was[5], 0], [l, 0], [l, .12], [was[5], .12], KERB); M.quad(was[3], e, d, was[2], [was[5], 0], [l, 0], [l, .12], [was[5], .12], KERB); } else lines.push([mid]); was = [a, b, d, e, [x, z], l]; if (++m % 60 === 0) yield; } } } world.walks?.set('t' + t.x + ',' + t.z, lines);
    return M.empty ? null : new THREE.Mesh(M.geo(), hm); } });

  // ---- zebra crossings
  for (const [x, z, fx, fz, hw] of data.x || []) { const q = onRoad(x, z, 6), main = q && q.d < 3; stream.add({ x, z, r: 420, ground: 1, into: flat, *make() { const M = new Mesher(4), y = (u, v) => main ? route.at(q.s, ro).y + .10 - Math.abs(u) * .016 : H(x - fz * u + fx * v, z + fx * u + fz * v) + .085, p = (u, v) => [x - fz * u + fx * v, y(u, v), z + fx * u + fz * v]; for (let u = -hw + .3; u < hw - .3; u += 1) M.quad(p(u, -1.9), p(u + .5, -1.9), p(u + .5, 1.9), p(u, 1.9), O, O, O, O, WHITE); const o = new THREE.Mesh(M.geo(), paint); o.renderOrder = 1.3; return o; } }); }

  // ---- street lamps: where the map has them, and in a row along the road through each town
  const lamps = (data.lamp || []).map(([x, z]) => { const q = onRoad(x, z, 14); if (!q) return [x, z, 0]; const p = route.at(q.s, {}); return [x, z, Math.atan2(-(p.z - z), p.x - x)]; }), taken = new Set(lamps.map(l => Math.round(l[0] / 24) + '_' + Math.round(l[1] / 24)));
  kit.town.forEach((on, i) => { if (!on || i % 15 || route.turnings?.[i]) return; const p = route.p[i], f = route.f[i], s = -route.railSide(i * route.step) || (i % 30 ? 1 : -1), x = p[0] - f[1] * 4.75 * s, z = p[2] + f[0] * 4.75 * s; if (taken.has(Math.round(x / 24) + '_' + Math.round(z / 24)) || sg(x, z) || route.round(i * route.step, 2)) return; lamps.push([x, z, Math.atan2(-(p[2] - z), p[0] - x)]); });
  strew('lamp', lamp, lamps, low ? 260 : 480, ([x, z, a]) => clear(x, z, 3.4) ? [x, H(x, z), z, 1, a] : null);

  // ---- palms along the seafront and wherever the map has a tree in town
  strew('palm0', () => palm(7, 6.4), data.tree || [], low ? 420 : 800, ([x, z]) => clear(x, z, 3.6) && H(x, z) < 9 && !kit.track(x, z) ? [x, H(x, z), z, .8 + .5 * rnd(x, z), rnd(z, x) * 6.28] : null);

  // ---- cypresses, where an avenue of them leads up to a house
  strew('cypress', () => cypress(3, 9), data.cypress || [], low ? 420 : 900, ([x, z]) => [x, H(x, z), z, .78 + .4 * rnd(x, z), rnd(z, x) * 6.28]);

  // ---- swimming pools
  const wet = [12, 0, 0, 0]; for (const p of data.pool || []) stream.add({ x: p[0], z: p[1], r: 420, ground: 1, into: flat, *make() { const c = []; let y = -1e9; for (let i = 0; i < p.length; i += 2) { c.push(new THREE.Vector2(p[i], p[i + 1])); y = Math.max(y, H(p[i], p[i + 1])); } const M = new Mesher(4), mx = c.reduce((a, q) => a + q.x, 0) / c.length, mz = c.reduce((a, q) => a + q.y, 0) / c.length, out = c.map(q => { const d = Math.hypot(q.x - mx, q.y - mz) || 1; return [q.x + (q.x - mx) / d * .55, q.y + (q.y - mz) / d * .55]; });
    for (const f of THREE.ShapeUtils.triangulateShape(c, [])) M.tri(...f.map(i => [c[i].x, y + .06, c[i].y]), O, O, O, wet); c.forEach((q, i) => { const k = (i + 1) % c.length, r = c[k], a = out[i], b = out[k]; M.quad([q.x, y + .12, q.y], [r.x, y + .12, r.y], [b[0], y + .12, b[1]], [a[0], y + .12, a[1]], O, [1, 0], [1, .5], [0, .5], KERB); M.quad([a[0], y - .6, a[1]], [b[0], y - .6, b[1]], [b[0], y + .12, b[1]], [a[0], y + .12, a[1]], O, [1, 0], [1, .6], [0, .6], KERB); }); return new THREE.Mesh(M.geo(), hm); } });

  // ---- piers, with boats along both sides
  const boats = [[], [], []]; for (const p of data.pier || []) {
    const c = []; for (let i = 0; i < p.length; i += 2) c.push([p[i], p[i + 1]]); const [x0, x1, z0, z1] = bounds(p);
    stream.add({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: 1300, ground: 1, into: solid, *make() { const M = new Mesher(4), y = 1.22; for (const f of THREE.ShapeUtils.triangulateShape(c.map(q => new THREE.Vector2(...q)), [])) M.tri(...f.map(i => [c[i][0], y, c[i][1]]), ...f.map(i => c[i]), SLAB); c.forEach((a, i) => { const b = c[(i + 1) % c.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); M.quad([a[0], -1.5, a[1]], [b[0], -1.5, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], [0, 0], [L, 0], [L, 2.7], [0, 2.7], [1, .8, 99, 1]); }); return new THREE.Mesh(M.geo(), hm); } });
    c.forEach((a, i) => { const b = c[(i + 1) % c.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 9) return; const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; for (let u = 3; u < L - 2; u += 4.1) { const r = rnd(a[0] + u, a[1]); if (r > .82) continue; const k = r < .34 ? 0 : r < .70 ? 1 : 2, d = [3.6, 5.4, 3.8][k], q = s => [a[0] + tx * u - tz * d * s, a[1] + tz * u + tx * d * s], s = inside(p, ...[a[0] + tx * u - tz * 1, a[1] + tz * u + tx * 1]) ? -1 : 1; boats[k].push([...q(s), Math.atan2(tz * s, -tx * s) + Math.PI / 2, r]); } });
  }
  boats.forEach((l, k) => strew('boat' + k, () => boat(k), l, low ? 700 : 1300, ([x, z, a, r]) => { for (const [u, v] of [[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]]) if (H(x + u, z + v) > -.25) return null; return [x, -.02, z, .85 + r * .35, Math.atan2(-Math.sin(a), Math.cos(a)), .88 + .2 * rnd(z, x)]; }));

  // ---- parasols in rows on the wide parts of the beach
  const shade = []; for (const p of data.beach || []) { const [x0, x1, z0, z1] = bounds(p); for (let z = z0; z < z1; z += 4.6) for (let x = x0; x < x1; x += 4.6) if (rnd(Math.floor(x / 60), Math.floor(z / 60)) < .62 && inside(p, x, z) && inside(p, x + 3, z) && inside(p, x - 3, z) && inside(p, x, z + 3) && inside(p, x, z - 3)) shade.push([x, z]); }
  strew('parasol', parasol, shade, low ? 260 : 560, ([x, z]) => { const y = H(x, z); return y > .3 && y < 3 && clear(x, z, 7) ? [x, y, z, 1, 2.2 + rnd(x, z) * .3, .9 + .2 * rnd(z, x)] : null; });
  return { inside, bounds, strew, many, paint };
}
