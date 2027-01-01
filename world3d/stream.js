// Things along the road (tarmac, walls, houses, signs) are built shortly before they come into view and thrown away once
// they are well behind. Building happens in slices, so no single picture waits for it.
import * as THREE from './lib/three.module.min.js';

export class Stream {
  constructor(land) { this.land = land; this.items = []; this.job = null; this.n = 0; }
  // o: { x, z, r: distance at which it is wanted, ground: needs the detailed land first, far: needs the wide land, make(): generator returning an object, into: parent }
  add(o) { o.obj = null; this.items.push(o); return o; }
  // the same thing again, because the world round it has changed: the old one stays until the new one is ready
  redo(o) { if (o.obj) o.fresh = false; else o.none = false; }
  drop(o) { if (!o.obj) return; o.into.remove(o.obj); o.obj.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.userData.own?.forEach(t => t.dispose()); } }); o.obj = null; }
  update(x, z, budget = 1.4) {
    const end = performance.now() + budget;
    if (budget > 50 || this.n++ % 20 === 0) for (const o of this.items) { o.away = Math.hypot(o.x - x, o.z - z); if (o.obj && o.away > o.r * 1.15 + 120) { delete o.fresh; this.drop(o); } }
    do {
      if (!this.job) { let best = null; for (const o of this.items) if ((!o.obj && !o.none || o.fresh === false) && o.away < o.r && (!best || o.away < best.away) && (!o.ground || this.land.ready(o.x, o.z)) && (!o.far || this.land.far.tile(o.x, o.z))) best = o; if (!best) return true; this.job = best; best.run = best.make(); }
      const s = this.job.run.next(); if (s.done) { const o = this.job; this.job = o.run = null; if (o.fresh === false) { delete o.fresh; this.drop(o); } if (s.value) { o.obj = s.value; o.into.add(s.value); s.value.updateMatrixWorld(true); } else o.none = true; }
    } while (performance.now() < end);
    return false;
  }
  fill(x, z) { while (!this.update(x, z, 1000)); }
}

export class Mesher { // collects quads and triangles: position, texture coordinates and four free numbers
  constructor(extra = 0) { this.P = []; this.T = []; this.I = []; this.E = []; this.N = null; this.extra = extra; }
  quad(a, b, c, d, ua, ub, uc, ud, e) { const k = this.P.length / 3; this.P.push(...a, ...b, ...c, ...d); this.T.push(...ua, ...ub, ...uc, ...ud); if (this.extra) for (let i = 0; i < 4; i++) this.E.push(...e); this.I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  tri(a, b, c, ua, ub, uc, e) { const k = this.P.length / 3; this.P.push(...a, ...b, ...c); this.T.push(...ua, ...ub, ...uc); if (this.extra) for (let i = 0; i < 3; i++) this.E.push(...e); this.I.push(k, k + 1, k + 2); }
  // rows of points joined into one smooth surface
  skin(rows, uvs, e) { const k = this.P.length / 3, w = rows[0].length; rows.forEach((r, j) => r.forEach((p, i) => { this.P.push(...p); this.T.push(...uvs[j][i]); if (this.extra) this.E.push(...e); })); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = k + j * w + i; this.I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } }
  get empty() { return !this.I.length; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); if (this.extra) g.setAttribute('info', new THREE.Float32BufferAttribute(this.E, this.extra)); g.setIndex(this.I); g.computeVertexNormals(); return g; }
}

// Work that can be done in one go or, for a turn at a junction, a little at a time: it is written as a generator
export const drain = g => { let r; while (!(r = g.next()).done); return r.value; };
