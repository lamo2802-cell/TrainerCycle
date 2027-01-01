// The open country of Mallorca beside the road: dry-stone walls along the fields, with gateways, tumbled places and rough
// stones on top, and wooden poles that carry a cable from farm to farm. The map does not say where these stand, so that is
// made up: field by field, on level ground, outside the towns, and clear of houses and of other roads.
import * as THREE from './lib/three.module.min.js';
import { Mesher } from './stream.js';
import { Wires, wireMat } from './wires.js';

const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const LEN = 120, STEP = 1.5, IN = 5.55, POLE = 46, WOOD = [11, .105, .078, .055];

export function makeCountry(world, kit, data, stone) {
  const { route, stream, land } = world, { solid, hm } = kit, low = world.q.level === 0, H = (x, z) => land.height(x, z), wm = wireMat(), c = {};
  const houses = new Map(); for (const b of data.b.concat(data.old?.b || [])) { const k = Math.floor(b[2][0] / 32) + '_' + Math.floor(b[2][1] / 32); if (!houses.has(k)) houses.set(k, []); houses.get(k).push(b[2]); }
  const house = (x, z, r) => { const a = Math.floor(x / 32), b = Math.floor(z / 32); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const h of houses.get((a + u) + '_' + (b + v)) || []) if (Math.hypot(h[0] - x, h[1] - z) < r) return true; return false; };
  const at = (s, x) => { const q = route.at(s, {}); return [q.x - q.fz * x, q.y, q.z + q.fx * x]; }, point = s => Math.max(0, Math.min(route.n - 1, Math.round(s / route.step)));
  const off = s => s < 8 || s > route.length - 8 || route.town?.[point(s)] || route.tunnelAt(s, 12) || route.round(s, 34) || route.again(s) || route.gaps.some(g => Math.abs(s - g) < 20);
  // nothing else there, and the ground goes on level with the road?
  const free = (s, x, more) => { const p = at(s, x), y = H(p[0], p[2]), q = at(s, x * 1.7); return Math.abs(y - p[1]) < .75 && Math.abs(H(q[0], q[2]) - y) < 1.3 && (world.sideGap?.(p[0], p[2]) ?? 9) > more && !world.bare(p[0], p[2]) && !world.junctions?.on(p[0], p[2]) && !kit.track?.(p[0], p[2]) && !house(p[0], p[2], 15); };
  // which wall stands beside this spot: every field has its own
  const field = (s, side) => { const a = at(s, 0), L = 150 + 90 * hash(Math.floor(a[0] / 900), Math.floor(a[2] / 900)), k = Math.floor(s / L); return { r: hash(k * 2 + (side > 0 ? 1 : 0), 17), h: .72 + .38 * hash(k, side + 5), gate: Math.abs(s - (k + .25 + .5 * hash(k, side + 9)) * L) < 2.1, k }; };
  const walled = (s, side) => { if (off(s)) return 0; const f = field(s, side); return f.r > .52 || f.gate || !free(s, side * (IN + .3), 2.2) ? 0 : f.h; };

  const walls = function* (s0, s1) {
    const M = new Mesher(), n = Math.round((s1 - s0) / STEP); for (const side of [-1, 1]) {
      const A = []; for (let i = 0; i <= n; i++) { const s = s0 + i * STEP, j = Math.round(s / STEP), h = walled(s, side); if (!h) { A.push(null); continue; } const old = hash(Math.floor(j / 5), side + 31) < .10 ? .42 : 1, w = .27 + hash(j, 3) * .04, a = at(s, side * IN), b = at(s, side * (IN + 2 * w)), y = Math.min(H(...[a[0], a[2]]), H(b[0], b[2])); A.push({ s, j, a, b, y, top: y + h * old + (hash(j, side + 41) - .5) * .14 }); if (i % 20 === 19) yield; }
      for (let i = 0; i < n; i++) { const P = A[i], Q = A[i + 1]; if (!P || !Q) { const E = P || Q; if (E) { const p = E.a, q = E.b, h = E.top; M.quad([p[0], E.y - .4, p[2]], [q[0], E.y - .4, q[2]], [q[0], h, q[2]], [p[0], h, p[2]], [0, 0], [.55, 0], [.55, h - E.y + .4], [0, h - E.y + .4]); } continue; }
        const u0 = P.s % 64, u1 = u0 + STEP, face = (p, q) => M.quad([p[0], P.y - .4, p[2]], [q[0], Q.y - .4, q[2]], [q[0], Q.top, q[2]], [p[0], P.top, p[2]], [u0, 0], [u1, 0], [u1, Q.top - Q.y + .4], [u0, P.top - P.y + .4]); face(P.a, Q.a); face(P.b, Q.b);
        M.quad([P.a[0], P.top, P.a[2]], [Q.a[0], Q.top, Q.a[2]], [Q.b[0], Q.top, Q.b[2]], [P.b[0], P.top, P.b[2]], [u0, 0], [u1, 0], [u1, .55], [u0, .55]);
        if (!low) for (let k = 0; k < 3; k++) { // stones on top, each a little different
          const r = m => hash(P.j * 3 + k, side * 7 + m), t0 = k / 3 + r(1) * .05, t1 = (k + 1) / 3 - .005 - r(2) * .03, o0 = -.05 + r(3) * .10, o1 = 1.05 - r(4) * .10, up = .06 + r(5) * .07; if (r(6) < .05) continue;
          const g = (t, o, h) => [P.a[0] + (Q.a[0] - P.a[0]) * t + (P.b[0] - P.a[0]) * o, P.top + (Q.top - P.top) * t + h, P.a[2] + (Q.a[2] - P.a[2]) * t + (P.b[2] - P.a[2]) * o], d = [[t0, o0], [t1, o0], [t1, o1], [t0, o1]], lo = d.map(q => g(...q, -.03)), hi = d.map(([t, o], m) => g(t + (t < .5 * (t0 + t1) ? .016 : -.016), o + (o < .5 ? .10 : -.10), up + (r(8 + m) - .5) * .06)), ou = r(7) * 3, ov = r(9) * 3;
          for (let m = 0; m < 4; m++) { const f = (m + 1) % 4; M.quad(lo[m], lo[f], hi[f], hi[m], [ou, ov], [ou + .4, ov], [ou + .4, ov + .14], [ou, ov + .14]); } M.quad(...hi, [ou, ov], [ou + .4, ov], [ou + .4, ov + .4], [ou, ov + .4]); } }
      yield; }
    return M.empty ? null : new THREE.Mesh(M.geo(), stone);
  };
  for (let s = 0; s < route.length; s += LEN) { const p = at(Math.min(route.length, s + LEN / 2), 0), e = Math.min(route.length, s + LEN); stream.add({ x: p[0], z: p[2], r: low ? 260 : 440, ground: 1, roads: 1, into: solid, make: () => walls(s, e) }); }

  // ---- poles: they keep to one side of the road for a long way, and the cable hangs from each to the next
  const line = i => { const s = i * POLE, k = Math.floor(s / 1380); return hash(k, 71) < .62 ? { side: hash(k, 73) < .5 ? -1 : 1, two: hash(k, 75) < .4, k } : null; };
  const stand = i => { const l = line(i), s = i * POLE + (hash(i, 77) - .5) * 5; if (!l || off(s)) return null; const x = l.side * (7.6 + hash(i, 79) * .5), p = at(s, x); if (!free(s, x, 1.2)) return null; land.sample(p[0], p[2], c); if (c.t > .35) return null; return { ...l, p: [p[0], H(p[0], p[2]), p[2]], h: 6.6 + hash(i, 81) * .7, lx: (hash(i, 83) - .5) * .28, lz: (hash(i, 85) - .5) * .28 }; };
  const tip = (o, d = 0) => [o.p[0] + o.lx, o.p[1] + o.h - .25 - d, o.p[2] + o.lz];
  for (let i = 1; i * POLE < route.length; i++) { if (!line(i)) continue; const q = at(i * POLE, 0); stream.add({ x: q[0], z: q[2], r: low ? 380 : 620, ground: 1, into: solid, *make() {
    const a = stand(i); if (!a) return null; const M = new Mesher(4), W = new Wires(), n = 7, ring = (r, t) => Array.from({ length: n + 1 }, (_, k) => [a.p[0] + a.lx * t + Math.cos(k / n * 6.2832) * r, a.p[1] - .5 + (a.h + .5) * t, a.p[2] + a.lz * t + Math.sin(k / n * 6.2832) * r]), O = [0, 0], tone = .8 + hash(i, 87) * .5, e = WOOD.map((v, k) => k ? v * tone : v);
    M.skin([ring(.15, 0), ring(.125, .5), ring(.095, 1), ring(.01, 1.002)], Array(4).fill(Array(n + 1).fill(O)), e); yield;
    const b = i * POLE + POLE < route.length ? stand(i + 1) : null; if (b && b.k === a.k) for (let k = 0; k <= (a.two ? 1 : 0); k++) W.sag(tip(a, k * .35), tip(b, k * .35), .75 + k * .12, .034);
    const G = new THREE.Group(); G.add(new THREE.Mesh(M.geo(), hm)); const w = W.mesh(wm); if (w) G.add(w); return G; } }); }
}
