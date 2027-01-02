// Everything that grows or lies on the hillside: Aleppo pine, holm oak, lentisk and rosemary scrub, carritx grass and
// loose limestone. Where each one goes comes from the satellite cover map. Close up they are real geometry; further out,
// flat cards photographed from the same models when the world loads.
import * as THREE from './lib/three.module.min.js';
import { U, mat, mode, eyeScene, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';
import { drain } from './stream.js';
import { ROUND } from './route.js';

function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, z, k) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

class Build { // position, normal, uv, extra(x: leaf 1 / bark 0, y: occlusion, z: sway)
  constructor() { this.p = []; this.n = []; this.u = []; this.e = []; this.i = []; }
  card(c, up, right, w, h, cell, nrm, ao, sway) {
    const k = this.p.length / 3, cx = cell % 4, cy = cell >> 2, pad = .006;
    for (const [a, b] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const bow = 0; this.p.push(c.x + right.x * a * w + up.x * (b * h + bow), c.y + right.y * a * w + up.y * b * h, c.z + right.z * a * w + up.z * b * h); const n = nrm.clone().addScaledVector(right, a * .7).addScaledVector(up, (b - .4) * .5).normalize(); this.n.push(n.x, n.y, n.z); this.u.push((cx + pad + (a + .5) * (1 - 2 * pad)) / 4, (cy + pad + (1 - b) * (1 - 2 * pad)) / 3); this.e.push(1, ao, sway * (.5 + b * .5)); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // r0 may also be a list with a thickness for every point; `furrow` makes the stem uneven all round, like an old trunk
  limb(pts, r0, r1, seg = 6, furrow = 0, turn = 0) {
    const list = Array.isArray(r0) ? r0 : null; if (list) r0 = Math.max(...list);
    const k = this.p.length / 3, n = pts.length; let len = 0; const X = new THREE.Vector3(), Y = new THREE.Vector3(), T = new THREE.Vector3();
    for (let a = 0; a < n; a++) { T.subVectors(pts[Math.min(n - 1, a + 1)], pts[Math.max(0, a - 1)]).normalize(); X.set(0, 0, 1).cross(T); if (X.lengthSq() < .01) X.set(1, 0, 0); X.normalize(); Y.crossVectors(T, X); if (a) len += pts[a].distanceTo(pts[a - 1]); const r = list ? list[a] : r0 + (r1 - r0) * a / (n - 1);
      for (let s = 0; s <= seg; s++) { const q = s / seg * 2 * Math.PI, c = Math.cos(q), d = Math.sin(q); const v = X.clone().multiplyScalar(c).addScaledVector(Y, d); let k = r; if (furrow) { const w = q + turn * a, h = Math.sin(w * 3) * .6 + Math.sin(w * 5 + 1.3) * .4, e = Math.cos(w * 3) * 1.8 + Math.cos(w * 5 + 1.3) * 2; k *= 1 + furrow * h; v.addScaledVector(X, d * furrow * e).addScaledVector(Y, -c * furrow * e).normalize(); } const o = X.clone().multiplyScalar(c).addScaledVector(Y, d); this.p.push(pts[a].x + o.x * k, pts[a].y + o.y * k, pts[a].z + o.z * k); this.n.push(v.x, v.y, v.z); this.u.push(s / seg * Math.max(1, Math.round(r0 * 6)), len * .8); this.e.push(0, .55 + .45 * a / n, 0); } }
    for (let a = 0; a < n - 1; a++) for (let s = 0; s < seg; s++) { const q = k + a * (seg + 1) + s; this.i.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); }
  }
  geo() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('extra', new THREE.Float32BufferAttribute(this.e, 3)); g.setIndex(this.i); return g; }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function puff(B, R, c, rad, n, size, cell, crown, crownR, flat = .7, face = 0, wild = 0) { // a rounded clump of leafy cards; `face`: how many show their flat side to the outside, the others stick out; `wild`: a ragged clump that runs into the next one, instead of a ball
  const ax = wild ? V(R() - .5, (R() - .5) * .6, R() - .5).normalize() : null, pull = wild ? (R() * .9 - .15) * wild : 0;
  for (let i = 0; i < n; i++) {
    const a = R() * 2 * Math.PI, y = R() * 1.7 - .7, s = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))), d = V(Math.cos(a) * s, y * flat, Math.sin(a) * s), k = .35 + .65 * Math.cbrt(R()); const pos = c.clone().addScaledVector(d, rad * k * .75); if (wild) { pos.addScaledVector(ax, d.dot(ax) * rad * pull); if (i % 5 === 0) pos.addScaledVector(d, rad * wild * .32 * R()); }
    let up = d.clone().multiplyScalar(.9).add(V((R() - .5) * .7, .35 + R() * .3, (R() - .5) * .7)).normalize(), rt = V(R() - .5, R() - .5, R() - .5).cross(up).normalize(); if (face && i < n * face) { const g = d.clone().add(V((R() - .5) * 1.1, (R() - .5) * .9, (R() - .5) * 1.1)).normalize(); up = V((R() - .5) * 1.5, .55 + R() * .5, (R() - .5) * 1.5); up.addScaledVector(g, -up.dot(g)).normalize(); rt = up.clone().cross(g).normalize(); } const out = pos.clone().sub(crown).divideScalar(crownR); const nrm = d.clone().multiplyScalar(wild ? .42 : .8).addScaledVector(out, wild ? 1.15 : 1).add(V(0, .25, 0)); if (wild) nrm.add(V((R() - .5) * .7, (R() - .5) * .5, (R() - .5) * .7)); nrm.normalize();
    const w = size * (.75 + R() * .5); const ao = Math.min(1, .28 + .55 * (wild ? .35 + .65 * k * k : k * k) * Math.min(1.1, out.length()) + .30 * Math.max(0, out.y)); pos.addScaledVector(up, -w * .45); B.card(pos, up, rt, w, w, typeof cell === 'number' ? cell : cell[Math.floor(R() * cell.length)], nrm, ao, .5);
  }
}
function pine(seed) {
  const R = rng(seed), B = new Build(), H = 7.5 + R() * 2.5, lean = V((R() - .5) * .35, 0, (R() - .5) * .35), tr = []; for (let i = 0; i <= 8; i++) { const t = i / 8; tr.push(V(lean.x * H * t * t + Math.sin(t * 5 + seed) * .16, t * H * .93, lean.z * H * t * t + Math.cos(t * 4 + seed) * .16)); }
  B.limb([tr[0].clone().add(V(0, -.6, 0)), ...tr], .26, .05, 8); const crown = V(lean.x * H * .6, H * .66, lean.z * H * .6), n = 17;
  for (let i = 0; i < n; i++) { const t = .34 + .62 * (i / n) + R() * .03, k = Math.min(7.99, t * 8), a = tr[Math.floor(k)].clone().lerp(tr[Math.floor(k) + 1], k % 1), an = i * 2.4 + R() * .8, L = (1.05 - Math.pow(Math.abs(t - .52) * 1.7, 1.6)) * H * .36 * (.75 + R() * .5), up = .18 + t * .5; const e = a.clone().add(V(Math.cos(an) * L, L * up, Math.sin(an) * L)), m = a.clone().lerp(e, .5).add(V(0, -L * .07, 0)); B.limb([a, m, e], .075 * (1.2 - t), .02, 4);
    puff(B, R, e, .95 + R() * .35, 34, .74, [0, 1], crown, H * .42, .55, 0, .6); puff(B, R, m.clone().add(V((R() - .5) * .5, .25, (R() - .5) * .5)), .75, 16, .68, [0, 1], crown, H * .42, .55, 0, .6); }
  puff(B, R, tr[8].clone().add(V(0, .1, 0)), 1.05, 36, .74, [0, 1], crown, H * .42, .6); return { geo: B.geo(), h: H * 1.1, r: H * .52 };
}
function oak(seed) { // a holm oak: two or three crooked stems from one foot, boughs that fork again, and a broad uneven crown
  const R = rng(seed), B = new Build(), H = 5 + R() * 1.8, crown = V(0, H * .56, 0), tips = [], n = 2 + (R() > .45), turn = R() * 6; const bend = (a, b, k) => a.clone().lerp(b, .5).add(V((R() - .5) * k, (R() - .3) * k * .6, (R() - .5) * k));
  B.limb([V(0, -.5, 0), V(0, .05, 0), V(.02, .34, 0), V(.03, .62, .02)], [.34, .27, .22, .05], 0, 9, .16, .3);
  for (let s = 0; s < n; s++) { const a = turn + s / n * 6.28 + R() * .7, out = .10 + R() * .09, fork = V(Math.cos(a) * H * out, H * (.29 + R() * .10), Math.sin(a) * H * out), foot = V(Math.cos(a) * .06, .12, Math.sin(a) * .06), m = bend(foot, fork, .34); B.limb([foot, m, fork], [.17, .135, .11], 0, 7, .10, .4);
    for (let j = 0; j < 3; j++) { const b = a + (j - 1) * 1.05 + (R() - .5) * .5, r = H * (.24 + R() * .12), e = V(Math.cos(b) * r, H * (.52 + R() * .24), Math.sin(b) * r), q = bend(fork, e, .5); B.limb([fork.clone().lerp(m, .06), q, e], [.085, .055, .025], 0, 5); const t = q.clone().add(V((R() - .5) * 1.5, .5 + R() * .7, (R() - .5) * 1.5)); B.limb([q, t], .035, .012, 4); tips.push(e, t); } }
  const lump = a => 1 + .13 * Math.sin(a * 2 + seed) + .09 * Math.sin(a * 3 + seed * 2.3); for (let i = 0; i < 27; i++) { const y = 1 - 1.5 * (i + .5) / 27, s = Math.sqrt(Math.max(.05, 1 - y * y)), a = i * 2.4 + R() * .9, k = Math.min(.93, (.58 + R() * .40) * lump(a)), c = V(Math.cos(a) * s * H * .47 * k, H * .57 + y * H * .40 * k + (R() - .5) * .3, Math.sin(a) * s * H * .47 * k); puff(B, R, c, .72 + R() * R() * 1.0, 21, .78, [2, 2, 3], crown, H * .45, .70, .55, .8); }
  return { geo: B.geo(), h: H * 1.12, r: H * .66 };
}
function shrub(seed, cell, w, h) { const R = rng(seed), B = new Build(), crown = V(0, h * .3, 0); for (let i = 0; i < 7; i++) { const a = i * 2.4 + R(), k = i ? .55 : 0; puff(B, R, V(Math.cos(a) * w * .5 * k, h * (.42 + R() * .16), Math.sin(a) * w * .5 * k), w * .32, 11, w * .52, cell, crown, w * .55, .85, .4); } return { geo: B.geo(), h: h * 1.45, r: w * .85 }; }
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
  c+=alb/PI*(skyIrr(n)+uSunCol*(vec3(.15,.125,.09)*(.6-.4*n.y)+vec3(.20,.165,.095)*trans*trans*(1.-sun)))*ao; /* the last part: in the shade thin leaves and grass still pass on light from the sunny ground around */ vec3 h=normalize(uSun+v); c+=uSunCol*alb*.16*pow(max(dot(n,h),0.),12.)*sun*ao; return c; }`;

// Sunlight reaching a leaf when it is too far away for its own shadows to be drawn: neighbours come from the shadow map
// (sampled just outside this plant), the plant's own shade from the leaf's direction and depth in the crown. The solid
// models ease into this before they hand over to the flat cards, so the two always match in brightness.
const FAR_SUN = /* glsl */`float farSun(vec3 p,vec3 n,float ao,float out_,float base){ return castShadow(p+uSun*out_,vec3(0.))*base*mix(.24,.95,smoothstep(-.35,.8,dot(n,uSun)))*mix(.30,1.,ao); }
float sunBase(float l,float h){ return mix(l,1.,smoothstep(2.,9.,h)*.5*step(.05,l)); }
vec3 vary(vec3 c,float t){ c*=.72+.56*t; return mix(c,c*vec3(1.35,1.05,.6),smoothstep(.8,1.,t)*.6); }`;
// Every leaf in the sprites faces its own way; the scan's leaf directions turn into light and shade within a card.
const LEAF_N = /* glsl */`uniform sampler2D uLeafN;
vec3 leafN(vec3 n,vec3 p,vec2 u){ vec3 px=dFdx(p),py=dFdy(p); vec2 a=dFdx(u),b=dFdy(u); float d=a.x*b.y-b.x*a.y; vec3 T=(px*b.y-py*a.y)*sign(d),B=(px*b.x-py*a.x)*sign(d); vec2 m=texture(uLeafN,u).xy*2.-1.; return normalize(n+(normalize(T+1e-9)*m.x+normalize(B+1e-9)*m.y)*.95); }`;
// With multisampling a leaf covers part of a pixel (alpha to coverage), so edges are soft and small leaves stay separate;
// without it a pixel is leaf or not. Cards seen almost edge on would show as straight streaks and are left out.
const soft = q => q.msaa ? 1 : 0;
const EDGE = /* glsl */`float cover(float a,float cut){ return clamp((a-cut)/max(fwidth(a),.08)+.5,0.,1.); }
float sliver(vec3 q,vec3 v){ vec3 g=cross(dFdx(q),dFdy(q)); return abs(dot(g,v))/max(length(g),1e-12); }`;
// leaves that have turned: fall: [one colour, another, how much of it has turned]. Every tree has its own mix, and some of it is greener
const turn = (L, card) => mode.fall && L.fall ? ` { float a=dot(col,vec3(.3,.6,.1)),t=fract(vT.x*7.31),g=vnoise(vec2(vP.x+vP.z*.6,vP.y*1.1+vP.z*.5)*.9); vec3 f=mix(vec3(${L.fall[0]}),vec3(${L.fall[1]}),clamp(t*1.2-.3+g*.5,0.,1.)); col=mix(col,f*clamp(a*12.,.35,1.9),clamp(smoothstep(0.,.45,${L.fall[2].toFixed(2)}+(g-.5)*.9-t*.45)+.12,0.,1.)${card ? '*smoothstep(1.,1.07,c.g/max(c.r,.01))' : ''}); }` : ''; // on a card the trunk is in the same picture, and stays as it is
// spring: bloom: [colour of the blossom, how much of it there is, the share of the plants that have any]; fresh: young leaves are paler
const maying = (L, card) => mode.crop === 'YOUNG' ? `${L.fresh ? ` col*=mix(vec3(1.),vec3(${L.fresh}),${card ? 'smoothstep(1.,1.07,c.g/max(c.r,.01))' : '1.'});` : ''}${L.bloom ? ` if(fract(vT.x*13.7)<${L.bloom[2].toFixed(2)}){ float m=${L.bloom[1].toFixed(2)}*smoothstep(.20,.62,vnoise(vP.xz*.06+3.)*.8+vnoise(vP.xz*.5)*.3)+.15*n.y,F=${card ? '18.' : '44.'},k=(vnoise(vP.xy*F)+vnoise(vP.zy*F+7.)+vnoise(vP.xz*F+3.))*.21+(vnoise(vP.xy*5.+1.)+vnoise(vP.zy*5.))*.185,f=smoothstep(.70-m*.26,.76-m*.26,k); col=mix(col,vec3(${L.bloom[0]})*(.62+.5*vnoise(vP.xy*F*1.7+vP.z*9.)),f*.9${card ? '*smoothstep(1.,1.07,c.g/max(c.r,.01))' : ''}); }` : ''}` : '';
// frost on leaves and twigs, or snow lying on top of them
const rime = n => mode.snow ? ` col=mix(col,SNOW,.06+.80*smoothstep(.10,.85,${n}.y));` : mode.frost ? ` col=mix(col,RIME*clamp(.5+dot(col,vec3(.3,.6,.1))*5.,.5,1.1),.27+.35*clamp(${n}.y,0.,1.));` : '';
const BARK_N = LEAF_N.replace('uLeafN;', 'uBarkN;').replace('leafN(', 'barkN(').replace('uLeafN,', 'uBarkN,').replace('*.95', '*1.1');
// The scan is the bark of a pine. Other trees keep its cracks and get their own colour (`bark`), with less difference between light and dark.
const barkTone = L => L.bark ? `mix(vec3(1.),col/max(dot(col,vec3(.3,.6,.1)),.003),.18)*vec3(${L.bark})*pow(dot(col,vec3(.3,.6,.1))/.045+.02,.55)` : 'mix(vec3(dot(col,vec3(.3,.6,.1))),col,.55)*1.15';
const VIEWS = 16, fade = q => q.lite ? .90 : .70; // flat cards hold this many sides of a plant; solid models fade out over the last part of their range

// flat bare soil is farmland: hardly any scrub on it
const field = c => 1 - .94 * Math.min(1, Math.max(0, c.so - .12) * 2.6);

// orchards, vineyards, reed beds and fields under crops, as outlines from the map: 0, 1, 2, 3
class Fields {
  constructor(list) { this.grid = new Map(); this.add(list); }
  add(list) { list.forEach(([kind, c]) => { let a = 1e9, b = -1e9, e = 1e9, f = -1e9, long = 0, dir = 0; for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) { a = Math.min(a, c[i]); b = Math.max(b, c[i]); e = Math.min(e, c[i + 1]); f = Math.max(f, c[i + 1]); const l = Math.hypot(c[i] - c[j], c[i + 1] - c[j + 1]); if (l > long) { long = l; dir = Math.atan2(c[i + 1] - c[j + 1], c[i] - c[j]); } } const o = { kind, c, x0: a, x1: b, z0: e, z1: f, cos: Math.cos(dir), sin: Math.sin(dir), r: h2(Math.round(a), Math.round(e), 77) }; for (let v = Math.floor(e / 64); v * 64 < f; v++) for (let u = Math.floor(a / 64); u * 64 < b; u++) { const k = u * 65536 + v; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(o); } }); }
  in(o, x, z) { if (x < o.x0 || x > o.x1 || z < o.z0 || z > o.z1) return false; const p = o.c; let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
  near(x0, z0, x1, z1) { const s = new Set(); for (let v = Math.floor(z0 / 64); v * 64 < z1; v++) for (let u = Math.floor(x0 / 64); u * 64 < x1; u++) for (const o of this.grid.get(u * 65536 + v) || []) if (o.x0 < x1 && o.x1 > x0 && o.z0 < z1 && o.z1 > z0) s.add(o); return [...s]; }
}
function orchard(seed, orange) { // an old olive with a split trunk, or a round orange tree
  const R = rng(seed), B = new Build(), H = orange ? 3 : 4.2, crown = V(0, H * .62, 0);
  if (orange) B.limb([V(.1, -.4, 0), V(.05, H * .28, 0), V(0, H * .6, 0)], .1, .05, 6);
  else { // a short, stout, furrowed trunk that opens into a few crooked boughs
    const knot = V((R() - .5) * .3, H * .27, (R() - .5) * .3); B.limb([V(0, -.4, 0), V(.06, .06, -.04), V(-.06, .45, .05), knot, knot.clone().add(V(.02, .26, .01))], [.60, .42, .30, .25, .05], 0, 14, .20, .45);
    for (let s = 0; s < 4; s++) { const a = s * 1.57 + R(), e = V(Math.cos(a) * H * .27, H * (.62 + R() * .12), Math.sin(a) * H * .27), dir = V(Math.cos(a), 0, Math.sin(a)), from = knot.clone().addScaledVector(dir, .07).add(V(0, -.10, 0)), m = from.clone().lerp(e, .38).addScaledVector(dir, .12).add(V(Math.sin(a) * .20 * (R() + .3), .04, -Math.cos(a) * .20 * (R() + .3))), m2 = from.clone().lerp(e, .70).add(V((R() - .5) * .3, .10, (R() - .5) * .3)); B.limb([from, m, m2, e], [.21, .125, .08, .03], 0, 7, .12, .5); for (const u of [-1, 1]) { const t = m2.clone().add(V(Math.cos(a + u) * .55, .25 + R() * .4, Math.sin(a + u) * .55)); B.limb([m, m.clone().lerp(t, .5).add(V(0, .07, 0)), t], .06, .015, 4); } }
  }
  const k = orange ? 12 : 15; for (let i = 0; i < k; i++) { const y = 1 - 1.5 * (i + .5) / k, s = Math.sqrt(Math.max(.05, 1 - y * y)), a = i * 2.4 + R() * .5, q = orange ? .8 : .58 + R() * .46; puff(B, R, V(Math.cos(a) * s * H * .42 * q, H * .62 + y * H * .34 * q, Math.sin(a) * s * H * .42 * q), orange ? .75 : .62 + R() * .50, orange ? 22 : 17, orange ? .66 : .62, orange ? [2, 2, 3] : [10, 11], crown, H * .45, .8, .5, orange ? .35 : .8); } return { geo: B.geo(), h: H * 1.12, r: H * .62 };
}

// bougainvillea or jasmine against a wall: taller than it is deep, bushy at the top, a few bare stems at the foot
function climber(seed) {
  const R = rng(seed), B = new Build(), crown = V(0, 1.5, 0); for (let i = 0; i < 4; i++) { const x = (R() - .5) * .3, X = (R() - .5) * 1.7; B.limb([V(x, -.3, 0), V(x + (X - x) * .3, .8, .04), V(X, 1.9, 0)], .035, .012, 4); }
  for (let i = 0; i < 18; i++) { const y = .30 + 2.3 * Math.pow((i + .5) / 18, .7), w = .45 + .75 * Math.min(1, y / 1.7), c = V((R() - .5) * 2 * w, y, (R() - .5) * .22); puff(B, R, c, .42 + R() * .14, 13, .42, [2, 2, 3, 4], crown, 1.3, .8, .7); }
  return { geo: B.geo(), h: 3, r: 1.35 };
}
// geraniums in a clay pot
function potted(seed, cell) { const R = rng(seed), B = new Build(); B.limb([V(0, 0, 0), V(0, .15, 0), V(0, .30, 0)], .13, .19, 7); for (let i = 0; i < 4; i++) { const a = i * 1.7 + R(); puff(B, R, V(Math.cos(a) * .13, .42 + R() * .1, Math.sin(a) * .13), .17, 8, .27, cell, V(0, .34, 0), .3, .85, .4); } return { geo: B.geo(), h: .75, r: .36 }; }
// a cypress: a slim dark flame, dense sprays pressed close round one straight stem
function cypress(seed) { const R = rng(seed), B = new Build(), H = 9, crown = V(0, H * .4, 0); B.limb([V(0, -.5, 0), V(0, .75, 0), V(0, 1.1, 0), V(0, 2.6, 0), V(0, 5, 0), V(0, 7.4, 0), V(0, 8.6, 0)], [.16, .13, .15, .22, .20, .11, .02], 0, 7); // thick inside the leaves: dark there, and it hides what stands behind
  const n = 26; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = .55 + t * (H - .75), w = .84 * Math.pow(Math.sin(Math.min(1, t * 1.5 + .24) * 1.571), .8) * Math.pow(1 - t, .55) * (.9 + R() * .22), a = i * 2.4 + R() * .6, o = w * .45; puff(B, R, V(Math.cos(a) * o, y, Math.sin(a) * o), w * .68 + .10, 12, .52 + w * .42, [0, 1], V(0, y - .9, 0), .75, .62, .35, .5); }
  return { geo: B.geo(), h: H * 1.05, r: 1.0 }; }
// a low cushion of bedding flowers
function mound(seed, cell) { const R = rng(seed), B = new Build(), crown = V(0, .08, 0); for (let i = 0; i < 3; i++) { const a = i * 2.1 + R(); puff(B, R, V(Math.cos(a) * .15, .17 + R() * .05, Math.sin(a) * .15), .17, 7, .34, cell, crown, .34, .85, .4); } return { geo: B.geo(), h: .42, r: .42 }; }
// oleander: many stems from one foot, leafy from the ground up
function oleander(seed) { const R = rng(seed), B = new Build(), crown = V(0, .5, 0); for (let i = 0; i < 6; i++) { const a = i * 1.05 + R() * .5, k = .35 + R() * .3; B.limb([V(Math.cos(a) * .08, -.2, Math.sin(a) * .08), V(Math.cos(a) * k * .5, .6, Math.sin(a) * k * .5), V(Math.cos(a) * k, 1.25, Math.sin(a) * k)], .028, .010, 4); }
  for (let i = 0; i < 8; i++) { const y = .24 + 1.28 * Math.pow((i + .5) / 8, .85), w = .62 * Math.sin(Math.min(1, .35 + y / 1.9) * 2.5) + .14, a = i * 2.4 + R(), k = .45 + R() * .55; puff(B, R, V(Math.cos(a) * w * k, y, Math.sin(a) * w * k), .36, 7, .46, [3, 2, 4], crown, .95, .8, .6); } return { geo: B.geo(), h: 1.9, r: .95 }; }
// what flowers on them: every plant has its own colour, in clumps
const bloom = (a, b, c, cut, n) => ` { vec3 q=vP*vec3(1.,1.,1.); float s=vnoise(vec2(q.x+q.z*.7,q.y)*${n})*.55+vnoise(vec2(q.x-q.z*.6,q.y*1.1)*${n * 3.7}+7.)*.45; vec3 f=vT.x<.55?vec3(${a}):vT.x<.8?vec3(${b}):vec3(${c}); float l=dot(col,vec3(.3,.6,.1))/.05; col=mix(col,f*clamp(l,.45,1.5),smoothstep(${cut},${cut}+.10,s)*smoothstep(.1,.35,vP.y-groundH(vP.xz))); }`;
// long summer grass beside the road: straw with some green left in it, and here and there a drift of poppies, yellow daisies or mallow
const STRAW = ` { vec2 q=vP.xz; float a=dot(col,vec3(.3,.6,.1)),g=smoothstep(.40,.66,fbm2(q*.09+3.)+(vT.x-.5)*.35),h=vP.y-groundH(q); col=a*mix(vec3(1.75,1.40,.80),vec3(.95,1.12,.42),g)*mix(.75,1.15,smoothstep(0.,.3,h));
      float d=vnoise(q*.11+41.),k=vnoise(q*.031+17.); vec3 f=k<.42?vec3(.55,.035,.015):k<.60?vec3(.62,.42,.03):vec3(.36,.12,.34); col=mix(col,f,smoothstep(.56,.66,d)*smoothstep(.15,.23,h)*smoothstep(.66,.74,vnoise(vU*vec2(64.,130.)+vT.x*50.))*(1.-.6*smoothstep(8.,30.,vD))); }`;

// the same verge in February: fresh green, with yellow wood sorrel and here and there white daisies
const FRESH = ` { vec2 q=vP.xz; float a=dot(col,vec3(.3,.6,.1)),g=fbm2(q*.09+3.),h=vP.y-groundH(q); col=a*mix(vec3(.72,1.20,.30),vec3(1.05,1.22,.42),g)*mix(.75,1.15,smoothstep(0.,.3,h));
      float d=vnoise(q*.11+41.),k=vnoise(q*.031+17.); vec3 f=k<.66?vec3(.62,.52,.02):vec3(.62,.62,.55); col=mix(col,f,smoothstep(.42,.56,d)*smoothstep(.12,.20,h)*smoothstep(.62,.70,vnoise(vU*vec2(64.,130.)+vT.x*50.))*(1.-.5*smoothstep(8.,30.,vD))); }`;
// and in April: taller, with drifts of poppies, and yellow or white daisies
const APRIL = FRESH.replace('vec3 f=k<.66?vec3(.62,.52,.02):vec3(.62,.62,.55);', 'vec3 f=k<.60?vec3(.56,.014,.010):k<.74?vec3(.62,.46,.02):vec3(.62,.62,.55);').replace('smoothstep(.42,.56,d)*smoothstep(.12,.20,h)*smoothstep(.62,.70,', 'smoothstep(.36,.50,d)*smoothstep(.13,.22,h)*smoothstep(.50,.57,');
// almonds: about every third orchard, a small open tree on dark boughs, in leaf or (mode.almond) in blossom before the leaves come, white with some trees pink
const ALMONDS = .36;
function almond(seed, bare) {
  const R = rng(seed), B = new Build(), H = 4.3, crown = V(0, H * .6, 0), fork = V((R() - .5) * .2, H * .24, (R() - .5) * .2), n = 5; B.limb([V(0, -.4, 0), V(.03, .1, 0), V(-.03, .5, .03), fork], [.22, .17, .14, .12], 0, 8, .12, .4);
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * .7, r = H * (.28 + R() * .12), e = V(Math.cos(a) * r, H * (.72 + R() * .22), Math.sin(a) * r), m = fork.clone().lerp(e, .5).add(V(Math.cos(a) * .18, -.08, Math.sin(a) * .18)); B.limb([fork, m, e], [.085, .055, .02], 0, 6);
    for (let k = 0; k < 4; k++) { const from = fork.clone().lerp(m, .5).lerp(e, k / 4 + R() * .15), b = a + (k % 2 ? 1 : -1) * (.5 + R() * .7), t = from.clone().add(V(Math.cos(b) * (.5 + R() * .5), .35 + R() * .6, Math.sin(b) * (.5 + R() * .5))); B.limb([from, from.clone().lerp(t, .5).add(V(0, -.05, 0)), t], .03, .008, 4); puff(B, R, t, .46, bare ? 13 : 16, bare ? .46 : .52, [10, 11], crown, H * .45, .8, .4, .7); }
    puff(B, R, e, .52, bare ? 16 : 20, bare ? .46 : .52, [10, 11], crown, H * .45, .8, .4, .7); puff(B, R, m.clone().lerp(e, .45), .45, bare ? 9 : 14, .45, [10, 11], crown, H * .45, .8, .4, .7); }
  return { geo: B.geo(), h: H * 1.1, r: H * .6 };
}
const PETALS = near => ` { float a=dot(col,vec3(.3,.6,.1)),k=fract(vT.x*7.3),b=1.; ${near ? 'float e=vnoise(vU*vec2(210.,158.)+vT.x*40.)*.65+vnoise(vU*vec2(480.,360.))*.35,z=1.-smoothstep(16.,46.,vD); if(e<.43*z) discard; b=mix(1.,.62+.75*e,z);' : ''} vec3 f=mix(vec3(.60,.53,.51),vec3(.58,.35,.42),smoothstep(.55,.95,k))*mix(vec3(.92,.66,.72),vec3(1.06),clamp(b,0.,1.)); f*=clamp(.50+a*2.6,.45,1.05); col=${near ? 'f' : 'mix(col,f,smoothstep(1.,1.07,c.g/max(c.r,.01)))'}; }`;

export { V, rng, h2, Build, puff, tuft };
export class Plants {
  // kinds: another set of layers, for a place where other things grow (plants-britain.js)
  constructor(world, kinds) {
    this.w = world; const { q, tex } = world; this.q = q; this.time = { value: 0 };
    const S = { uLeaf: { value: tex.leaf }, uLeafN: { value: tex.leafN }, uBarkC: { value: tex.bark_c }, uBarkN: { value: tex.bark_n }, uRockC: { value: tex.rock_c }, uRockN: { value: tex.rock_n } }; this.S = S; const D = q.plants;
    const tree = q.level >= 2 ? 85 : q.level ? 55 : q.lite ? 30 : 34, bush = q.level >= 2 ? 48 : q.level ? 32 : 18, far = [650, 1000, 1500, 1900][q.level];
    // layer: models, spacing, how far the solid models go, how far the cards go, colour
    this.layers = kinds ? kinds(this) : [
      { name: 'pine', reach: 3.6, models: [pine(3), pine(8), pine(21)], gap: 5.4, r0: tree, r1: far, cell: 64, tint: [1, 1, 1], trans: .7, size: r => .62 + r * .62, want: (c, r) => c.d > 7.4 ? (c.t * .95 + (c.r < .4 && c.d < 60 ? .05 : .008)) * (r < .56 ? 1 : 0) : 0, cast: 1 },
      { name: 'oak', reach: 3.6, models: [oak(5), oak(17)], gap: 5.4, r0: tree * .9, r1: far * .85, cell: 64, tint: [1.12, 1, 1.05], trans: .4, bark: '.105,.092,.078', size: r => .5 + r * .62, off: 2.7, want: (c, r) => c.d > 7 ? (c.t * .9 + .02) * (r > .40 ? 1 : 0) : 0, cast: 1 },
      { name: 'lentisk', reach: 1.7, models: [shrub(4, 4, 1.5, .95), shrub(9, 5, 1.3, .8)], gap: 3.1 / Math.sqrt(D), r0: bush, r1: [130, 220, 340, 460][q.level], cell: 32, tint: [1, 1, 1], trans: .45, size: r => .45 + r * r * 1.15, want: c => c.d > 5.0 ? (.26 + .22 * (1 - c.r) + .25 * c.t) * (c.s > 1.5 ? .3 : 1) * field(c) : 0, cast: 1 },
      { name: 'rosemary', reach: 1.6, models: [shrub(14, 6, 1.0, .75)], gap: 2.5 / Math.sqrt(D), r0: bush * .8, r1: [70, 120, 190, 260][q.level], cell: 24, off: 1.1, tint: [1, 1, 1], trans: .5, size: r => .4 + r * .75, want: c => c.d > 4.8 ? (.32 + .06 * (1 - c.r)) * field(c) : 0, cast: 1 },
      { name: 'carritx', reach: 1.4, models: [tuft(2, [7, 8], 6, 1.5, 1.3), tuft(6, [8, 7], 6, 1.4, 1.35)], gap: 1.75 / Math.sqrt(D), r0: [26, 42, 70, 90][q.level], r1: 0, cell: 16, off: .6, tint: [1, 1, 1], trans: 1, size: r => .5 + r * .75, want: c => c.d > 4.6 ? (.44 + .14 * (1 - c.r)) * (1 - c.t * .7) * c.patch * (.3 + .7 * field(c)) : 0, cast: 1 },
      { name: 'grass', models: [tuft(31, [9, 8], 3, .55, .46)], gap: .52 / Math.sqrt(D), r0: [0, 20, 30, 40][q.level], r1: 0, cell: 8, off: .2, tint: [1, 1, 1], trans: 1, size: r => .5 + r * .8, want: c => c.d > 3.35 ? (c.d < 5.5 ? .72 : .55 * (1 - c.r * .7)) * (1 - c.t * .6) : 0 },
      { name: 'rock', rock: 1, reach: 2.4, models: [boulder(3, 3), boulder(11, 3), boulder(29, 3)], gap: 2.3 / Math.sqrt(D), r0: [45, 75, 120, 160][q.level], r1: 0, cell: 32, off: .9, size: r => .10 + Math.pow(r, 5) * 1.15, want: c => c.d > 4.7 ? (.16 + .42 * c.r) * field(c) : 0, cast: 1 },
      { name: 'pebbles', rock: 1, models: [boulder(5, 1), boulder(17, 1)], gap: .8 / Math.sqrt(D), r0: [0, 15, 24, 30][q.level], r1: 0, cell: 8, off: .4, size: r => .025 + r * r * r * .10, want: c => c.d > 3.1 ? c.d < 5 ? .5 : .1 + .35 * c.r : 0 },
    ];
    // what the farmers planted, and the reeds of the marshes: in rows
    const grown = world.grown || [], has = k => !kinds || grown.some(g => g[0] === k), l = q.level; this.fields = !kinds || grown.length ? new Fields(grown) : null; // here a turn at a junction can lead to any of them
    if (has(0)) this.layers.push({ name: 'orchard', kind: 0, row: 6.4, step: 5.8, jit: .7, reach: 2.6, models: [orchard(5, 0), orchard(9, 0), orchard(12, 1)], pick: f => f.r < .6 ? 0 : .7, gap: 6, r0: tree * .9, r1: far * .8, cell: 64, tint: [1.1, 1.12, 1.05], trans: .5, bark: '.155,.132,.105', size: r => .75 + r * .4, cast: 1, only: kinds ? null : f => f.r >= ALMONDS });
    if (has(1)) this.layers.push({ name: 'vine', kind: 1, row: 2.6, step: 1.25, jit: .1, reach: 1.4, models: [shrub(41, 5, 1.2, 1.05)], gap: 1.8, r0: bush, r1: [110, 180, 280, 380][l], cell: 32, tint: mode.almond ? [.50, .30, .28] : mode.april ? [1.05, 1.3, .55] : [1.05, 1.1, .8], trans: mode.almond ? .1 : .8, size: r => (mode.almond ? .55 : mode.april ? .65 : .85) + r * .3, cast: 1 });
    if (has(2)) this.layers.push({ name: 'reed', kind: 2, row: 1.25 / Math.sqrt(D), step: 1.25 / Math.sqrt(D), jit: 1.2, reach: 1.6, wet: 1, models: [tuft(52, [7, 8], 7, 1.25, 2.5), tuft(57, [8, 7], 7, 1.2, 2.2)], gap: 1.25 / Math.sqrt(D), r0: [28, 40, 55, 70][l], r1: [160, 260, 420, 600][l], cell: 32, tint: [1.15, 1.02, .8], trans: 1, size: r => .7 + r * .45, thin: 1, cast: 1 });
    if (has(3) && l) this.layers.push({ name: 'crop', kind: 3, row: .95, step: .38, jit: .12, reach: .6, models: [tuft(63, [4, 5], 3, .46, .36)], gap: .58, r0: [0, 24, 36, 46][l], r1: 0, cell: 12, tint: [.85, .92, .62], trans: 1, blend: kinds || mode.almond ? '' : mode.april ? ' { float a=dot(col,vec3(.3,.6,.1)),d=vnoise(vP.xz*.045+60.); col=a*vec3(.86,1.18,.36); col=mix(col,vec3(.56,.014,.010),smoothstep(.55,.72,d)*smoothstep(.20,.30,vP.y-groundH(vP.xz))*step(.62,vnoise(vU*vec2(64.,130.)+vT.x*50.))); }' : ' { float a=dot(col,vec3(.3,.6,.1)),dry=smoothstep(.20,.50,vT.x+(vnoise(vP.xz*.13)-.5)*.35); col=mix(mix(col,vec3(a),.25),a*vec3(1.75,1.36,.72)*1.15,dry); }', size: r => .7 + r * .5 });
    if (!kinds) this.layers.push( // last, so that everything above keeps its place
      { name: 'straw', models: [tuft(33, [9, 8, 9], 3, .98, .62), tuft(39, [8, 9], 3, .9, .54)], gap: q.lite ? .60 : .42 / Math.sqrt(D), r0: [20, 20, 32, 42][q.level], r1: 0, cell: 8, off: .15, tint: [1, 1, 1], trans: 1, blend: mode.almond ? FRESH : mode.april ? APRIL : STRAW, size: r => (mode.april ? .55 : .45) + r * .7 + (q.lite ? .14 : 0), want: c => c.d < 3.55 || c.lawn > .3 ? 0 : (c.d < 4.3 ? .45 : c.d < 6.2 ? .85 : c.d < 9 ? .46 : .34) * (1 - c.r * .8) * (1 - c.t * .5) * Math.min(1, .25 + c.patch) },
      { name: 'climber', at: 'climb', models: [climber(5), climber(15)], gap: 4, r0: [45, 70, 110, 140][q.level], r1: 0, cell: 32, tint: [.95, 1, .9], trans: .7, blend: bloom('.46,.015,.17', '.50,.10,.02', '.55,.53,.47', '.47', 2.6), cast: 1 },
      { name: 'potted', at: 'pot', models: [potted(44, 4), potted(49, 5)], clay: 1, gap: 4, r0: [18, 32, 50, 65][q.level], r1: 0, cell: 32, tint: [1, 1.05, .9], trans: .6, blend: bloom('.52,.02,.02', '.50,.06,.20', '.60,.56,.50', '.55', 9.1), cast: 1 },
      { name: 'cypress', at: 'cypress', models: [cypress(3), cypress(8)], gap: 4, r0: [30, 42, 55, 70][q.level], r1: far, cell: 32, tint: [.62, .78, .74], trans: .25, bark: '.040,.050,.026', size: r => r, cast: 1 },
      // on the islands of roundabouts (world.isles, from town.js). isle: what stands r metres from the middle, as [is it there, size, which colour], h is where it is, 0 to 1
      { name: 'turf', isle: (o, r, a, h) => o.look === 'olives' || r > o.ri - (o.bed ? 2.75 : 1.5) ? 0 : .94, models: [tuft(37, [8, 9], 2, .46, .20)], gap: .52 / Math.sqrt(D), r0: [0, 11, 16, 24][q.level], r1: 0, cell: 8, tint: [1, 1, 1], trans: 1, blend: ' { float a=dot(col,vec3(.3,.6,.1)),y=fbm2(vP.xz*.5+5.); col=min(a,.14)*mix(vec3(.72,1.18,.30),vec3(1.20,1.18,.50),smoothstep(.45,.75,y)*.8); }', size: r => .65 + r * .6 },
      { name: 'bed', isle: (o, r, a, h) => o.bed && r < o.ri - 1.6 && r > o.ri - 2.55 ? .96 : 0, hue: (o, a) => h2(Math.floor((a + Math.PI) / 6.2832 * Math.round(o.ri * .9)), Math.round(o.x), 9), models: [mound(71, 4), mound(75, 3)], gap: .50, r0: [20, 42, 60, 80][q.level], r1: 0, cell: 16, tint: [.95, 1.1, .8], trans: .6, blend: bloom('.40,.030,.022', '.50,.29,.03', '.40,.085,.24', '.485', 15.1), size: r => .92 + r * .45 },
      { name: 'lavender', isle: (o, r, a, h) => o.look === 'olives' && r < o.ri - 1.8 ? (h > .50 ? .8 : .05) : 0, models: [tuft(81, [8, 9, 8], 7, .80, .62), tuft(85, [9, 8], 7, .74, .58)], gap: .85, r0: [20, 42, 60, 80][q.level], r1: 0, cell: 16, off: .3, tint: [.95, 1.05, 1.0], trans: .8, blend: ' { float t=smoothstep(.17,.33,(vP.y-vFoot)/vS); float a=min(dot(col,vec3(.3,.6,.1)),.13); col=mix(a*vec3(.90,1.12,.72),vec3(.17,.11,.34)*(.5+.9*vnoise(vU*190.+vT.x*40.)),t*.9); }', size: r => .7 + r * .5, cast: 1 },
      { name: 'oleander', isle: (o, r, a, h) => (o.look === 'palms' || o.look === 'seaplane') && r < o.ri * .74 && r > 1.5 ? (h > .66 ? .5 : 0) : 0, models: [oleander(91), oleander(95)], gap: 1.9, r0: [32, 65, 90, 120][q.level], r1: 0, cell: 32, off: .5, tint: [.95, 1.08, .9], trans: .6, blend: bloom('.58,.13,.26', '.62,.58,.52', '.42,.035,.06', '.53', 8.1), size: r => .55 + r * .55, cast: 1 },
      { name: 'almond', kind: 0, row: 6.4, step: 5.8, jit: 1, reach: 2.6, only: f => f.r < ALMONDS, models: [almond(5, mode.almond), almond(11, mode.almond)], gap: 6, r0: tree * .9, r1: far * .8, cell: 64, tint: mode.almond ? [1, 1.3, .9] : mode.april ? [.80, .86, .42] : [.72, .70, .46], trans: mode.almond ? .55 : .7, bark: '.060,.048,.040', size: r => .78 + r * .42, blend: mode.almond ? PETALS(1) : '', afar: mode.almond ? PETALS(0) : '', cast: 1 });
    this.group = new THREE.Group(); world.scene.add(this.group); this.group.userData.cast = true; this.group.userData.castMax = 9;
    for (const L of this.layers) { L.cells = new Map(); L.meshes = L.models.map((m, i) => this.solid(L, m, i)); if (L.r1) { this.photograph(L); L.card = this.cards(L); } }
    this.last = null;
  }
  roadDist(x, z) { // exact distance to the centre line; the baked map is only good to a metre or two
    if (!this.rg) { this.rg = new Map(); for (const route of this.w.routes) drain(this.roads(route)); }
    let b = 1e9; const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = this.rg.get((i + u) * 4096 + j + v); if (a) for (const p of a) b = Math.min(b, (p[0] - x) ** 2 + (p[2] - z) ** 2); } return Math.sqrt(b);
  }
  *roads(route) { for (let i = 0; i < route.n; i++) { if (i % 3000 === 2999) yield; if (route.tunnelAt(i * route.step, -8)) continue; const p = route.p[i], k = Math.floor(p[0] / 16) * 4096 + Math.floor(p[2] / 16); let a = this.rg.get(k); if (!a) this.rg.set(k, a = []); a.push(p); } }
  // another road was laid: keep it clear, and take in the orchards and fields along it
  join(x, z, grown = []) { this.rg = this.gaps = null; if (grown.length && this.fields) this.fields.add(grown); this.regrow(x - 70, z - 70, 140); }
  bare(x, z) { const w = this.w; return w.bare(x, z) || !!w.junctions?.on(x, z) || w.sideGap?.(x, z) < .15; } // no plants on car parks, on side roads, nor where roads meet
  // the baked map holds roads and roundabouts as they were surveyed, which near a roundabout leaves wide strips with no road on them.
  // So there the distance to the road is measured to what is drawn: the ring, the ride's road and the side roads
  byRing(x, z, d) { const w = this.w; if (w.sideGap) for (const r of w.routes) for (const o of r.rounds) if (o.c) { const h = Math.hypot(o.c.x - x, o.c.z - z); if (h < o.r + 3.7 || h > o.r + 34) continue; if (d < 7 && h < o.r * ROUND + 6) return 0; /* the two lanes part here */ return Math.min(d, h - o.r - .7, w.sideGap(x, z) + 2.9); } return 0; }
  look(x, z) { // ground cover at a point
    const w = this.w, o = this._o || (this._o = {}); if (!w.land.sample(x, z, o)) { o.d = 0; o.r = o.t = o.so = o.paved = o.lawn = o.sand = 0; o.y = -20; o.s = 9; o.patch = 0; return o; }
    const near = o.near; if (near && o.d < 14) { const d = this.roadDist(x, z), e = o.d < 9 ? this.byRing(x, z, d) : 0; o.d = Math.max(e, Math.min(o.d, d)); } for (const g of this.gaps ||= w.routes.flatMap(r => r.gaps.map(s => r.at(s, {})))) if (Math.hypot(g.x - x, g.z - z) < 15) o.d = 0;
    const e = near ? 1.5 : 8, y = w.terrain.height(x, z), sx = (w.terrain.height(x + e, z) - y) / e, sz = (w.terrain.height(x, z + e) - y) / e; o.t = Math.min(1, o.t * 1.15); o.y = y; o.s = Math.hypot(sx, sz); o.patch = .35 + 1.1 * h2(Math.floor(x / 7), Math.floor(z / 7), 5); return o;
  }
  // what the council planted on the islands of roundabouts
  onIsle(L, i, j, li) {
    const out = [], C = L.cell, n = Math.round(C / L.gap), g = C / n; for (const o of this.w.isles || []) { if (Math.max(Math.abs((i + .5) * C - o.x), Math.abs((j + .5) * C - o.z)) > o.ri + C / 2) continue;
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const X = i * n + a, Z = j * n + b, r1 = h2(X, Z, li * 7 + 1), r2 = h2(X, Z, li * 7 + 2), r3 = h2(X, Z, li * 7 + 3), r4 = h2(X, Z, li * 7 + 4), x = (X + .15 + r1 * .7) * g + (L.off || 0), z = (Z + .15 + r2 * .7) * g + (L.off || 0), r = Math.hypot(x - o.x, z - o.z); if (r > o.ri - 1.5) continue;
        const t = Math.atan2(z - o.z, x - o.x); if (r3 >= L.isle(o, r, t, h2(Math.floor(x / 2.7), Math.floor(z / 2.7), 31))) continue; let k = 1; while (k < o.rings.length - 1 && o.rings[k][0] > r) k++; const [r0, y0] = o.rings[k - 1], [q, y] = o.rings[k], s = L.size(r4); out.push(x, o.y + y0 + (y - y0) * (r0 - r) / (r0 - q) - .01, z, s, r1 * 6.283, L.hue ? L.hue(o, t) * .78 + r2 * .1 : r2, r3, r4 * 7.7 % 1); } }
    return out;
  }
  // plants set out in rows across the fields of one kind
  rows(L, i, j, li) {
    const out = [], x0 = i * L.cell, z0 = j * L.cell, x1 = x0 + L.cell, z1 = z0 + L.cell; for (const f of this.fields.near(x0, z0, x1, z1)) { if (f.kind !== L.kind || L.only && !L.only(f)) continue;
      const U = [], W = []; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { U.push(x * f.cos + z * f.sin); W.push(-x * f.sin + z * f.cos); } const u1 = Math.max(...U) / L.step, w1 = Math.max(...W) / L.row;
      for (let b = Math.ceil(Math.min(...W) / L.row); b <= w1; b++) for (let a = Math.ceil(Math.min(...U) / L.step); a <= u1; a++) { const r1 = h2(a, b, li * 7 + 1), r2 = h2(a, b, li * 7 + 2), r4 = h2(a, b, li * 7 + 4), u = a * L.step + (r1 - .5) * L.jit, w = b * L.row + (r2 - .5) * L.jit, x = u * f.cos - w * f.sin, z = u * f.sin + w * f.cos;
        if (x < x0 || x >= x1 || z < z0 || z >= z1 || r1 > .96 || !this.fields.in(f, x, z) || this.bare(x, z)) continue; const c = this.look(x, z), size = L.size(r4); if (c.y < (L.wet ? .02 : .9) || c.s > .5 || c.d < 3.6 + L.reach * size) continue; if (L.thin && h2(Math.floor(x / 9), Math.floor(z / 9), 3) * .9 + r2 * .4 > (c.d < 30 ? .95 : .8)) continue; out.push(x, c.y - .02, z, size, r1 * 6.283, L.kind === 3 ? f.r * .6 + r2 * .3 : r2, r1, L.pick ? L.pick(f) + r4 * .28 : r4); } }
    return out;
  }
  cell(L, i, j, li) {
    const key = i * 65536 + j; let c = L.cells.get(key); if (c) return c; if (L.at) { const p = this.w.potted?.[L.at]?.get(key); L.cells.set(key, c = new Float32Array(p || [])); return c; } if (L.isle) { L.cells.set(key, c = new Float32Array(this.onIsle(L, i, j, li))); return c; } if (L.kind !== undefined) { c = new Float32Array(this.rows(L, i, j, li)); L.cells.set(key, c); return c; } const tilled = this.fields && L.reach && !L.rock ? this.fields.near(i * L.cell, j * L.cell, (i + 1) * L.cell, (j + 1) * L.cell).filter(f => f.kind !== 2 && (f.kind !== 3 || L.reach < 3)) : null; const n = Math.round(L.cell / L.gap), g = L.cell / n, out = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const X = i * n + a, Z = j * n + b, r1 = h2(X, Z, li * 7 + 1), r2 = h2(X, Z, li * 7 + 2), r3 = h2(X, Z, li * 7 + 3), r4 = h2(X, Z, li * 7 + 4), r5 = h2(X, Z, li * 7 + 5); const x = (X + .1 + r1 * .8) * g + (L.off || 0), z = (Z + .1 + r2 * .8) * g + (L.off || 0); if (this.bare(x, z) || tilled && tilled.some(f => this.fields.in(f, x, z))) continue;
      const c = this.look(x, z); if (c.y < .9 || c.s > (L.rock ? 2.2 : 1.7) || c.s > 1.0 && r1 > .5) continue; const yard = 1 - Math.min(1, c.paved * 1.4 + c.sand * 2); if (r3 >= L.want(c, r5) * (L.reach > 3 ? 1 - Math.min(1, c.sand * 2) : yard * (1 - (L.name === 'grass' || L.name === 'straw' || L.lawn ? 0 : Math.min(1, c.lawn * 1.6))))) continue; const size = L.size(r4); if (L.reach && c.d < 3.2 + L.reach * size) continue; if (L.rock && size > .45 && c.d < 6.5) continue; out.push(x, c.y - (L.rock ? size * .25 : c.s * .18 * size), z, size, r5 * 6.283, r2, L.rock ? c.s : r1, r4); }
    if (L.name === 'oak') for (const q of this.w.planted || []) if (Math.floor(q[0] / L.cell) === i && Math.floor(q[1] / L.cell) === j) out.push(q[0], q[3] ?? this.w.terrain.height(q[0], q[1]), q[1], q[2], q[0] % 6.28, .5, .5, .5);
    c = new Float32Array(out); L.cells.set(key, c); return c;
  }
  inst(g, n) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', a); g.setAttribute('iVar', b); g.instanceCount = 0; }
  solid(L, m, i) {
    const max = Math.min(26000, Math.ceil(Math.PI * (L.r0 * 1.2 + 8) ** 2 / (L.gap * L.gap) / L.models.length * 1.3) + 40); m.max = max; m.r0 = L.r1 ? L.r0 : 0; m.A = new Float32Array(max * 4); m.B = new Float32Array(max * 4); m.n = 0; m.reach = Math.max(m.r, m.h * .6) * 1.15 + (L.rock ? .4 : 0); m.mid = L.rock ? 0 : m.h * .5;
    // drawing lists: what the camera sees, then one for each shadow map
    m.geos = [0, 1, 2, 3].map(k => { if (k && !L.cast || k === 3 && !L.rock) return null; const g = new THREE.InstancedBufferGeometry(); for (const a in m.geo.attributes) g.setAttribute(a, m.geo.attributes[a]); if (m.geo.index) g.setIndex(m.geo.index); this.inst(g, max); return g; }); const R = { uFar: { value: L.r0 }, uSelf: { value: m.r * 1.3 } };
    const vs = L.rock ? COMMON + PLACE + `uniform float uFar; out vec3 vP; out vec3 vN; out vec3 vO; void main(){ vec3 p=position*iPos.w; p.y*=.75+.5*iVar.y; p=rotY(iVar.x)*p; vO=position*iPos.w+iPos.xyz; vN=rotY(iVar.x)*normal; vP=p+iPos.xyz; float s=smoothstep(uFar,uFar*.8,distance(uCam,iPos.xyz)); vP=mix(iPos.xyz-vec3(0,.3,0),vP,s); gl_Position=projectionMatrix*toEye(vP); }`
      : COMMON + PLACE + `in vec3 extra; uniform float uFar; flat out float vFoot; out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; out vec3 vE; flat out vec2 vT; flat out float vD; flat out float vS; void main(){ vec3 p=position*iPos.w; p+=sway(p,extra.z*.055*(.3+p.y*.25),1.); p=rotY(iVar.x)*p; vN=rotY(iVar.x)*normal; vU=uv; vE=extra; vP=p+iPos.xyz; float d=distance(uCam,iPos.xyz); vD=d; vS=iPos.w; vFoot=iPos.y; vT=vec2(iVar.y,${L.r1 ? `smoothstep(uFar,uFar*${fade(this.q)},d)` : 'smoothstep(uFar,uFar*.7,d)'}); ${L.r1 ? '' : 'vP=mix(iPos.xyz,vP,vT.y); vT.y=1.;'} vQ=near_(vP); gl_Position=projectionMatrix*toEye(vP); }`;
    const fs = L.rock ? COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; uniform sampler2D uRockC,uRockN; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP); vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vO/3.1; vec4 c=texture(uRockC,q.zy)*w.x+texture(uRockC,q.xz)*w.y+texture(uRockC,q.xy)*w.z; vec4 a=texture(uRockN,q.zy),b=texture(uRockN,q.xz),e=texture(uRockN,q.xy); vec3 dn=vec3(0,a.y-.5,a.x-.5)*2.*w.x+vec3(b.x-.5,0,b.y-.5)*2.*w.y+vec3(e.x-.5,e.y-.5,0)*2.*w.z; vec3 L=groundL(vP.xz,nearW(vP.xz)); vec3 col=c.rgb*c.rgb*.82; float up=smoothstep(.0,.35,vP.y-groundH(vP.xz)); float s=castShadow(vP,n); outColor=vec4(haze(shade(col,normalize(n+dn*.9),v,.9,0.,L.x*s,mix(.45,1.,up)*L.y*(a.w*w.x+b.w*w.y+e.w*w.z)),vP),1.); }`
      : COMMON + SHADOW + GROUND + DITHER + LEAF_LIT + FAR_SUN + LEAF_N + BARK_N + EDGE + /* glsl */`in vec3 vP; in vec3 vQ; in vec3 vN; in vec2 vU; in vec3 vE; flat in vec2 vT; flat in float vD; flat in float vS; ${L.isle ? 'flat in float vFoot; ' : ''}uniform float uFar,uSelf; ${L.blend ? 'uniform sampler2D uNearC; ' : ''}uniform sampler2D uLeaf,uBarkC; uniform vec3 uTint; uniform float uTrans;
void ${this.q.lite ? 'leaf' : 'main'}(){ if(vT.y<dth(gl_FragCoord.xy)) discard; vec3 v=normalize(uCam-vP); vec3 n=normalize(vN); vec3 L=groundL(vP.xz,nearW(vP.xz)); vec3 o; float cov=1.;
  if(vE.x>.5){ vec4 c=texture(uLeaf,vU,${soft(this.q) ? '-.7' : '-.4'}); vec2 sz=fwidth(vU)*vec2(textureSize(uLeaf,0)); float lod=max(0.,.5*log2(max(dot(sz,sz)*.5,1e-4))${soft(this.q) ? '-.7' : '-.4'}); 
#ifdef WINTER
    float a=c.a*(1.+lod*.30); // twigs are thin: keep them when they are small in the picture
#else
    float a=c.a*(1.+lod*${soft(this.q) ? '.10' : '.08'});
#endif
    float sl=sliver(vQ,v); ${soft(this.q) ? 'cov=cover(a,mix(1.3,.42,smoothstep(.08,.34,sl))); if(cov<.1) discard;' : 'if(a<.44||sl<.18) discard;'} n=leafN(n,vQ,vU);
    vec3 col=vary(c.rgb*c.rgb*uTint,vT.x);${L.blend || ''}${turn(L)}${maying(L)}${rime('n')} float b=sunBase(L.x,vP.y-groundH(vP.xz)),far=${L.r1 ? `smoothstep(uFar*.3,uFar*${fade(this.q)},vD)` : '0.'}; float s=0.; if(far<1.) s+=(1.-far)*castShadow(vP+v*.05,n)*b; if(far>0.) s+=far*farSun(vP,n,vE.y,uSelf*vS,b); o=leafLit(col,n,v,s,vE.y*mix(1.,L.y,.6),uTrans); }
  else { vec4 b=texture(uBarkC,vU); ${L.clay || !this.q.level ? '' : 'n=barkN(n,vQ,vU);'} float s=castShadow(vP,normalize(vN))*L.x; vec3 col=b.rgb*b.rgb; col=${L.clay ? 'vec3(.34,.135,.065)*(.75+b.g)' : barkTone(L)};${mode.snow ? ' col=mix(col,SNOW,.9*smoothstep(.15,.6,n.y));' : mode.frost ? ' col=mix(col,RIME,.55*smoothstep(.1,.9,n.y));' : ''} o=col/PI*(uSunCol*max(dot(n,uSun),0.)*s+skyIrr(n)*vE.y*.8); }
  outColor=vec4(haze(o,vP),cov); }${this.q.lite ? `
void main(){ bool none=vE.x>.5&&texture(uLeaf,vU,-.4).a<.30; if(none) discard; else leaf(); } // most of a card is see-through: no work for that` : ''}`;
    const mt = mat({ uniforms: { ...this.S, ...R, uTint: { value: new THREE.Vector3(...(L.tint || [1, 1, 1])) }, uTrans: { value: L.trans || 0 } }, alphaToCoverage: !L.rock && !!soft(this.q), side: L.rock ? THREE.FrontSide : THREE.DoubleSide, vertexShader: vs, fragmentShader: fs });
    const o = new THREE.Mesh(m.geos[0], mt); o.frustumCulled = false; o.renderOrder = 2; o.userData.depth = L.rock ? mat({ uniforms: R, vertexShader: vs, fragmentShader: 'void main(){ outColor=vec4(1.); }' }) : mat({ uniforms: { ...this.S, ...R }, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: 'in vec2 vU; in vec3 vE; uniform sampler2D uLeaf; void main(){ if(vE.x>.5&&texture(uLeaf,vU).a<.42) discard; outColor=vec4(1.); }' });
    o.userData.model = m; this.group.add(o); return o;
  }
  photograph(L) { // sixteen sides of every model, colour and normal, into one small atlas
    const r = this.w.renderer, C = [192, 192, 256, 256][this.q.level] * (L.gap > 5 ? 1 : .5), W = C * VIEWS, H = C * L.models.length; const mk = () => new THREE.WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 0 }); L.atlas = [mk(), mk()]; for (const t of L.atlas) t.texture.anisotropy = 4;
    const sc = eyeScene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -60, 60);
    const ms = [0, 1].map(k => mat({ uniforms: { ...this.S, uTint: { value: new THREE.Vector3(...L.tint) } }, side: THREE.DoubleSide, vertexShader: 'in vec3 extra; out vec3 vN; out vec3 vP; out vec2 vU; out vec3 vE; void main(){ vP=position; vN=normal; vU=uv; vE=extra; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: LEAF_N + `in vec3 vN; in vec3 vP; in vec2 vU; in vec3 vE; uniform sampler2D uLeaf,uBarkC; uniform vec3 uTint; void main(){ vec4 c=texture(uLeaf,vU); if(vE.x>.5){ if(c.a<${this.bareLimit || .4}) discard; c.rgb*=sqrt(uTint); } else { c=texture(uBarkC,vU); vec3 col=c.rgb*c.rgb; c.rgb=sqrt(${barkTone(L)}); } outColor=${k ? 'vec4((vE.x>.5?leafN(normalize(vN),vP,vU):normalize(vN))*.5+.5,vE.y)' : 'vec4(c.rgb,1.)'}; }` }));
    const old = r.getRenderTarget(); for (let k = 0; k < 2; k++) { const t = L.atlas[k]; r.setRenderTarget(t); r.setClearColor(k ? 0x80ff80 : new THREE.Color(.22, .26, .13), 0); r.clear(); t.scissorTest = true; L.models.forEach((m, i) => { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), ms[k]); for (const a of ['position', 'normal', 'uv', 'extra']) mesh.geometry.setAttribute(a, m.geo.attributes[a]); mesh.geometry.setIndex(m.geo.index); mesh.frustumCulled = false; sc.clear(); sc.add(mesh);
      for (let v = 0; v < VIEWS; v++) { t.viewport.set(v * C, i * C, C, C); t.scissor.set(v * C, i * C, C, C); r.setRenderTarget(t); const a = v / VIEWS * 2 * Math.PI; cam.left = -m.r; cam.right = m.r; cam.bottom = -m.h * .04; cam.top = m.h; cam.position.set(Math.sin(a) * 10, 1.4, Math.cos(a) * 10); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); r.render(sc, cam); } }); }
    r.setRenderTarget(old); r.setClearColor(0, 1);
  }
  cards(L) {
    const n = L.models.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); L.cardMax = Math.min(70000, Math.ceil(Math.PI * L.r1 * L.r1 / (L.gap * L.gap) * .75)); this.inst(g, L.cardMax);
    const g3 = new THREE.InstancedBufferGeometry(); g3.setAttribute('position', g.attributes.position); g3.setIndex(g.index); L.castMax = Math.min(L.cardMax, Math.ceil((this.castR = this.q.shadowExt[2] * 1.75 + 40) ** 2 * Math.PI / (L.gap * L.gap))); this.inst(g3, L.castMax); // the few that can reach a shadow map
    const u = { uAt: { value: L.atlas[0].texture }, uAn: { value: L.atlas[1].texture }, uDim: { value: L.models.map(m => new THREE.Vector2(m.r, m.h)) }, uR: { value: new THREE.Vector2(L.r0, L.r1) }, uSelf: { value: L.models.reduce((a, m) => a + m.r * 1.3, 0) / n }, uHave: { value: new THREE.Vector4(0, 0, 0, 1e9) }, uToSun: { value: 0 }, uSunFrom: { value: 0 }, uTrans: { value: L.trans } }; L.cardU = u;
    const vs = COMMON + PLACE + /* glsl */`uniform vec2 uDim[${n}]; uniform vec2 uR; uniform vec4 uHave; uniform float uToSun,uSunFrom; out vec3 vU; flat out float vF; flat out float vS; out vec3 vP; flat out vec3 vT; flat out float vRot; out float vH;
void main(){ vec3 to=uToSun>.5?uSun*100.:uCam-iPos.xyz; float d=distance(uCam,iPos.xyz); vec2 f=normalize(to.xz+1e-4); int m=min(int(iVar.w*float(${n})),${n - 1}); vec2 dim=uDim[m]*iPos.w; vec3 rt=vec3(f.y,0.,-f.x); 
  float a=atan(f.x,f.y)-iVar.x; float s=a/(2.*PI)*${VIEWS}.; vF=fract(s); s=floor(s); float s2=s+1.; s-=${VIEWS}.*floor(s/${VIEWS}.); s2-=${VIEWS}.*floor(s2/${VIEWS}.); vS=iPos.w; vU=vec3((s+position.x*.496+.5)/${VIEWS}.,(float(m)+.004+position.y*.992)/float(${n}),(s2+position.x*.496+.5)/${VIEWS}.);
  float grow=1.-smoothstep(uR.y*.8,uR.y,d+iVar.y*uR.y*.12); vP=iPos.xyz+rt*position.x*dim.x+vec3(0.,(position.y*1.04-.04)*dim.y*mix(.6,1.,grow),0.); if(uToSun>.5) vP+=uSun*0.; vT=vec3(iVar.y,max(uToSun>.5?step(uSunFrom,d):smoothstep(uR.x*${fade(this.q)},uR.x,d),step(uHave.w,distance(iPos.xyz,uHave.xyz))),grow); vRot=iVar.x; vH=position.y; gl_Position=projectionMatrix*toEye(vP); if(grow<=0.||vT.y<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
    const fs = COMMON + SHADOW + GROUND + DITHER + LEAF_LIT + FAR_SUN + PLACE.replace(/in vec4 iPos.*\n/, '').replace(/vec3 sway[\s\S]*$/, '') + EDGE + /* glsl */`uniform sampler2D uAt,uAn; uniform float uTrans,uSelf; in vec3 vU; flat in float vF; flat in float vS; in vec3 vP; flat in vec3 vT; flat in float vRot; in float vH;
void ${this.q.lite ? 'tree' : 'main'}(){ if(vT.y<=1.-dth(gl_FragCoord.xy)-.004||vT.z<dth(gl_FragCoord.yx+3.)) discard; float cov=1.,f=smoothstep(.2,.8,vF); vec4 c=mix(texture(uAt,vU.xy,-.6),texture(uAt,vU.zy,-.6),f); ${L.edge || L.edge_ ? `{ vec2 z=fwidth(vU.xy)*vec2(textureSize(uAt,0)); float a=c.a*(1.+max(0.,.5*log2(max(dot(z,z)*.5,1e-4)))*${(L.edge || L.edge_).toFixed(2)}); ${soft(this.q) ? 'cov=cover(a,.36);' : 'cov=step(.36,a);'} }` : soft(this.q) ? 'cov=cover(c.a,.36);' : 'cov=step(.36,c.a);'} if(cov<.1) discard; vec4 k=mix(texture(uAn,vU.xy,-.6),texture(uAn,vU.zy,-.6),f); k=min(k/c.a,1.); c.rgb=min(c.rgb/c.a,1.); vec3 n=rotY(vRot)*(k.xyz*2.-1.);  vec3 v=normalize(uCam-vP); vec3 L=groundL(vP.xz,nearW(vP.xz)); vec3 col=vary(c.rgb*c.rgb,vT.x);${turn(L, 1)}${maying(L, 1)}${L.afar || ''}${rime('n')} float s=farSun(vP+vec3(v.x,v.y*.5,v.z)*uSelf*vS*.55,n,k.a,uSelf*vS,sunBase(L.x,vP.y-groundH(vP.xz)))*.82; outColor=vec4(haze(leafLit(col,n,v,s,k.a*mix(1.,L.y,.6),uTrans),vP),cov); }${this.q.lite ? `
void main(){ bool none=max(texture(uAt,vU.xy,-.6).a,texture(uAt,vU.zy,-.6).a)<.12; if(none) discard; else tree(); }` : ''}`;
    const o = new THREE.Mesh(g, mat({ uniforms: u, alphaToCoverage: !!soft(this.q), side: THREE.DoubleSide, vertexShader: vs, fragmentShader: fs })); o.frustumCulled = false; o.renderOrder = 3; const du = { ...u, uToSun: { value: 1 }, uSunFrom: { value: 0 } }; o.userData.sunFrom = du.uSunFrom; o.userData.r0 = L.r0; o.userData.depth = mat({ uniforms: du, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: 'uniform sampler2D uAt; in vec3 vU; flat in vec3 vT; void main(){ if(vT.y<.5||texture(uAt,vU.xy).a<.4) discard; outColor=vec4(1.); }' }); o.userData.geos = [g, g3]; this.group.add(o); return o;
  }
  // Which plants to draw is worked out a little at a time: each layer has a job for its solid models and one for its
  // cards, a job reruns once the rider has moved on a bit, and no frame spends more than a small slice of time on it.
  // The shaders fade by true distance, so a list that is a few metres old looks the same. On a slow computer a list can be
  // much older: the solid models go first, and a plant they do not have yet stays a card (uHave) instead of vanishing.
  // the detailed ground of this square has just arrived: plant it afresh
  regrow(x, z, s) { this.layers.forEach(L => { const C = L.cell; if ((s / C + 2) ** 2 < L.cells.size) { for (let j = Math.floor(z / C) - 1; j * C < z + s; j++) for (let i = Math.floor(x / C) - 1; i * C < x + s; i++) L.cells.delete(i * 65536 + j); } else for (const k of L.cells.keys()) { const i = Math.round(k / 65536), j = k - i * 65536; if ((i + 1) * C >= x && i * C <= x + s && (j + 1) * C >= z && j * C <= z + s) L.cells.delete(k); } }); }
  update(cam) {
    const p = cam.position;
    if (!this.jobs) this.jobs = this.layers.flatMap((L, i) => [L.r0 && { L, li: i + 1, card: 0, lane: L.r1 ? 0 : 2, step: Math.max(3, L.r0 * .08), margin: Math.max(8, L.r0 * .2) }, L.r1 && { L, li: i + 1, card: 1, lane: 1, step: 16, margin: 34 }].filter(Boolean));
    if (!this.last || this.last.distanceToSquared(p) > 1600) { for (const j of this.jobs) { j.at = p.clone(); for (const _ of this.build(j)); } this.run = [null, null, null]; this.last = p.clone(); return; }
    this.last.copy(p); const now = performance.now(), slow = Math.max(1, Math.min(5, (now - (this.was ?? now)) / 16.7)); this.was = now; // fewer pictures a second, more work for each
    for (const lane of [0, 1, 2]) { // trees, hedges and bushes; their cards; grass and stones close by, which take the longest
      const end = performance.now() + [.5, .7, .9][lane] * slow; do {
        let job = this.run[lane]; if (!job) { let best = 1; for (const j of this.jobs) if (j.lane === lane) { const k = j.at.distanceTo(p) / j.step; if (k >= best) { best = k; job = j; } } if (!job) break; this.run[lane] = job; job.at.copy(p); job.run = this.build(job); }
        if (job.run.next().done) this.run[lane] = job.run = null;
      } while (performance.now() < end);
    }
  }
  // copy the plants that pass a test into the drawing list for one pass: 0 is the camera, 1 to 3 the shadow maps
  pick(pass, hit) {
    for (const o of this.group.children) {
      const m = o.userData.model; // the wide map takes every plant as a card; the middle one takes cards only past the reach of the solid models
      if (!m) { o.visible = pass !== 1; o.userData.sunFrom.value = pass === 2 ? o.userData.r0 * .85 : 0; o.geometry = o.userData.geos[pass ? 1 : 0]; continue; }
      const g = m.geos[pass]; o.visible = !!g; if (!g) continue; o.geometry = g; const P = g.attributes.iPos, Q = g.attributes.iVar, X = P.array, Y = Q.array, A = m.A, B = m.B, far = pass === 2 && m.r0 ? (m.r0 * .85) ** 2 : 1e12, c = U.uCam.value; let n = 0;
      for (let i = 0, e = m.n * 4; i < e; i += 4) if ((A[i] - c.x) ** 2 + (A[i + 1] - c.y) ** 2 + (A[i + 2] - c.z) ** 2 < far && hit(A[i], A[i + 1] + m.mid * A[i + 3], A[i + 2], m.reach * A[i + 3])) { X[n] = A[i]; X[n + 1] = A[i + 1]; X[n + 2] = A[i + 2]; X[n + 3] = A[i + 3]; Y[n] = B[i]; Y[n + 1] = B[i + 1]; Y[n + 2] = B[i + 2]; Y[n + 3] = B[i + 3]; n += 4; }
      if (!n) { X.fill(0, 0, 4); n = 4; } // one plant of size nothing, so every shader is ready before the ride starts
      for (const t of [P, Q]) { t.clearUpdateRanges(); t.addUpdateRange(0, n); t.needsUpdate = true; } g.instanceCount = n / 4;
    }
  }
  pickView(cam) {
    const f = this.fr ||= new THREE.Frustum(); f.setFromProjectionMatrix((this.pm ||= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = f.planes.slice(0, 4).map(q => [q.normal.x, q.normal.y, q.normal.z, q.constant]);
    this.pick(0, (x, y, z, r) => { for (const q of p) if (q[0] * x + q[1] * y + q[2] * z + q[3] < -r) return false; return true; });
  }
  pickShadow(i, sh) {
    const c = sh.cams[i].position, a = sh.x, b = sh.y, e = sh.ext[i];
    this.pick(i + 1, (x, y, z, r) => { x -= c.x; y -= c.y; z -= c.z; return Math.abs(x * a.x + y * a.y + z * a.z) < e + r && Math.abs(x * b.x + y * b.y + z * b.z) < e + r; });
  }
  * build({ L, li, card, at, margin }) {
    const p = at.clone(), C = L.cell, R = (card ? L.r1 : L.r0) + (card ? 0 : margin), n = L.models.length, geos = card ? L.card.userData.geos : [], cnt = (card ? [0, 0] : L.models).map(() => 0), max = card ? L.cardMax : L.models[0].max, out = card ? geos.map(g => [g.attributes.iPos.array, g.attributes.iVar.array]) : L.models.map(m => [m.A1 ||= new Float32Array(m.A.length), m.B1 ||= new Float32Array(m.B.length)]), hi = R * R, near = card ? this.castR ** 2 : 0;
    const a0 = Math.floor((p.x - R) / C), a1 = Math.floor((p.x + R) / C), b0 = Math.floor((p.z - R) / C), b1 = Math.floor((p.z + R) / C);
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      const dx = Math.max(i * C - p.x, 0, p.x - (i + 1) * C), dz = Math.max(j * C - p.z, 0, p.z - (j + 1) * C); if (dx * dx + dz * dz > hi) continue; const c = this.cell(L, i, j, li);
      for (let k = 0; k < c.length; k += 8) {
        const d = (c[k] - p.x) ** 2 + (c[k + 1] - p.y) ** 2 + (c[k + 2] - p.z) ** 2; if (!card && d > hi) continue; const m = card ? 0 : Math.min(n - 1, c[k + 7] * n | 0); if (cnt[m] >= max) continue;
        const s = cnt[m]++ * 4, A = out[m][0], B = out[m][1]; A[s] = c[k]; A[s + 1] = c[k + 1]; A[s + 2] = c[k + 2]; A[s + 3] = c[k + 3]; B[s] = c[k + 4]; B[s + 1] = c[k + 5]; B[s + 2] = c[k + 6]; B[s + 3] = c[k + 7];
        if (card && d < near && cnt[1] < L.castMax) { const s = cnt[1]++ * 4, A = out[1][0], B = out[1][1]; for (let q = 0; q < 4; q++) { A[s + q] = c[k + q]; B[s + q] = c[k + 4 + q]; } }
      }
      yield;
    }
    if (!card) L.models.forEach((m, i) => { [m.A, m.A1] = [m.A1, m.A]; [m.B, m.B1] = [m.B1, m.B]; m.n = cnt[i]; }); if (!card && L.card) L.card.material.uniforms.uHave.value.set(p.x, p.y, p.z, R);
    // an empty list keeps one plant of size nothing, so every shader is ready before the ride starts
    geos.forEach((g, m) => { if (!cnt[m]) { cnt[m] = 1; out[m][0].fill(0, 0, 4); } for (const a of ['iPos', 'iVar']) { const t = g.attributes[a]; t.clearUpdateRanges(); t.addUpdateRange(0, cnt[m] * 4); t.needsUpdate = true; } g.instanceCount = cnt[m]; });
    if (L.cells.size > 6000) for (const k of L.cells.keys()) { const i = Math.round(k / 65536), j = k - i * 65536; if (Math.hypot((i + .5) * C - p.x, (j + .5) * C - p.z) > (L.r1 || R) * 1.5 + C) L.cells.delete(k); }
  }
}
