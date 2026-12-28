// Car parks around Broughton: rows of marked bays, a little over half of them taken. Where they are is from the map
// (lots.json, made by lots.py: the middle, the way the rows run, then rows of [corner, bays, side]); the rows are made up to fit.
import * as THREE from './lib/three.module.min.js';

const DEEP = 4.9, WIDE = 2.5; let all = [];
export async function load() { if (all.length) return; const r = await fetch(new URL('./land-broughton/lots.json', import.meta.url)); if (!r.ok) throw new Error('lots ' + r.status); all = await r.json(); }
export const byLot = (x, z) => all.some(l => Math.hypot(l[0] - x, l[1] - z) < 75);
export function makeLots(world, { Mesher, solid, hm, car, rnd }, line) {
  if (world.had.has('lots')) return; world.had.add('lots'); const { land, stream } = world;
  for (const [X, Z, ux, uz, rows] of all) stream.add({ x: X, z: Z, r: 480, ground: 1, into: solid, *make() {
    const M = new Mesher(4), full = .42 + rnd(X, Z) * .3, near = a => { let m = 1e9; for (let i = 0; i < road.length; i++) m = Math.min(m, Math.hypot(road[i][0] - a[0], road[i][2] - a[1])); return m; }; // fewer cars where only the roofs show
    const road = world.route.p.filter((p, i) => i % 5 === 0 && Math.hypot(p[0] - X, p[2] - Z) < 300);
    for (const [x, z, n, side] of rows) { const vx = -uz * side, vz = ux * side; // from the way in to the head of the bay
      for (let i = 0; i <= n; i++) { const a = [x + ux * WIDE * i, z + uz * WIDE * i]; line(M, a, [a[0] + vx * DEEP, a[1] + vz * DEEP]);
        if (i === n || rnd(a[0], a[1]) > full * (near(a) < 55 ? 1 : .35)) continue; const cx = a[0] + ux * WIDE / 2 + vx * 2.5, cz = a[1] + uz * WIDE / 2 + vz * 2.5, s = rnd(a[1], a[0]) < .75 ? 1 : -1, h = k => land.height(cx + vx * k, cz + vz * k);
        car(M, cx, cz, vx * s, vz * s, land.height(cx, cz) + .05, (h(1.3) - h(-1.3)) / 2.6 * s, rnd(a[0], 5)); }
      yield; }
    return M.empty ? null : new THREE.Mesh(M.geo(), hm); } });
}
