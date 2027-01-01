// Flocks of sheep under the olive and almond trees of Mallorca, as the farmers there keep them to hold the grass short: the
// red-headed breed of the island. Which orchards have a flock is made up, and the same every time. They graze, take a step,
// lie in the shade, and look up when somebody rides by. Lambs in the almond season and in April; in summer they are shorn.
import * as THREE from './lib/three.module.min.js';
import { mat, mode, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';
import { gunzip } from './decode.js';

const VS = () => COMMON + /* glsl */`in vec4 wt; in vec4 iA; in vec4 iB; in vec4 iC; out vec3 vP; out vec3 vN; out vec3 vO; flat out vec2 vK;
void rot(inout vec2 p,float a){ float c=cos(a),s=sin(a); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
void turn(inout vec3 p,inout vec3 n,vec2 o,float a){ p.xy-=o; rot(p.xy,a); p.xy+=o; rot(n.xy,a); }
void main(){ vec3 p=position,n=normal; vO=p; vK=vec2(wt.w,iC.x); float leg=floor(wt.z/64.),w=fract(wt.z/64.)*64./63.,go=max(0.,iB.y),lie=max(0.,-iB.y); ${mode.almond || mode.april ? '' : 'if(wt.w<.5) p-=n*.030*smoothstep(.36,.5,p.y);'}
  if(w>.001){ bool back=leg>1.5; float f=iB.x+(leg<.5?0.:leg<1.5?PI:leg<2.5?PI*.62:PI*1.62); // four beats to a stride
    float knee=smoothstep(.29,.21,p.y)*w; turn(p,n,back?vec2(-.40,.24):vec2(.228,.265),(back?-.55:-1.05)*max(0.,cos(f))*go*knee); turn(p,n,back?vec2(-.32,.47):vec2(.235,.44),.40*sin(f)*go*w); 
    p.x+=(back?.16:-.10)*lie*smoothstep(.34,.0,position.y); } // the legs go under the body
  p.y+=.012*go*sin(iB.x*2.)*(1.-w);
  if(wt.x>0.){ turn(p,n,vec2(.475,.745),.80*iB.z*wt.y); turn(p,n,vec2(.27,.50),-1.62*iB.z*wt.x); p.x-=.27; rot(p.xz,iB.w*wt.x); p.x+=.27; rot(n.xz,iB.w*wt.x); }
  p.y-=.05*iB.z*smoothstep(-.3,.3,p.x)*(1.-w); p.y=mix(p.y,max(p.y-.27,.02+.10*max(p.y,0.)),lie);
  p*=iC.y; vec2 h=vec2(cos(iA.w),sin(iA.w)); vP=iA.xyz+vec3(h.x*p.x-h.y*p.z,p.y+iC.z*p.x+iC.w*p.z*.6,h.y*p.x+h.x*p.z); vN=vec3(h.x*n.x-h.y*n.z,n.y,h.y*n.x+h.x*n.z); gl_Position=projectionMatrix*toEye(vP); }`;
const FS = COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; flat in vec2 vK;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c; float r=.9,s=vK.y,z=abs(vO.z),d=distance(vP,uCam),near=1.-smoothstep(5.,20.,d),big=fbm2(vO.xy*6.+s*31.); bool dark=s>.93;
  if(vK.x<.5){ float lock=vnoise(vec2(vO.x*38.+vO.z*21.,vO.y*52.+s*9.)),curl=vnoise(vec2(vO.x*92.-vO.y*33.,vO.y*88.+vO.z*64.)); c=dark?vec3(.060,.038,.026):mix(vec3(.45,.38,.28),vec3(.53,.47,.37),fract(s*7.3)); c*=.80+.35*big;
    c=mix(c,dark?c*.6:vec3(.25,.17,.10),smoothstep(.42,.28,vO.y+(big-.5)*.1)*.6); c*=mix(1.,.60+.42*lock+.28*curl,near); vec3 t=normalize(cross(n,vec3(0,1,0))+1e-4); n=normalize(n+(t*(lock-.5)+vec3(0,1,0)*(curl-.5))*.75*near); }
  else if(vK.x<1.5){ float hair=vnoise(vec2(vO.x*40.,vO.y*120.+vO.z*60.)); c=dark?vec3(.040,.025,.018):mix(vec3(.135,.052,.022),vec3(.20,.092,.042),fract(s*5.1)); c*=.75+.5*big; c=mix(c,c*1.6+.05,smoothstep(.640,.675,vO.x)*.55); c*=1.-.8*smoothstep(.0085,.005,distance(vec2(vO.y,z),vec2(.682,.017)))*step(.68,vO.x); c*=1.-.6*smoothstep(.005,.002,abs(vO.y-.668+(.70-vO.x)*.25))*step(.63,vO.x)*step(vO.y,.69); if(vO.y>.72&&vO.x<.50&&z>.07) c=mix(c,vec3(.34,.17,.12),.45*step(0.,-n.y)); c*=mix(1.,.75+.5*hair,near); r=.8; }
  else if(vK.x<2.5){ c=vec3(.035,.028,.022); r=.5; } else { c=mix(vec3(.26,.16,.04),vec3(.004),smoothstep(.0055,.004,abs(vO.y-.800))); r=.08; }
  float ao=mix(.55,1.,smoothstep(-.7,.3,n.y))*mix(.70,1.,smoothstep(.0,.45,vO.y)); vec3 L=groundL(vP.xz,1.); outColor=vec4(haze(shade(c,n,v,r,0.,L.x*castShadow(vP,n),ao*mix(1.,L.y,.7))*daylight(vP),vP),1.); }`;

const h2 = (x, z, k) => { let h = Math.imul(Math.round(x), 374761393) + Math.imul(Math.round(z), 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const R0 = (a, b) => a + Math.random() * (b - a), near = (a, b, k) => a + Math.max(-k, Math.min(k, b - a)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const FLOCKS = .45, TILE = 130; // so many of the squares of an orchard have sheep, and how wide those squares are

export class Sheep {
  static async load(world, base = new URL('.', import.meta.url).href) {
    const g = new Sheep(), r = await fetch(base + 'data/sheep.bin'); if (!r.ok) throw new Error('sheep ' + r.status); g.w = world; const l = world.q.level; g.max = [10, 16, 26, 32][l]; g.reach = [110, 140, 180, 200][l]; g.flocks = new Map(); g.open = []; g.scan = 0;
    g.build(await gunzip(new Uint8Array(await r.arrayBuffer())), l ? [0, 1, 2] : [1, 2]); g.far = l ? [13, 38] : [13]; return g;
  }
  build(b, use) { // use: which of the three, from fine to coarse
    const H = new Uint32Array(b.buffer, b.byteOffset, 6), vs = VS(), o = { side: THREE.DoubleSide, vertexShader: vs }, m = mat({ ...o, fragmentShader: FS }), depth = mat({ ...o, fragmentShader: 'void main(){ outColor=vec4(1.); }' }); let k = 24; this.sets = [];
    for (let j = 0; j < 3; j++) {
      const n = H[j * 2], c = H[j * 2 + 1], at = k; k += n * 16 + c * 2; if (!use.includes(j)) continue; const q = new Int16Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + n * 12)), w = b.subarray(at + n * 12, at + n * 16), P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { P[i * 3 + e] = q[i * 6 + e] / 20000; N[i * 3 + e] = q[i * 6 + 3 + e] / 32000; }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('wt', new THREE.BufferAttribute(Float32Array.from(w, (x, i) => i % 4 < 2 ? x / 255 : x), 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.buffer.slice(b.byteOffset + at + n * 16, b.byteOffset + k)), 1));
      const A = ['iA', 'iB', 'iC'].map(a => { const t = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, t); return t; }); g.instanceCount = 1; // one sheep of size nothing keeps the shader ready
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.cast = true; mesh.userData.castMax = 1; mesh.userData.depth = depth; this.w.scene.add(mesh); this.sets.push({ mesh, A, n: 0 });
    }
  }
  // the trunks that stand near a place; null as long as the trees there have not been planted
  trunks(x, z, r) {
    const out = [], P = this.w.plants; for (const L of P.layers) { if (L.kind !== 0) continue; for (let j = Math.floor((z - r) / L.cell); j * L.cell < z + r; j++) for (let i = Math.floor((x - r) / L.cell); i * L.cell < x + r; i++) { const c = L.cells.get(i * 65536 + j); if (!c) return null; for (let k = 0; k < c.length; k += 8) if (Math.hypot(c[k] - x, c[k + 2] - z) < r) out.push([c[k], c[k + 2]]); } }
    return out;
  }
  free(F, x, z) { const P = this.w.plants; if (!P.fields.in(F.f, x, z) || P.bare(x, z)) return false; const c = P.look(x, z); return c.y > .9 && c.s < .38 && c.d > 7.2 && !F.trees.some(t => Math.hypot(t[0] - x, t[1] - z) < .95); }
  // the flock in this square of an orchard: somewhere you can see it from the road. null: not yet, because the land is not loaded
  settle(f, u, v) {
    const P = this.w.plants, T = this.w.terrain, R = k => h2(f.x0 + u * 7, f.z0 + v * 7, k), x0 = Math.max(f.x0, u * TILE), x1 = Math.min(f.x1, (u + 1) * TILE), z0 = Math.max(f.z0, v * TILE), z1 = Math.min(f.z1, (v + 1) * TILE), spots = [], road = []; if (R(91) > FLOCKS) return { all: [] };
    for (const r of this.w.routes) for (let i = 0; i < r.n; i += 3) { const q = r.p[i]; if (q[0] > x0 - 48 && q[0] < x1 + 48 && q[2] > z0 - 48 && q[2] < z1 + 48) road.push(q); } if (!road.length) return { all: [] };
    for (let z = z0 + 3; z < z1; z += 4) for (let x = x0 + 3; x < x1; x += 4) { if (!P.fields.in(f, x, z)) continue; if (T.height(x, z) === -20) return null; let d = 1e9; for (const q of road) d = Math.min(d, Math.hypot(q[0] - x, q[2] - z)); if (d < 10 || d > 46) continue; const c = P.look(x, z); if (c.d > 9 && c.s < .3) spots.push([x, z, d]); } if (!spots.length) return { all: [] };
    spots.sort((a, b) => a[2] - b[2]); if (spots.length > 3) spots.length = Math.ceil(spots.length * .12); const [x, z] = spots[Math.floor(R(92) * spots.length)], trees = this.trunks(x, z, 20); if (!trees) return null; const F = { f, x, z, trees, all: [] }, n = Math.round((this.w.q.level ? 9 : 6) + R(93) * (this.w.q.level ? 10 : 4)), young = mode.almond ? .45 : mode.april ? .30 : 0, face = R(94) * 6.28;
    for (let i = 0, k = 0; i < n && k < 90; k++) {
      const a = k * 2.4 + R(95) * 6, r = 1.1 + 1.35 * Math.sqrt(k) * (.85 + .3 * R(100 + k)), X = x + Math.cos(a) * r * 1.25, Z = z + Math.sin(a) * r; if (!this.free(F, X, Z) || F.all.some(g => Math.hypot(g.x - X, g.z - Z) < 1.25)) continue; i++;
      const shade = trees.some(t => Math.hypot(t[0] - X, t[1] - Z) < 2.6), lie = R(200 + k) < (shade ? .5 : .12) ? 1 : 0, g = { x: X, z: Z, a: face + (R(300 + k) - .5) * 3.4, v: 0, ph: R(400 + k) * 6, seed: R(500 + k), size: .94 + .14 * R(600 + k), lie, pitch: 0, yaw: 0, t: R0(0, 6), eat: Math.random() < .8, go: null, calm: R(700 + k) }; F.all.push(g);
      if (!lie && R(800 + k) < young) { const b = g.a + 1.57, lx = X + Math.cos(b) * .75, lz = Z + Math.sin(b) * .75; if (this.free(F, lx, lz) && !F.all.some(o => o !== g && Math.hypot(o.x - lx, o.z - lz) < .8)) F.all.push({ ...g, x: lx, z: lz, seed: R(900 + k), size: .46 + .12 * R(950 + k), eat: false, lamb: true, a: g.a + (R(960 + k) - .5) }); }
    }
    return F;
  }
  update(dt, me) { // me: { fx, fz } the way the rider looks
    const p = this.w.focus, P = this.w.plants, T = this.w.terrain; if (!P?.fields) return;
    if ((this.scan -= dt) <= 0) { this.scan = .8; const r = this.reach + 20; this.open = []; let made = 0; for (const f of P.fields.near(p.x - r, p.z - r, p.x + r, p.z + r)) { if (f.kind !== 0) continue;
      for (let v = Math.floor(Math.max(f.z0, p.z - r) / TILE); v * TILE < Math.min(f.z1, p.z + r); v++) for (let u = Math.floor(Math.max(f.x0, p.x - r) / TILE); u * TILE < Math.min(f.x1, p.x + r); u++) { const key = f.x0 + '_' + f.z0 + '_' + u + '_' + v; let F = this.flocks.get(key); if (!F && made < 2) { F = this.settle(f, u, v); if (F) { this.flocks.set(key, F); made++; } } if (F?.all.length) this.open.push(F); } } }
    const show = []; for (const F of this.open) for (const g of F.all) { const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz); if (d < this.reach && !(d > 30 && dx * me.fx + dz * me.fz < -20)) show.push([d, g, F, dx, dz]); } show.sort((a, b) => a[0] - b[0]); for (const s of this.sets) s.n = 0;
    for (const [d, g, F, dx, dz] of show.slice(0, this.max)) {
      g.t -= dt; const wary = d < 24 && g.calm > .3;
      if (g.go) { const ex = g.go[0] - g.x, ez = g.go[1] - g.z, l = Math.hypot(ex, ez); if (l < .08) { g.go = null; g.t = R0(4, 11); g.eat = !g.lamb || Math.random() < .3; } else { const e = wrap(Math.atan2(ez, ex) - g.a); g.a += Math.max(-1.6 * dt, Math.min(1.6 * dt, e)); g.v = near(g.v, (g.lamb ? .7 : .42) * Math.max(.05, Math.cos(e)), dt); const k = Math.min(l, g.v * dt); if (Math.cos(e) > .2) { g.x += ex / l * k; g.z += ez / l * k; } } }
      else { g.v = near(g.v, 0, 2 * dt); if (g.t < 0) { g.t = R0(4, 12); if (!g.lie) { if (Math.random() < .45) { const a = g.a + R0(-.9, .9), l = R0(.5, 1.5), x = g.x + Math.cos(a) * l, z = g.z + Math.sin(a) * l; if (this.free(F, x, z) && Math.hypot(x - F.x, z - F.z) < 13 && !F.all.some(o => o !== g && Math.hypot(o.x - x, o.z - z) < (o.lamb || g.lamb ? .65 : 1.15))) g.go = [x, z]; } else g.eat = !g.lamb && Math.random() < .85; } } }
      const down = g.eat && !g.go && !wary && !g.lie ? 1 : 0; g.pitch += (down - g.pitch) * Math.min(1, dt * 2); const yaw = wary ? Math.max(-1.1, Math.min(1.1, wrap(Math.atan2(-dz, -dx) - g.a))) : 0; g.yaw += (yaw - g.yaw) * Math.min(1, dt * 3); g.ph += g.v * dt * 6.283 / ((.42 + .22 * g.v) * g.size);
      const cx = Math.cos(g.a), cz = Math.sin(g.a), f = .32 * g.size, hf = T.height(g.x + cx * f, g.z + cz * f), hb = T.height(g.x - cx * f, g.z - cz * f), rf = T.height(g.x - cz * .15, g.z + cx * .15), rb = T.height(g.x + cz * .15, g.z - cx * .15); if (hf === -20 || hb === -20) continue;
      let k = this.far.findIndex(r => d < r); if (k < 0) k = this.far.length; const S = this.sets[k], i = S.n++, nib = g.pitch > .8 ? .03 * Math.sin(performance.now() * .006 + g.ph * 9) : 0; S.A[0].setXYZW(i, g.x, (hf + hb) / 2 - .01, g.z, g.a); S.A[1].setXYZW(i, g.ph, g.lie ? -1 : Math.min(1.25, g.v / .6), g.pitch + nib, g.yaw); S.A[2].setXYZW(i, g.seed, g.size, Math.max(-.5, Math.min(.5, (hf - hb) / (2 * f))), Math.max(-.5, Math.min(.5, (rf - rb) / .3)));
    }
    for (const s of this.sets) { if (!s.n) s.A[2].setY(0, 0); s.mesh.geometry.instanceCount = Math.max(1, s.n); for (const t of s.A) t.needsUpdate = true; }
  }
}
