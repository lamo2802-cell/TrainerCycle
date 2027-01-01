// Boats out at sea around Mallorca: yachts under sail, motor boats, small fishing boats, yachts at anchor off the
// beaches, and two ferries. Where they are is made up, only the ferries keep roughly to where ferries go. Every boat goes
// round on a long narrow loop that was checked to be clear of the land, so none can ever run into it.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, GROUND, LIGHT, U } from './glsl.js';

const PAINT = 0, GLASS = 1, SAIL = 2, TRIM = 3, WAKE = 4, DECKS = 5, HULL = 6; // what a surface is made of
const WHITE = [.66, .66, .63], TEAK = [.33, .23, .13], GREY = [.40, .41, .41], DARK = [.02, .03, .05], RED = [.34, .04, .03];
const HALF = [5.6, 6.2, 3.6, 5.6, 92]; // half the length: sailing, motor boat, fishing boat, at anchor, ferry

class Shape {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; }
  tri(a, b, c, col, kind = PAINT, k2 = [0, 0, 0]) { const u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; [a, b, c].forEach((p, i) => { this.P.push(...p); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.C.push(...col); this.K.push(kind, k2[i]); }); }
  quad(a, b, c, d, col, kind, k = [0, 0, 0, 0]) { this.tri(a, b, c, col, kind, [k[0], k[1], k[2]]); this.tri(a, c, d, col, kind, [k[0], k[2], k[3]]); }
  box(x0, x1, y0, y1, z0, z1, col, kind, rake = 0) { const A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1], E = [x0, y1, z0 + rake], F = [x1, y1, z0 + rake], G = [x1, y1, z1], H = [x0, y1, z1]; this.quad(B, A, E, F, col, kind); this.quad(D, C, G, H, col, kind); this.quad(A, D, H, E, col, kind); this.quad(C, B, F, G, col, kind); this.quad(E, H, G, F, col, kind === DECKS ? PAINT : kind); }
  bar(a, b, r, col) { const up = Math.abs(b[1] - a[1]) > Math.abs(b[2] - a[2]), o = [0, 1, 2].map(i => { const t = i * 2.0944, c = Math.cos(t) * r, s = Math.sin(t) * r; return up ? [c, 0, s] : [c, s, 0]; }); for (let i = 0; i < 3; i++) { const p = o[i], q = o[(i + 1) % 3], f = (e, w) => e.map((v, k) => v + w[k]); this.quad(f(a, p), f(a, q), f(b, q), f(b, p), col); } }
  // a hull, bow towards -z: half its length, half its width, how high the side stands, how much it rises to the bow
  hull(L, W, F, sheer, col, stripe, deck, full = .45, paint = HULL) {
    const n = 14, at = i => { const t = 1 - (1 - i / n) ** 1.35, w = W * (t < full ? .86 + .14 * t / full : Math.max(0, 1 - ((t - full) / (1 - full)) ** 2.1)), y = F * (1 + sheer * t * t); return [L - 2 * L * t, w, y]; };
    for (let i = 0; i < n; i++) { const [z, w, y] = at(i), [Z, V, Y] = at(i + 1); for (const s of [-1, 1]) { const q = (a, b, c, d, col, k) => s > 0 ? this.quad(a, b, c, d, col, k) : this.quad(d, c, b, a, col, k);
      q([s * w * .78, -.25 * F, z * .97], [s * V * .78, -.25 * F, Z * .97], [s * V, Y * .78, Z], [s * w, y * .78, z], col, paint); q([s * w, y * .78, z], [s * V, Y * .78, Z], [s * V, Y * .92, Z], [s * w, y * .92, z], stripe, TRIM); q([s * w, y * .92, z], [s * V, Y * .92, Z], [s * V, Y, Z], [s * w, y, z], col, paint); }
      this.quad([-w * .97, y - .04, z], [w * .97, y - .04, z], [V * .97, Y - .04, Z], [-V * .97, Y - .04, Z], deck); }
    const [z, w, y] = at(0); this.quad([-w * .78, -.25 * F, z * .97], [w * .78, -.25 * F, z * .97], [w, y, z], [-w, y, z], col, paint);
  }
  wake(L, W, far, wide) { const n = 8; for (let i = 0; i < n; i++) { const t = i / n, v = (i + 1) / n, z = -L * .75 + (L * 1.7 + far) * t, Z = -L * .75 + (L * 1.7 + far) * v, w = W * 1.02 + wide * t ** .7, V = W * 1.02 + wide * v ** .7; this.quad([-w, 0, z], [0, 0, z], [0, 0, Z], [-V, 0, Z], [1, t, v], WAKE, [-1, 0, 0, -1]); this.quad([0, 0, z], [w, 0, z], [V, 0, Z], [0, 0, Z], [1, t, v], WAKE, [0, 1, 1, 0]); } }
  geo() { const g = new THREE.InstancedBufferGeometry(); for (const [k, a, s] of [['position', this.P, 3], ['normal', this.N, 3], ['tone', this.C, 3], ['kind', this.K, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g; }
}

function yacht(sails) {
  const M = new Shape(), L = HALF[0]; M.hull(L, 1.75, 1.05, .25, WHITE, [.03, .07, .17], TEAK);
  M.box(-.95, .95, 1.0, 1.50, -2.0, 1.1, WHITE, PAINT, .7); M.box(-.97, .97, 1.16, 1.36, -1.3, .9, DARK, GLASS); M.box(-.8, .8, .95, 1.3, 1.9, 4.6, GREY); M.box(-.05, .05, 1.0, 1.9, 3.6, 3.75, GREY);
  M.bar([0, 1, -1.1], [0, 15, -1.1], .12, GREY); M.bar([0, 15, -1.1], [0, 1.3, -5.4], .018, GREY); M.bar([0, 15, -1.1], [0, 1.2, 5.4], .018, GREY); for (const s of [-1, 1]) M.bar([0, 14.6, -1.1], [s * 1.6, 1.1, -.7], .018, GREY);
  if (!sails) { M.bar([0, 2.3, -1.0], [0, 2.3, 4.3], .19, [.05, .09, .18]); M.box(-1.1, 1.1, 2.55, 2.62, 1.2, 3.4, [.05, .09, .18]); return M; }
  // the sails: cut into strips; how far a point is from the mast or the stay is what lets it swing and belly out
  const S = [.72, .71, .67], n = 7, sail = (foot, head, aft, roach) => { for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const p = (u, v) => { const a = foot.map((q, k) => q + (head[k] - q) * v), w = aft * (1 - v) ** (1 - roach); return [[a[0], a[1], a[2] + w * u], u * w]; }, q = [p(j / 4, i / n), p((j + 1) / 4, i / n), p((j + 1) / 4, (i + 1) / n), p(j / 4, (i + 1) / n)], c = i === n - 1 ? [.62, .62, .60] : S; M.quad(q[0][0], q[1][0], q[2][0], q[3][0], c, SAIL, q.map(e => e[1])); } };
  sail([0, 2.35, -1.0], [0, 14.7, -1.05], 5.2, .28); sail([0, 1.5, -5.25], [0, 13.2, -1.65], 4.7, 0); return M;
}
function launch() { // a motor yacht
  const M = new Shape(), L = HALF[1]; M.hull(L, 1.95, 1.35, .30, WHITE, [.03, .05, .10], [.50, .48, .43]); M.box(-1.45, 1.45, 1.35, 2.45, -2.6, 2.4, WHITE, PAINT, 1.3); M.box(-1.47, 1.47, 1.75, 2.25, -2.2, 2.0, DARK, GLASS, .9);
  M.box(-1.3, 1.3, 2.45, 2.95, -.6, 2.6, WHITE, PAINT, .5); M.box(-1.2, 1.2, 2.95, 3.35, -.1, .1, DARK, GLASS, .1); M.box(-1.35, 1.35, 4.25, 4.35, .4, 3.0, WHITE); for (const s of [-1, 1]) M.bar([s * 1.25, 2.6, 2.7], [s * 1.25, 4.3, 2.1], .06, WHITE); M.box(-1.6, 1.6, .35, .5, L - .1, L + .9, TEAK); return M;
}
function llaut() { // the small wooden fishing boat of the islands
  const M = new Shape(), L = HALF[2]; M.hull(L, 1.25, .78, .55, WHITE, [.05, .20, .36], [.36, .24, .13], .5); M.box(-.62, .62, .7, 1.85, -.2, 1.3, WHITE, PAINT, .15); M.box(-.64, .64, 1.25, 1.62, 0, 1.1, DARK, GLASS); M.box(-.72, .72, 1.85, 1.92, -.35, 1.45, [.05, .20, .36]); M.bar([0, .8, -1.1], [0, 3.3, -1.1], .05, TEAK); M.bar([0, .9, -L], [0, 1.9, -L - .05], .07, WHITE); return M;
}
function ferry() {
  const M = new Shape(), L = HALF[4], BLUE = [.03, .09, .24]; M.hull(L, 13, 11, .12, BLUE, WHITE, GREY, .68, PAINT);
  M.box(-12.6, 12.6, 11, 20, -58, 78, WHITE, DECKS, 5); M.box(-11.6, 11.6, 20, 23, -52, 52, WHITE, DECKS, 4); M.box(-13.6, 13.6, 23, 26.4, -50, -36, WHITE, PAINT, 2); M.box(-13.7, 13.7, 24.4, 25.7, -49.3, -37, DARK, GLASS, .9);
  M.box(-4.5, 4.5, 23, 34, 34, 47, BLUE, PAINT, 3); M.box(-4.6, 4.6, 29, 31.5, 36, 47.1, WHITE); M.box(-3.6, 3.6, 34, 35, 38, 46, DARK); M.bar([0, 26, -43], [0, 37, -43], .5, WHITE); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) M.box(s * 13.1 - .9, s * 13.1 + .9, 15.2, 17.4, -28 + i * 18, -18 + i * 18, [.55, .16, .02]); M.box(-12.5, 12.5, 2, 12, L - .2, L + .3, GREY); return M;
}

const VS = COMMON + /* glsl */`in vec3 tone; in vec2 kind; in vec4 iA; in vec4 iB; out vec3 vP; out vec3 vN; out vec3 vO; out vec3 vC; flat out float vK; flat out float vS; out float vU;
void main(){ vec3 p=position,n=normal; vO=p; vC=tone; vK=kind.x; vS=iB.w; vU=kind.y; vec2 f;
  if(kind.x>1.5&&kind.x<2.5){ float a=iB.x*.42,b=iB.x*.16*sin(min(kind.y/5.,1.)*PI)*smoothstep(1.2,4.,p.y); p.x+=kind.y*sin(a)+b*5.; p.z-=kind.y*(1.-cos(a)); n=normalize(vec3(cos(a),.10,-sin(a)-iB.x*.20*(1.-kind.y/2.6))); } // let out to the side away from the wind
  if(kind.x<3.5||kind.x>4.5){ f=vec2(cos(iB.y),sin(iB.y)); p.xy=vec2(p.x*f.x+p.y*f.y,p.y*f.x-p.x*f.y); n.xy=vec2(n.x*f.x+n.y*f.y,n.y*f.x-n.x*f.y); f=vec2(cos(iB.z),sin(iB.z)); p.yz=vec2(p.y*f.x-p.z*f.y,p.z*f.x+p.y*f.y); n.yz=vec2(n.y*f.x-n.z*f.y,n.z*f.x+n.y*f.y); }
  if(iB.w>=0.) p*=1.10+.35*fract(iB.w*7.3);
  vec2 h=vec2(cos(iA.w),sin(iA.w)); vP=iA.xyz+vec3(h.x*p.x-h.y*p.z,p.y,h.y*p.x+h.x*p.z); vN=vec3(h.x*n.x-h.y*n.z,n.y,h.y*n.x+h.x*n.z); gl_Position=projectionMatrix*toEye(vP); }`;
const FS = COMMON + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; in vec3 vC; flat in float vK; flat in float vS; in float vU;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c=vC; float r=.35,cl=cloudSun(vP);
  if(vK>1.5&&vK<2.5){ if(dot(n,v)<0.) n=-n; float seam=smoothstep(.06,.0,abs(fract(vO.y*.55+vU*.05)-.5))*.10; c*=1.-seam; // cloth lets the sun through
    vec3 o=shade(c,n,v,.8,0.,cl,1.)+c*uSunCol*max(dot(-n,uSun),0.)*.55*cl/PI; outColor=vec4(haze(o,vP),1.); return; }
  if(dot(n,v)<0.) n=-n;
  if(vK>.5&&vK<1.5) r=.07;
  if(vK>2.5&&vK<3.5&&vS>=0.) c=vS<.35?vC:vS<.55?vec3(.30,.03,.03):vS<.75?vec3(.02,.15,.14):vec3(.10,.11,.12); // no two alike
  if(vK>5.5){ if(vS>.48) c=vS<.68?vec3(.022,.045,.13):vS<.78?vec3(.25,.03,.03):vS<.88?vec3(.03,.13,.15):vec3(.60,.52,.36); r=.18; }
  else if(vK>4.5){ float px=distance(vP,uCam)*.0012,k=1.-smoothstep(.5,1.6,px); vec2 q=vec2(abs(vN.x)+abs(vN.z)>.5?(abs(vO.x)>11.?vO.z:vO.x):0.,vO.y); float y=fract((q.y-11.)/3.),row=smoothstep(.34,.42,y)*smoothstep(.78,.70,y),w=mix(.62,smoothstep(.10,.18,fract(q.x/2.6))*smoothstep(.90,.82,fract(q.x/2.6)),k); c=mix(c,vec3(.03,.045,.06),row*w); r=mix(.4,.12,row*w); }
  outColor=vec4(haze(shade(c,n,v,r,0.,cl,mix(.72,1.,smoothstep(0.,1.2,vP.y))),vP),1.); }`;
// white water along the sides and behind, drawn over the sea
const WS = COMMON + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; in vec3 vC; flat in float vK; flat in float vS; in float vU;
void main(){ float back=clamp(mix(vC.y,vC.z,.5),0.,1.),e=abs(vU),d=distance(vP,uCam),far=smoothstep(150.,900.,d); vec2 q=vO.xz*vec2(1.6,.55)-vec2(0.,uTime*2.); float z=vnoise(q/max(abs(iSize),.5))*.6+vnoise(q*2.7/max(abs(iSize),.5))*.4;
  float a=(smoothstep(.55,.90,e)*smoothstep(1.,.93,e)*1.1+smoothstep(.45,.0,e)*.9*step(.2,back))*(1.-back)*(1.-back*.4); a*=mix(smoothstep(.32,.62,z+a*.25),.62,far);
  vec3 o=vec3(.62)*(uSunCol*uSun.y*cloudSun(vP)+skyIrr(vec3(0,1,0)))/PI; outColor=vec4(haze(o,vP),clamp(a,0.,1.)*smoothstep(4500.,2500.,d/max(1.,iSize))); }`;

const rnd = (x, z, k) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const WIND = [.83, .55], CELL = 720, NEAR = 120; // where the wind blows to, the same as in the sea
// where ferries go: middle of the loop, half its length and width, where it points, metres a second
const LANES = [{ x: 28500, z: -2400, a: 8600, b: 300, t: Math.atan2(-7800, 16800), v: 9.5 }, { x: -38500, z: 7600, a: 15000, b: 400, t: Math.atan2(14500, -23400), v: 10 }];

export class Boats {
  // back: the heights of the whole island, one every 250 m; from them, how far it is to the nearest land
  constructor(world, back) {
    this.w = world; const n = back.n, D = this.D = new Float32Array(n * n); this.n = n; this.back = back; for (let i = 0; i < n * n; i++) D[i] = back.data[i] < -20 ? 1e5 : 0;
    const r = back.res, g = r * Math.SQRT2, f = (i, x, z, d) => { if (x >= 0 && z >= 0 && x < n && z < n) { const v = D[z * n + x] + d; if (v < D[i]) D[i] = v; } };
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const i = z * n + x; f(i, x - 1, z, r); f(i, x, z - 1, r); f(i, x - 1, z - 1, g); f(i, x + 1, z - 1, g); }
    for (let z = n - 1; z >= 0; z--) for (let x = n - 1; x >= 0; x--) { const i = z * n + x; f(i, x + 1, z, r); f(i, x, z + 1, r); f(i, x + 1, z + 1, g); f(i, x - 1, z + 1, g); }
    this.max = [110, 40, 36, 90, 2]; this.kinds = [yacht(true), launch(), llaut(), yacht(false), ferry()].map((m, k) => this.mesh(m.geo(), this.max[k], mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS })));
    this.trail = [0, 1, 2, 4].map(k => { const m = new Shape(); m.wake(HALF[k], [1.6, 1.9, 1.2, 0, 12.6][k], [10, 46, 9, 0, 520][k], [1.2, 7, 1.2, 0, 34][k]); const o = this.mesh(m.geo(), this.max[k], mat({ side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: VS, fragmentShader: '#define iSize ' + [1, 1.2, .8, 0, 9][k].toFixed(1) + '\n' + WS }), this.kinds[k].at); o.o.renderOrder = 11; return o; });
    this.was = new Map(); this.list = []; this.px = this.pz = 1e9;
    this.lanes = LANES.map((l, i) => ({ ...l, k: 4, s: -1, f: 2 + i * 3.4 + (Date.now() / 1000 / 900) % 1.2, near: 26000 }));
  }
  mesh(g, max, m, at) { const a = at || ['iA', 'iB'].map(() => { const t = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); t.setUsage(THREE.DynamicDrawUsage); return t; }); g.setAttribute('iA', a[0]); g.setAttribute('iB', a[1]); g.instanceCount = 1; const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.w.scene.add(o); return { o, g, at: a }; }
  clear(x, z) { const b = this.back, i = Math.round((x - b.x) / b.res - .5), j = Math.round((z - b.z) / b.res - .5); return i < 0 || j < 0 || i >= this.n || j >= this.n ? 0 : this.D[j * this.n + i]; } // 0 on land, and off the map, where nobody knows
  // is the whole loop at least this far from the land?
  free(b, m) { for (let i = 0; i < 32; i++) { const q = this.spot(b, i * .19635); if (this.clear(q.x, q.z) < m) return false; } return true; }
  spot(b, f) { const c = Math.cos(b.t), s = Math.sin(b.t), u = b.a * Math.cos(f), v = b.b * Math.sin(f), du = -b.a * Math.sin(f), dv = b.b * Math.cos(f), l = Math.hypot(du, dv) || 1; return { x: b.x + u * c - v * s, z: b.z + u * s + v * c, dx: (du * c - dv * s) / l, dz: (du * s + dv * c) / l, l }; }
  make(i, j) { // the boat of one square of sea, always the same one
    const R = k => rnd(i, j, k), x = (i + .15 + .7 * R(1)) * CELL, z = (j + .15 + .7 * R(2)) * CELL, d = this.clear(x, z), r = R(3), few = this.w.q.level === 0 ? .7 : 1; if (d < 420) return null;
    const b = { x, z, s: R(4), f: R(5) * 6.283, near: 6500 };
    if (r > (d < 4500 ? .75 : .25) * few) return null; const k = R(8) < .72 ? 0 : 1; for (const g of [1, .6, .35, .18]) { Object.assign(b, k ? { k, a: (600 + 900 * R(6)) * g, b: 260 * g, t: R(7) * 6.28, v: 8 + 4 * R(9) } : { k, a: (500 + 500 * R(6)) * g, b: 70, t: Math.atan2(WIND[0], -WIND[1]) + (R(7) - .5) * .7, v: 2.6 + 1.2 * R(9) }); if (this.free(b, k ? 480 : 400)) return b; } return null;
  }
  inshore(i, j) { // off the beaches and in the bays: yachts at anchor, in groups, and now and then a fishing boat or one under sail. 0: the land here is not loaded yet
    const R = k => rnd(i, j, k + 20), busy = rnd(Math.floor(i / 6), Math.floor(j / 6), 31) < .6 ? .5 : .08, r = R(3); if (r > busy * (this.w.q.level === 0 ? .75 : 1)) return null;
    const x = (i + .15 + .7 * R(1)) * NEAR, z = (j + .15 + .7 * R(2)) * NEAR, h = (x, z) => this.w.land.height(x, z), d = h(x, z); if (d === -20) return 0; if (d > -5.5 || d < -22 && R(4) < .55) return null;
    const open = (a, lim) => { for (let k = 0; k < 8; k++) if (h(x + a * Math.cos(k * .785), z + a * Math.sin(k * .785)) > lim) return false; return true; }; if (!open(22, -3)) return null;
    const b = { x, z, s: R(5), f: R(6) * 6.283, near: 4500, k: 3, a: 0, b: 0, t: 0, v: 0 }, a = 50 + 40 * R(7); const deep = c => { for (let k = 0; k < 24; k++) { const q = this.spot(c, k * .262); if (h(q.x, q.z) > -4.5) return false; } return true; }, c = R(8) > .80 ? { ...b, k: 0, a: a * 1.6, b: 40, t: Math.atan2(WIND[0], -WIND[1]), v: 2.4 } : R(8) < .2 ? { ...b, k: 2, a, b: 28, t: R(9) * 6.28, v: 2.2 } : b;
    return deep(c) ? c : b;
  }
  plan(x, z) {
    this.px = x; this.pz = z; const now = new Map(), all = (size, far, name, make) => { const n = Math.ceil(far / size), I = Math.floor(x / size), J = Math.floor(z / size); for (let i = I - n; i <= I + n; i++) for (let j = J - n; j <= J + n; j++) { const key = name + i + '_' + j; const b = this.was.get(key); now.set(key, b === undefined || b === 0 ? make.call(this, i, j) : b); } };
    all(CELL, 6500, 'a', this.make); all(NEAR, 2400, 'b', this.inshore); this.was = now;
    // the map of the whole island is coarse: as the real shore gets loaded, take out any boat whose loop comes too near it
    for (const [key, b] of now) { if (!b || b.ok || !b.v) continue; let known = true, bad = false; for (let k = 0; k < 48 && !bad; k++) { const q = this.spot(b, k * .1309), h = this.w.land.height(q.x, q.z); if (h === -20) known = false; else if (h > -4) bad = true; } if (bad) now.set(key, null); else b.ok = known; }
    const d = b => Math.hypot(b.x - x, b.z - z); this.list = [...this.lanes, ...[...now.values()].filter(Boolean).sort((a, b) => d(a) - d(b))];
  }
  update(eye, dt) {
    if (Math.hypot(eye.x - this.px, eye.z - this.pz) > 300) this.plan(eye.x, eye.z); const c = [0, 0, 0, 0, 0], T = this.T = (this.T || 0) + dt;
    for (const b of this.list) {
      if (b.v) b.f += b.v * dt / Math.max(20, this.spot(b, b.f).l); const q = this.spot(b, b.f), far = Math.hypot(q.x - eye.x, q.z - eye.z), K = this.kinds[b.k]; if (far > b.near || c[b.k] >= this.max[b.k]) continue;
      const e = b.s * 50, sw = b.k === 4 ? .1 : 1, head = b.v ? Math.atan2(q.dx, -q.dz) : Math.atan2(-WIND[0], WIND[1]) + .22 * Math.sin(T * .05 + e), side = b.k ? 0 : Math.max(-1, Math.min(1, (q.dx * WIND[1] - q.dz * WIND[0]) * 2.5)), i = c[b.k]++ * 4;
      K.at[0].array.set([q.x, sw * (.10 * Math.sin(T * 1.1 + e) + .05 * Math.sin(T * 1.9 + e * 3)) + .055 * Math.sin(U.uTime.value * .785) + .03 * Math.sin(U.uTime.value * .33 + 1), q.z, head], i); K.at[1].array.set([side, side * .24 + sw * (b.v ? .025 : .05) * Math.sin(T * 1.3 + e), (b.k === 1 ? .05 : 0) + sw * .02 * Math.sin(T * 1.6 + e * 2), b.k === 4 ? -1 : b.s], i);
    }
    this.kinds.forEach((K, k) => { const t = this.trail[[0, 1, 2, -1, 3][k]]; K.g.instanceCount = c[k]; K.o.visible = c[k] > 0; if (t) { t.g.instanceCount = c[k]; t.o.visible = c[k] > 0; } if (c[k]) for (const a of K.at) { a.clearUpdateRanges(); a.addUpdateRange(0, c[k] * 4); a.needsUpdate = true; } });
  }
}
