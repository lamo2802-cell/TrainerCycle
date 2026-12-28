// The mountain reservoirs between Sa Calobra and Sóller. The shape and the water level come from the measured heights
// (source/isl/extra.py); the water is the sea's own, but still, deep and green. Also the dam, the old column by the
// Gorg Blau, and the white radar dome on the top of Puig Major, which is seen from half the island.
import * as THREE from './lib/three.module.min.js';
import { makeWater } from './skysea.js';
import { Mesher } from './stream.js';
import { C, O, tube, block } from './town.js';

// l: [level, x, z, cell, columns, rows, runs of (value, how many)]; value: metres from the shore, 0 on the shore, -1 no water
const read = l => { const v = new Float32Array(l[4] * l[5]); let k = 0; for (let i = 0; i < l[6].length; i += 2) { v.fill(l[6][i], k, k + l[6][i + 1]); k += l[6][i + 1]; } return { y: l[0], x: l[1], z: l[2], c: l[3], w: l[4], h: l[5], v }; };

export function makeLakes(world, kit, list) {
  const { stream, land } = world, { flat, solid, hm } = kit, lakes = list.map(read), m = lakes.length && makeWater(world.tex.wave);
  for (const L of lakes) { const n = L.w * L.h, cx = L.x + L.w * L.c / 2, cz = L.z + L.h * L.c / 2; stream.add({ x: cx, z: cz, r: 3200 + Math.max(L.w, L.h) * L.c / 2, into: flat, *make() {
    const P = new Float32Array(n * 3), D = new Float32Array(n), I = []; for (let i = 0; i < n; i++) { P[i * 3] = L.x + i % L.w * L.c; P[i * 3 + 1] = L.y; P[i * 3 + 2] = L.z + Math.floor(i / L.w) * L.c; D[i] = Math.max(0, L.v[i]); }
    for (let j = 0; j < L.h - 1; j++) { for (let i = 0; i < L.w - 1; i++) { const a = j * L.w + i, q = [a, a + L.w, a + 1, a + L.w + 1].map(k => L.v[k] >= 0); if (q[0] && q[1] && q[2]) I.push(a, a + L.w, a + 1); if (q[1] && q[2] && q[3]) I.push(a + 1, a + L.w, a + L.w + 1); } if (j % 40 === 39) yield; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('shore', new THREE.BufferAttribute(D, 1)); g.setIndex(I); const o = new THREE.Mesh(g, m); o.renderOrder = 9; return o; } }); }
  // nothing grows in the water
  const bare = world.bare; world.bare = (x, z) => { for (const L of lakes) { const i = Math.round((x - L.x) / L.c), j = Math.round((z - L.z) / L.c); if (i >= 0 && j >= 0 && i < L.w && j < L.h && L.v[j * L.w + i] >= 0 && land.height(x, z) < L.y + .3) return true; } return bare(x, z); };

  // the dam of the Gorg Blau, between the walls of the gorge just before the first tunnel
  if (lakes.some(L => Math.abs(L.y - 601.2) < .1)) stream.add({ x: -9018, z: 2339, r: 2600, ground: 1, into: solid, *make() {
    const M = new Mesher(4), a = [-9046, 2333], b = [-8988, 2341], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], N = 16, top = 613.6, e = [5, .9, 1, 1], P = (t, w, y) => { const o = w - 9 * 4 * t * (1 - t); return [a[0] + f[0] * l * t - f[1] * o, y, a[1] + f[1] * l * t + f[0] * o]; }; // it bows towards the water
    const uv = (p, t) => [t * l, p[1]], put = (t0, t1, w0, y0, w1, y1, k = e) => { const q = [P(t0, w0, y0), P(t1, w0, y0), P(t1, w1, y1), P(t0, w1, y1)]; M.quad(...q, [t0 * l, w0 + y0], [t1 * l, w0 + y0], [t1 * l, w1 + y1], [t0 * l, w1 + y1], k); };
    for (let i = 0; i < N; i++) { const s = i / N, t = (i + 1) / N; put(s, t, -2, 560, -2, top); put(s, t, 14, 560, 2, top); put(s, t, -2, top, 2, top); for (const w of [-2, 1.7]) { put(s, t, w, top, w, top + 1); put(s, t, w + .3, top, w + .3, top + 1); put(s, t, w, top + 1, w + .3, top + 1); } }
    return new THREE.Mesh(M.geo(), hm); } });

  if (lakes.some(L => Math.abs(L.y - 601.2) < .1)) {
    // the column from the sanctuary that the lake covered
    stream.add({ x: -9513.6, z: 2902.3, r: 500, ground: 1, into: solid, *make() { const M = new Mesher(4), y = land.height(-9513.6, 2902.3), e = C(.42, .37, .28); block(M, -.75, .75, y - .6, y + .25, -.75, .75, e); block(M, -.5, .5, y + .25, y + .5, -.5, .5, e); tube(M, [[0, y + .5, 0], [0, y + 1.6, 0], [0, y + 2.7, 0]], [.27, .26, .23], C(.47, .42, .33), 14); block(M, -.36, .36, y + 2.7, y + 2.95, -.36, .36, e); const g = M.geo(); g.translate(-9513.6, 0, 2902.3); return new THREE.Mesh(g, hm); } });
    ball(world, kit, -11654, 1445, 2790, 12); stream.add({ x: -11654, z: 2790, r: 14000, into: solid, *make() { const y = 1436, N = new Mesher(4); block(N, -10, 10, y - 25, y + 5, -10, 10, C(.55, .54, .50)); block(N, 66, 92, y - 40, y - 4, -128, -114, C(.60, .59, .55)); tube(N, [[78, y - 10, -120], [78, y + 34, -120]], [.7, .3], C(.55, .2, .15), 5); const g = N.geo(); g.translate(-11654, 0, 2790); return new THREE.Mesh(g, hm); } });
  }
}

// a white radar ball: middle at height y, radius R
function ball(world, kit, x, y, z, R, far = 14000) {
  world.stream.add({ x, z, r: far, into: kit.solid, *make() { const M = new Mesher(4), n = 24, m = 12, P = (i, j) => { const a = i / n * 6.2832, b = -.45 + (j / m) * (Math.PI / 2 + .45); return [x + Math.cos(a) * Math.cos(b) * R, y + Math.sin(b) * R, z + Math.sin(a) * Math.cos(b) * R]; };
    M.skin(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => P(i, j))), Array.from({ length: m + 1 }, () => Array.from({ length: n + 1 }, () => O)), C(.80, .80, .78)); return new THREE.Mesh(M.geo(), kit.hm); } });
}
// a hilltop radar station beside a road: the ball on its lattice tower, and radio masts (`dome`: [x, z, radius of the ball or
// -1 for a red and white mast or -2 for a grey one, height of the ground, height of the tower])
export function makeDomes(world, kit, list) {
  for (const [x, z, R, y, h] of list) { if (R > 0) ball(world, kit, x, y + h + R * .42, z, R, 9000);
    world.stream.add({ x, z, r: R > 0 ? 3000 : 5000, into: kit.solid, *make() { const M = new Mesher(4), n = R > 0 ? 8 : 4, r0 = R > 0 ? R * .72 : 1.1, r1 = R > 0 ? R * .72 : .45, w = R > 0 ? .13 : .06, m = Math.round(h / (R > 0 ? 3 : 1.5)), grey = C(.46, .47, .47), at = (i, k) => { const a = (i + .5) / n * 6.2832, r = r0 + (r1 - r0) * k / m; return [Math.cos(a) * r, y - .5 + (h + .5) * k / m, Math.sin(a) * r]; };
      for (let k = 0; k < m; k++) { const c = R === -1 ? Math.floor(k * 1.5 / 3.4) & 1 ? C(.78, .77, .74) : C(.62, .07, .05) : grey; for (let i = 0; i < n; i++) { tube(M, [at(i, k), at(i, k + 1)], [w, w], c, 4); tube(M, [at(i, k), at(i + 1, k + 1)], [w * .6, w * .6], c, 3); tube(M, [at(i, k + 1), at(i + 1, k + 1)], [w * .6, w * .6], c, 3); } }
      if (R > 0) tube(M, [[0, y + h - .2, 0], [0, y + h + .3, 0]], [R * .9, R * .9], grey, 20); else for (const [a, u] of [[.4, .72], [2.6, .8], [4.4, .66], [1.5, .9]]) block(M, Math.cos(a) * .8 - .25, Math.cos(a) * .8 + .25, y + h * u, y + h * u + 1.7, Math.sin(a) * .8 - .25, Math.sin(a) * .8 + .25, C(.72, .72, .70));
      const g = M.geo(); g.translate(x, 0, z); return new THREE.Mesh(g, kit.hm); } }); }
}
