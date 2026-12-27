// Everything that grows or lies on the hillside: Aleppo pine, holm oak, lentisk and rosemary scrub, carritx grass and
// loose limestone. Where each one goes comes from the satellite cover map. Close up they are real geometry; further out,
// flat cards photographed from the same models when the world loads.
import * as THREE from './lib/three.module.min.js';
import { U, mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, z, k) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

class Build { // position, normal, uv, extra(x: leaf 1 / bark 0, y: occlusion, z: sway)
  constructor() { this.p = []; this.n = []; this.u = []; this.e = []; this.i = []; }
  card(c, up, right, w, h, cell, nrm, ao, sway) {
    const k = this.p.length / 3, cx = cell % 4, cy = cell >> 2, pad = .006;
    for (const [a, b] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const bow = 0; this.p.push(c.x + right.x * a * w + up.x * (b * h + bow), c.y + right.y * a * w + up.y * b * h, c.z + right.z * a * w + up.z * b * h); const n = nrm.clone().addScaledVector(right, a * .7).addScaledVector(up, (b - .4) * .5).normalize(); this.n.push(n.x, n.y, n.z); this.u.push((cx + pad + (a + .5) * (1 - 2 * pad)) / 4, (cy + pad + (1 - b) * (1 - 2 * pad)) / 2); this.e.push(1, ao, sway * (.5 + b * .5)); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  limb(pts, r0, r1, seg = 6) {
    const k = this.p.length / 3, n = pts.length; let len = 0; const X = new THREE.Vector3(), Y = new THREE.Vector3(), T = new THREE.Vector3();
    for (let a = 0; a < n; a++) { T.subVectors(pts[Math.min(n - 1, a + 1)], pts[Math.max(0, a - 1)]).normalize(); X.set(0, 0, 1).cross(T); if (X.lengthSq() < .01) X.set(1, 0, 0); X.normalize(); Y.crossVectors(T, X); if (a) len += pts[a].distanceTo(pts[a - 1]); const r = r0 + (r1 - r0) * a / (n - 1);
      for (let s = 0; s <= seg; s++) { const q = s / seg * 2 * Math.PI, c = Math.cos(q), d = Math.sin(q); const v = X.clone().multiplyScalar(c).addScaledVector(Y, d); this.p.push(pts[a].x + v.x * r, pts[a].y + v.y * r, pts[a].z + v.z * r); this.n.push(v.x, v.y, v.z); this.u.push(s / seg * Math.max(1, Math.round(r0 * 6)), len * .8); this.e.push(0, .55 + .45 * a / n, 0); } }
    for (let a = 0; a < n - 1; a++) for (let s = 0; s < seg; s++) { const q = k + a * (seg + 1) + s; this.i.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); }
  }
  geo() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('extra', new THREE.Float32BufferAttribute(this.e, 3)); g.setIndex(this.i); return g; }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function puff(B, R, c, rad, n, size, cell, crown, crownR, flat = .7) { // a rounded clump of leafy cards
  for (let i = 0; i < n; i++) {
    const a = R() * 2 * Math.PI, y = R() * 1.7 - .7, s = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))), d = V(Math.cos(a) * s, y * flat, Math.sin(a) * s), k = .35 + .65 * Math.cbrt(R()); const pos = c.clone().addScaledVector(d, rad * k * .75);
    const up = d.clone().multiplyScalar(.9).add(V((R() - .5) * .7, .35 + R() * .3, (R() - .5) * .7)).normalize(); const rt = V(R() - .5, R() - .5, R() - .5).cross(up).normalize(); const out = pos.clone().sub(crown).divideScalar(crownR); const nrm = d.clone().multiplyScalar(.8).add(out).add(V(0, .25, 0)).normalize();
    const w = size * (.75 + R() * .5); const ao = Math.min(1, .28 + .55 * k * k * Math.min(1.1, out.length()) + .30 * Math.max(0, out.y)); pos.addScaledVector(up, -w * .45); B.card(pos, up, rt, w, w, typeof cell === 'number' ? cell : cell[Math.floor(R() * cell.length)], nrm, ao, .5);
  }
}
function pine(seed) {
  const R = rng(seed), B = new Build(), H = 7.5 + R() * 2.5, lean = V((R() - .5) * .35, 0, (R() - .5) * .35), tr = []; for (let i = 0; i <= 8; i++) { const t = i / 8; tr.push(V(lean.x * H * t * t + Math.sin(t * 5 + seed) * .16, t * H * .93, lean.z * H * t * t + Math.cos(t * 4 + seed) * .16)); }
  B.limb([tr[0].clone().add(V(0, -.6, 0)), ...tr], .26, .05, 8); const crown = V(lean.x * H * .6, H * .66, lean.z * H * .6), n = 17;
  for (let i = 0; i < n; i++) { const t = .34 + .62 * (i / n) + R() * .03, k = Math.min(7.99, t * 8), a = tr[Math.floor(k)].clone().lerp(tr[Math.floor(k) + 1], k % 1), an = i * 2.4 + R() * .8, L = (1.05 - Math.pow(Math.abs(t - .52) * 1.7, 1.6)) * H * .36 * (.75 + R() * .5), up = .18 + t * .5; const e = a.clone().add(V(Math.cos(an) * L, L * up, Math.sin(an) * L)), m = a.clone().lerp(e, .5).add(V(0, -L * .07, 0)); B.limb([a, m, e], .075 * (1.2 - t), .02, 4);
    puff(B, R, e, .95 + R() * .35, 34, .74, 0, crown, H * .42, .55); puff(B, R, m.clone().add(V((R() - .5) * .5, .25, (R() - .5) * .5)), .75, 16, .68, 0, crown, H * .42, .55); }
  puff(B, R, tr[8].clone().add(V(0, .1, 0)), 1.05, 36, .74, 0, crown, H * .42, .6); return { geo: B.geo(), h: H * 1.1, r: H * .52 };
}
function oak(seed) {
  const R = rng(seed), B = new Build(), H = 5 + R() * 1.8, crown = V(0, H * .55, 0); const n = 4; for (let s = 0; s < n; s++) { const a = s / n * 6.28 + R(), e = V(Math.cos(a) * H * .28, H * .6, Math.sin(a) * H * .28), m = e.clone().multiplyScalar(.5).add(V(0, .2, 0)); B.limb([V(Math.cos(a) * .12, -.5, Math.sin(a) * .12), m, e], .14, .04, 6); }
  for (let i = 0; i < 24; i++) { const y = 1 - 1.55 * (i + .5) / 24, s = Math.sqrt(Math.max(.05, 1 - y * y)), a = i * 2.4 + R() * .5, k = .72 + R() * .22, c = V(Math.cos(a) * s * H * .46 * k, H * .56 + y * H * .40 * k, Math.sin(a) * s * H * .46 * k); puff(B, R, c, 1.0 + R() * .3, 28, .62, [1, 6], crown, H * .45, .8); }
  return { geo: B.geo(), h: H * 1.12, r: H * .62 };
}
function shrub(seed, cell, w, h) { const R = rng(seed), B = new Build(), crown = V(0, h * .3, 0); for (let i = 0; i < 7; i++) { const a = i * 2.4 + R(), k = i ? .55 : 0; puff(B, R, V(Math.cos(a) * w * .5 * k, h * (.42 + R() * .16), Math.sin(a) * w * .5 * k), w * .30, 9, w * .40, cell, crown, w * .55, .85); } return { geo: B.geo(), h: h * 1.45, r: w * .85 }; }
function tuft(seed, cells, n, w, h) { const R = rng(seed), B = new Build(); for (let i = 0; i < n; i++) { const a = (i + R() * .5) / n * Math.PI, rt = V(Math.cos(a), 0, Math.sin(a)), up = V((R() - .5) * .35, 1, (R() - .5) * .35).normalize(); B.card(V((R() - .5) * w * .2, -.05, (R() - .5) * w * .2), up, rt, w * (.8 + R() * .4), h * (.8 + R() * .4), cells[i % cells.length], V(0, 1, 0), .85, 1); } return { geo: B.geo(), h, r: w * .6 }; }
function boulder(seed, det) {
  const R = rng(seed), g0 = new THREE.IcosahedronGeometry(1, det), p = g0.attributes.position, pl = []; for (let i = 0; i < 11; i++) pl.push([V(R() - .5, (R() - .35) * .9, R() - .5).normalize(), .55 + R() * .4]);
  const P = [], v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.15; for (const [n, d] of pl) { const q = v.dot(n); if (q > .05) r = Math.min(r, d / q); } r += Math.sin(v.x * 9 + seed) * Math.sin(v.y * 11) * Math.sin(v.z * 8 + 1) * .05; P.push(v.x * r * 1.15, v.y * r * .78, v.z * r); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); t.computeVertexNormals(); const fn = t.attributes.normal, m = new Map(), key = i => `${P[i * 3].toFixed(3)},${P[i * 3 + 1].toFixed(3)},${P[i * 3 + 2].toFixed(3)}`; for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || V(0, 0, 0); a.add(V(fn.getX(i), fn.getY(i), fn.getZ(i))); m.set(k, a); } const N = []; for (let i = 0; i < p.count; i++) { const a = m.get(key(i)).clone().normalize(); a.lerp(V(fn.getX(i), fn.getY(i), fn.getZ(i)), .35).normalize(); N.push(a.x, a.y, a.z); } g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return { geo: g, h: 1, r: 1 };
}

const PLACE = /* glsl */`in vec4 iPos; in vec4 iVar; // xyz + scale; rotation, tint, lean, fade seed
mat3 rotY(float a){ float c=cos(a),s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
vec3 sway(vec3 p,float k,float sc){ float t=uTime; float w=sin(t*1.3+iPos.x*.21+iPos.z*.17)*.6+sin(t*2.9+iPos.x*.5+p.x*1.7)*.25+sin(t*5.3+p.z*3.+p.y*2.)*.12; return vec3(.8,0.,.6)*w*k*sc; }`;
const DITHER = `float dth(vec2 p){ return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))); }`;
const LEAF_LIT = /* glsl */`
vec3 leafLit(vec3 alb,vec3 n,vec3 v,float sun,float ao,float trans){ float nl=dot(n,uSun); float dif=max(nl*.82+.18,0.); vec3 c=alb/PI*uSunCol*dif*sun*mix(.45,1.,ao); 
  float back=max(-dot(v,uSun),0.); c+=alb*vec3(1.25,1.25,.45)/PI*uSunCol*sun*trans*(.22*max(-nl*.6+.4,0.)+.65*pow(back,5.))*ao;
  c+=alb/PI*skyIrr(n)*ao; vec3 h=normalize(uSun+v); c+=uSunCol*.045*pow(max(dot(n,h),0.),18.)*sun*ao; return c; }`;

export class Plants {
  constructor(world) {
    this.w = world; const { q, tex } = world; this.q = q; this.time = { value: 0 };
    const img = t => { const c = new OffscreenCanvas(t.image.width, t.image.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(t.image, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    this.cover = [img(U.uNearS.value), img(U.uFarS.value), img(U.uNearL.value)];
    const S = { uLeaf: { value: tex.leaf }, uBarkC: { value: tex.bark_c }, uBarkN: { value: tex.bark_n }, uRockC: { value: tex.rock_c }, uRockN: { value: tex.rock_n } }; this.S = S; const D = q.plants;
    const tree = q.level >= 2 ? 85 : q.level ? 55 : 34, bush = q.level >= 2 ? 48 : q.level ? 32 : 18, far = [650, 1000, 1500, 1900][q.level];
    // layer: models, spacing, how far the solid models go, how far the cards go, colour
    this.layers = [
      { name: 'pine', reach: 3.6, models: [pine(3), pine(8), pine(21)], gap: 5.4, r0: tree, r1: far, cell: 64, tint: [.72, .66, .60], trans: .7, size: r => .62 + r * .62, want: (c, r) => c.d > 7.4 ? (c.t * .95 + (c.r < .4 && c.d < 60 ? .05 : .008)) * (r < .56 ? 1 : 0) : 0, cast: 1 },
      { name: 'oak', reach: 3.6, models: [oak(5), oak(17)], gap: 5.4, r0: tree * .9, r1: far * .85, cell: 64, tint: [.56, .50, .46], trans: .4, size: r => .5 + r * .62, off: 2.7, want: (c, r) => c.d > 7 ? (c.t * .9 + .02) * (r > .40 ? 1 : 0) : 0, cast: 1 },
      { name: 'lentisk', reach: 1.7, models: [shrub(4, 1, 1.5, .95), shrub(9, 6, 1.3, .8)], gap: 3.1 / Math.sqrt(D), r0: bush, r1: [130, 220, 340, 460][q.level], cell: 32, tint: [.66, .55, .46], trans: .45, size: r => .45 + r * r * 1.15, want: c => c.d > 5.0 ? (.26 + .22 * (1 - c.r) + .25 * c.t) * (c.s > 1.5 ? .3 : 1) : 0, cast: 1 },
      { name: 'rosemary', reach: 1.6, models: [shrub(14, 2, 1.0, .75)], gap: 2.5 / Math.sqrt(D), r0: bush * .8, r1: [70, 120, 190, 260][q.level], cell: 24, off: 1.1, tint: [.82, .72, .76], trans: .5, size: r => .4 + r * .75, want: c => c.d > 4.8 ? .32 + .06 * (1 - c.r) : 0, cast: 1 },
      { name: 'carritx', reach: 1.4, models: [tuft(2, [3], 6, 1.5, 1.15), tuft(6, [3, 4], 6, 1.4, 1.2)], gap: 1.75 / Math.sqrt(D), r0: [26, 42, 70, 90][q.level], r1: 0, cell: 16, off: .6, tint: [.92, .82, .74], trans: 1, size: r => .5 + r * .75, want: c => c.d > 4.6 ? (.44 + .14 * (1 - c.r)) * (1 - c.t * .7) * c.patch : 0, cast: 1 },
      { name: 'grass', models: [tuft(31, [4, 7], 3, .55, .42)], gap: .62 / Math.sqrt(D), r0: [0, 15, 24, 32][q.level], r1: 0, cell: 8, off: .2, tint: [.95, .82, .70], trans: 1, size: r => .5 + r * .8, want: c => c.d > 3.35 ? (c.d < 6 ? .5 : .55 * (1 - c.r * .7)) * (1 - c.t * .6) : 0 },
      { name: 'rock', rock: 1, reach: 2.4, models: [boulder(3, 3), boulder(11, 3), boulder(29, 3)], gap: 2.3 / Math.sqrt(D), r0: [45, 75, 120, 160][q.level], r1: 0, cell: 32, off: .9, size: r => .10 + Math.pow(r, 5) * 1.15, want: c => c.d > 4.7 ? .16 + .42 * c.r : 0, cast: 1 },
    ];
    this.group = new THREE.Group(); world.scene.add(this.group); this.group.userData.cast = true; this.group.userData.castMax = 9;
    for (const L of this.layers) { L.cells = new Map(); L.meshes = L.models.map((m, i) => this.solid(L, m, i)); if (L.r1) { this.photograph(L); L.card = this.cards(L); } }
    this.last = null;
  }
  roadDist(x, z) { // exact distance to the centre line; the baked map is only good to a metre or two
    if (!this.rg) { this.rg = new Map(); this.w.route.p.forEach((p, i) => { const k = Math.floor(p[0] / 16) * 4096 + Math.floor(p[2] / 16); let a = this.rg.get(k); if (!a) this.rg.set(k, a = []); a.push(p); }); }
    let b = 1e9; const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = this.rg.get((i + u) * 4096 + j + v); if (a) for (const p of a) b = Math.min(b, (p[0] - x) ** 2 + (p[2] - z) ** 2); } return Math.sqrt(b);
  }
  look(x, z) { // ground cover at a point
    const w = this.w, N = w.near, F = w.far, near = N.inside(x, z, 60), H = near ? N : F, S = this.cover[near ? 0 : 1], s = H.n * H.res, u = (x - H.x) / s, v = (z - H.z) / s, i = (Math.min(S.height - 1, v * S.height | 0) * S.width + Math.min(S.width - 1, u * S.width | 0)) * 4; let d = 40;
    if (near) { const L = this.cover[2]; const a = Math.min(L.width - 2, Math.max(0, u * L.width - .5)), b = Math.min(L.height - 2, Math.max(0, v * L.height - .5)), p = a | 0, q = b | 0, f = a - p, g = b - q, k = (q * L.width + p) * 4 + 2, o = L.width * 4; d = ((L.data[k] * (1 - f) + L.data[k + 4] * f) * (1 - g) + (L.data[k + o] * (1 - f) + L.data[k + o + 4] * f) * g) / 255 * 40; }
    if (near && d < 14) d = Math.min(d, this.roadDist(x, z));
    const e = near ? 1.5 : 8, y = w.terrain.height(x, z), sx = (w.terrain.height(x + e, z) - y) / e, sz = (w.terrain.height(x, z + e) - y) / e; const o = this._o || (this._o = {}); o.r = S.data[i] / 255; o.t = Math.min(1, S.data[i + 1] / 255 * 1.15); o.so = S.data[i + 2] / 255; o.d = d; o.y = y; o.s = Math.hypot(sx, sz); o.patch = .35 + 1.1 * h2(Math.floor(x / 7), Math.floor(z / 7), 5); return o;
  }
  cell(L, i, j, li) {
    const key = i * 65536 + j; let c = L.cells.get(key); if (c) return c; const n = Math.round(L.cell / L.gap), g = L.cell / n, out = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const X = i * n + a, Z = j * n + b, r1 = h2(X, Z, li * 7 + 1), r2 = h2(X, Z, li * 7 + 2), r3 = h2(X, Z, li * 7 + 3), r4 = h2(X, Z, li * 7 + 4), r5 = h2(X, Z, li * 7 + 5); const x = (X + .1 + r1 * .8) * g + (L.off || 0), z = (Z + .1 + r2 * .8) * g + (L.off || 0);
      if (!this.w.far.inside(x, z, 30)) continue; const c = this.look(x, z); if (c.y < .9 || c.s > (L.rock ? 2.2 : 1.7) || c.s > 1.0 && r1 > .5) continue; if (r3 >= L.want(c, r5)) continue; const size = L.size(r4); if (L.reach && c.d < 3.2 + L.reach * size) continue; if (L.rock && size > .45 && c.d < 6.5) continue; out.push(x, c.y - (L.rock ? size * .25 : c.s * .18 * size), z, size, r5 * 6.283, r2, L.rock ? c.s : r1, r4); }
    c = new Float32Array(out); L.cells.set(key, c); return c;
  }
  inst(g, n) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', a); g.setAttribute('iVar', b); g.instanceCount = 0; }
  solid(L, m, i) {
    const max = Math.min(26000, Math.ceil(Math.PI * L.r0 * L.r0 / (L.gap * L.gap) / L.models.length * 1.3) + 40); this.inst(m.geo, max); m.max = max; const R = { uFar: { value: L.r0 }, uCast: { value: 0 } };
    const vs = L.rock ? COMMON + PLACE + `uniform float uFar; out vec3 vP; out vec3 vN; out vec3 vO; void main(){ vec3 p=position*iPos.w; p.y*=.75+.5*iVar.y; p=rotY(iVar.x)*p; vO=position*iPos.w+iPos.xyz; vN=rotY(iVar.x)*normal; vP=p+iPos.xyz; float s=smoothstep(uFar,uFar*.8,distance(uCam,iPos.xyz)); vP=mix(iPos.xyz-vec3(0,.3,0),vP,s); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
      : COMMON + PLACE + `in vec3 extra; uniform float uFar; out vec3 vP; out vec3 vN; out vec2 vU; out vec3 vE; flat out vec2 vT; void main(){ vec3 p=position*iPos.w; p+=sway(p,extra.z*.055*(.3+p.y*.25),1.); p=rotY(iVar.x)*p; vN=rotY(iVar.x)*normal; vU=uv; vE=extra; vP=p+iPos.xyz; float d=distance(uCam,iPos.xyz); vT=vec2(iVar.y,${L.r1 ? 'smoothstep(uFar,uFar*.86,d)' : 'smoothstep(uFar,uFar*.7,d)'}); ${L.r1 ? '' : 'vP=mix(iPos.xyz,vP,vT.y); vT.y=1.;'} gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
    const fs = L.rock ? COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; uniform sampler2D uRockC,uRockN; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP); vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vO/3.1; vec4 c=texture(uRockC,q.zy)*w.x+texture(uRockC,q.xz)*w.y+texture(uRockC,q.xy)*w.z; vec4 a=texture(uRockN,q.zy),b=texture(uRockN,q.xz),e=texture(uRockN,q.xy); vec3 dn=vec3(0,a.y-.5,a.x-.5)*2.*w.x+vec3(b.x-.5,0,b.y-.5)*2.*w.y+vec3(e.x-.5,e.y-.5,0)*2.*w.z; vec3 L=groundL(vP.xz,nearW(vP.xz)); vec3 col=c.rgb*c.rgb*.82; float up=smoothstep(.0,.35,vP.y-groundH(vP.xz)); float s=castShadow(vP,n); outColor=vec4(haze(shade(col,normalize(n+dn*.9),v,.9,0.,L.x*s,mix(.45,1.,up)*L.y*(a.w*w.x+b.w*w.y+e.w*w.z)),vP),1.); }`
      : COMMON + SHADOW + GROUND + DITHER + LEAF_LIT + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; in vec3 vE; flat in vec2 vT; uniform sampler2D uLeaf,uBarkC,uBarkN; uniform vec3 uTint; uniform float uTrans;
void main(){ if(vT.y<dth(gl_FragCoord.xy)) discard; vec3 v=normalize(uCam-vP); vec3 n=normalize(vN); vec3 L=groundL(vP.xz,nearW(vP.xz)); vec3 o;
  if(vE.x>.5){ vec4 c=texture(uLeaf,vU); vec2 sz=fwidth(vU)*vec2(2048.,1024.); float lod=max(0.,.5*log2(max(dot(sz,sz)*.5,1e-4))); float a=c.a*(1.+lod*.28); if(a<.42) discard; 
    vec3 col=c.rgb*c.rgb*uTint*(.72+.56*vT.x); col=mix(col,col*vec3(1.35,1.05,.6),smoothstep(.8,1.,vT.x)*.6); float s=castShadow(vP+v*.05,n)*mix(L.x,1.,smoothstep(2.,9.,vP.y-groundH(vP.xz))*.5*step(.05,L.x)); o=leafLit(col,n,v,s,vE.y*mix(1.,L.y,.6),uTrans); }
  else { vec4 b=texture(uBarkC,vU); float s=castShadow(vP,n)*L.x; vec3 col=b.rgb*b.rgb*1.1; o=col/PI*(uSunCol*max(dot(n,uSun),0.)*s+skyIrr(n)*vE.y*.8); }
  outColor=vec4(haze(o,vP),1.); }`;
    const mt = mat({ uniforms: { ...this.S, ...R, uTint: { value: new THREE.Vector3(...(L.tint || [1, 1, 1])) }, uTrans: { value: L.trans || 0 } }, side: L.rock ? THREE.FrontSide : THREE.DoubleSide, vertexShader: vs, fragmentShader: fs });
    const o = new THREE.Mesh(m.geo, mt); o.frustumCulled = false; o.renderOrder = 2; o.userData.depth = L.rock ? mat({ uniforms: R, vertexShader: vs, fragmentShader: 'void main(){ outColor=vec4(1.); }' }) : mat({ uniforms: { ...this.S, ...R }, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: 'in vec2 vU; in vec3 vE; uniform sampler2D uLeaf; void main(){ if(vE.x>.5&&texture(uLeaf,vU).a<.42) discard; outColor=vec4(1.); }' });
    o.userData.skip = !L.cast; this.group.add(o); return o;
  }
  photograph(L) { // eight sides of every model, colour and normal, into one small atlas
    const r = this.w.renderer, C = this.q.level >= 2 ? 256 : 128, W = C * 8, H = C * L.models.length; const mk = () => new THREE.WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 0 }); L.atlas = [mk(), mk()]; for (const t of L.atlas) t.texture.anisotropy = 4;
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -60, 60);
    const ms = [0, 1].map(k => mat({ uniforms: { ...this.S, uTint: { value: new THREE.Vector3(...L.tint) } }, side: THREE.DoubleSide, vertexShader: 'in vec3 extra; out vec3 vN; out vec2 vU; out vec3 vE; void main(){ vN=normal; vU=uv; vE=extra; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `in vec3 vN; in vec2 vU; in vec3 vE; uniform sampler2D uLeaf,uBarkC; uniform vec3 uTint; void main(){ vec4 c=texture(uLeaf,vU); if(vE.x>.5){ if(c.a<.4) discard; c.rgb*=sqrt(uTint); } else c=texture(uBarkC,vU); outColor=${k ? 'vec4(normalize(vN)*.5+.5,vE.y)' : 'vec4(c.rgb,1.)'}; }` }));
    const old = r.getRenderTarget(); for (let k = 0; k < 2; k++) { const t = L.atlas[k]; r.setRenderTarget(t); r.setClearColor(k ? 0x80ff80 : new THREE.Color(.22, .26, .13), 0); r.clear(); t.scissorTest = true; L.models.forEach((m, i) => { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), ms[k]); for (const a of ['position', 'normal', 'uv', 'extra']) mesh.geometry.setAttribute(a, m.geo.attributes[a]); mesh.geometry.setIndex(m.geo.index); mesh.frustumCulled = false; sc.clear(); sc.add(mesh);
      for (let v = 0; v < 8; v++) { t.viewport.set(v * C, i * C, C, C); t.scissor.set(v * C, i * C, C, C); r.setRenderTarget(t); const a = v / 8 * 2 * Math.PI; cam.left = -m.r; cam.right = m.r; cam.bottom = -m.h * .04; cam.top = m.h; cam.position.set(Math.sin(a) * 10, 1.4, Math.cos(a) * 10); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); r.render(sc, cam); } }); }
    r.setRenderTarget(old); r.setClearColor(0, 1);
  }
  cards(L) {
    const n = L.models.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); L.cardMax = Math.min(70000, Math.ceil(Math.PI * L.r1 * L.r1 / (L.gap * L.gap) * .75)); this.inst(g, L.cardMax);
    const u = { uAt: { value: L.atlas[0].texture }, uAn: { value: L.atlas[1].texture }, uDim: { value: L.models.map(m => new THREE.Vector2(m.r, m.h)) }, uR: { value: new THREE.Vector2(L.r0, L.r1) }, uToSun: { value: 0 }, uTrans: { value: L.trans } }; L.cardU = u;
    const vs = COMMON + PLACE + /* glsl */`uniform vec2 uDim[${n}]; uniform vec2 uR; uniform float uToSun; out vec2 vU; out vec3 vP; flat out vec3 vT; flat out float vRot; out float vH;
void main(){ vec3 to=uToSun>.5?uSun*100.:uCam-iPos.xyz; float d=distance(uCam,iPos.xyz); vec2 f=normalize(to.xz+1e-4); int m=min(int(iVar.w*float(${n})),${n - 1}); vec2 dim=uDim[m]*iPos.w; vec3 rt=vec3(f.y,0.,-f.x); 
  float a=atan(f.x,f.y)-iVar.x; float s=floor(a/(2.*PI)*8.+.5); s=s-8.*floor(s/8.); vU=vec2((s+position.x*.496+.5)/8.,(float(m)+.004+position.y*.992)/float(${n}));
  float grow=1.-smoothstep(uR.y*.8,uR.y,d+iVar.y*uR.y*.12); vP=iPos.xyz+rt*position.x*dim.x+vec3(0.,(position.y*1.04-.04)*dim.y*mix(.6,1.,grow),0.); if(uToSun>.5) vP+=uSun*0.; vT=vec3(iVar.y,uToSun>.5?step(uR.x*.93,d):smoothstep(uR.x*.86,uR.x,d),grow); vRot=iVar.x; vH=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); if(grow<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
    const fs = COMMON + SHADOW + GROUND + DITHER + LEAF_LIT + PLACE.replace(/in vec4 iPos.*\n/, '').replace(/vec3 sway[\s\S]*$/, '') + /* glsl */`uniform sampler2D uAt,uAn; uniform float uTrans; in vec2 vU; in vec3 vP; flat in vec3 vT; flat in float vRot; in float vH;
void main(){ if(vT.y<=1.-dth(gl_FragCoord.xy)-.004||vT.z<dth(gl_FragCoord.yx+3.)) discard; vec4 c=texture(uAt,vU,-.6); if(c.a<.36) discard; c.rgb=min(c.rgb/c.a,1.); vec4 k=min(texture(uAn,vU)/c.a,1.); vec3 n=normalize(rotY(vRot)*(k.xyz*2.-1.)); vec3 v=normalize(uCam-vP); vec3 L=groundL(vP.xz,nearW(vP.xz)); vec3 col=c.rgb*c.rgb*(.72+.56*vT.x); col=mix(col,col*vec3(1.35,1.05,.6),smoothstep(.8,1.,vT.x)*.6); float s=castShadow(vP+uSun*.8,vec3(0,1,0)); outColor=vec4(haze(leafLit(col,n,v,L.x*s,k.a*mix(.8,1.,vH)*mix(1.,L.y,.6),uTrans),vP),1.); }`;
    const o = new THREE.Mesh(g, mat({ uniforms: u, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: fs })); o.frustumCulled = false; o.renderOrder = 3; const du = { ...u, uToSun: { value: 1 } }; o.userData.depth = mat({ uniforms: du, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: 'uniform sampler2D uAt; in vec2 vU; flat in vec3 vT; void main(){ if(vT.y<.5||texture(uAt,vU).a<.4) discard; outColor=vec4(1.); }' }); o.userData.farOnly = true; this.group.add(o); return o;
  }
  update(cam) {
    const p = cam.position; if (this.last && this.last.distanceToSquared(p) < 16) return; const first = !this.last; this.last = p.clone(); let li = 0;
    for (const L of this.layers) { li++; const C = L.cell, R = L.r1 || L.r0; if (!R) continue; const a0 = Math.floor((p.x - R) / C), a1 = Math.floor((p.x + R) / C), b0 = Math.floor((p.z - R) / C), b1 = Math.floor((p.z + R) / C); const sn = L.models.map(() => 0), S = L.models.map(m => [m.geo.attributes.iPos.array, m.geo.attributes.iVar.array]); let cn = 0; const K = L.card && [L.card.geometry.attributes.iPos.array, L.card.geometry.attributes.iVar.array]; const rs = (L.r0 + 5) ** 2, rc = (L.r0 * .86 - 5) ** 2, n = L.models.length;
      for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const dx = Math.max(i * C - p.x, 0, p.x - (i + 1) * C), dz = Math.max(j * C - p.z, 0, p.z - (j + 1) * C); if (dx * dx + dz * dz > R * R) continue; const c = this.cell(L, i, j, li);
        for (let k = 0; k < c.length; k += 8) { const d = (c[k] - p.x) ** 2 + (c[k + 1] - p.y) ** 2 + (c[k + 2] - p.z) ** 2; const m = Math.min(n - 1, c[k + 7] * n | 0);
          if (d < rs && sn[m] < L.models[m].max) { const s = sn[m]++ * 4, A = S[m][0], B = S[m][1]; A[s] = c[k]; A[s + 1] = c[k + 1]; A[s + 2] = c[k + 2]; A[s + 3] = c[k + 3]; B[s] = c[k + 4]; B[s + 1] = c[k + 5]; B[s + 2] = c[k + 6]; B[s + 3] = c[k + 7]; }
          if (K && d > rc && cn < L.cardMax) { const s = cn++ * 4, A = K[0], B = K[1]; A[s] = c[k]; A[s + 1] = c[k + 1]; A[s + 2] = c[k + 2]; A[s + 3] = c[k + 3]; B[s] = c[k + 4]; B[s + 1] = c[k + 5]; B[s + 2] = c[k + 6]; B[s + 3] = c[k + 7]; } } }
      const flush = (g, k) => { for (const a of ['iPos', 'iVar']) { const t = g.attributes[a]; t.clearUpdateRanges(); t.addUpdateRange(0, k * 4); t.needsUpdate = true; } g.instanceCount = k; }; L.models.forEach((m, i) => { flush(m.geo, sn[i]); L.meshes[i].visible = sn[i] > 0; }); if (L.card) { flush(L.card.geometry, cn); } L.count = [sn, cn];
      if (L.cells.size > 6000) { for (const k of L.cells.keys()) { const i = Math.round(k / 65536), j = k - i * 65536; if (Math.hypot((i + .5) * C - p.x, (j + .5) * C - p.z) > R * 1.5 + C) L.cells.delete(k); } }
    }
  }
}
