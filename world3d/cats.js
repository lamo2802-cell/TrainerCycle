// Cats in the towns and villages of Mallorca: on the warm stone at the foot of a wall, washing themselves of every care, or
// on their way along a street. Where they are is made up, and the same every time. They look up when somebody rides by.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';
import { gunzip } from './decode.js';

// the same head three times: walking, sitting, lying
const HEADS = [[.235, .283], [.100, .322], [.190, .150]];
const VS = COMMON + /* glsl */`in vec4 wt; in vec4 iA; in vec4 iB; uniform vec2 uHead; out vec3 vP; out vec3 vN; out vec3 vO; flat out float vS; out float vH;
void rot(inout vec2 p,float a){ float c=cos(a),s=sin(a); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
void main(){ vec3 p=position,n=normal; vO=p; vS=iB.x; vH=wt.y; float leg=floor(wt.z/64.),w=fract(wt.z/64.)*64./63.;
  if(w>.001){ bool back=leg>1.5; float f=iB.y+(leg<.5?0.:leg<1.5?PI:leg<2.5?PI*.55:PI*1.55),a=.42*sin(f)*iB.z*w; vec2 o=back?vec2(-.16,.20):vec2(.12,.19); p.xy-=o; rot(p.xy,a); p.xy+=o; rot(n.xy,a); p.y+=.022*max(0.,cos(f))*iB.z*w; }
  p.z+=wt.x*(.030*sin(uTime*1.4+iB.x*40.)+.018*sin(uTime*3.1+iB.x*70.)); // the tip of the tail is never quite still
  vec2 h0=vec2(uHead.x,0.); p.xz-=h0; rot(p.xz,iB.w*wt.y); p.xz+=h0; rot(n.xz,iB.w*wt.y);
  p*=iA.w; vec2 h=vec2(cos(iA.y),sin(iA.y)); vP=vec3(iA.x,0.,iA.z)+vec3(h.x*p.x-h.y*p.z,p.y,h.y*p.x+h.x*p.z); vP.y+=iC; vN=vec3(h.x*n.x-h.y*n.z,n.y,h.y*n.x+h.x*n.z); gl_Position=projectionMatrix*toEye(vP); }`.replace('in vec4 iB;', 'in vec4 iB; in float iC;');
const FS = COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; flat in float vS; in float vH; uniform vec2 uHead; float blob(vec3 p){ return vnoise(p.xy+p.z*vec2(.7,1.3)); }
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c,q=vO-vec3(uHead,0.); float s=vS,z=abs(vO.z),d=distance(vP,uCam),nr=1.-smoothstep(4.,16.,d),k=s*8.,f=fract(k*3.7),r=.82; vec3 w=vec3(.56,.53,.47);
  float stripe=smoothstep(-.15,.55,sin((vO.x+vO.y*.35+.012*sin(vO.y*60.))*(125.+30.*f)+6.*vnoise(vO.xy*19.+s*50.)))*(.45+.55*vnoise(vO.xy*31.+s*9.)); if(vH>.5) stripe=smoothstep(-.1,.5,sin(abs(q.z)*330.+q.y*40.))*step(.0,q.y)*step(q.x,.034);
  float patch_=smoothstep(.50,.54,blob(vO*vec3(13.,11.,9.)+s*90.)),low=smoothstep(.10,.045,vO.y+.25*max(0.,-n.y)*.1),bib=smoothstep(.030,.006,z)*step(uHead.x-.10,vO.x)*smoothstep(uHead.y-.03,uHead.y-.05,vO.y),muz=smoothstep(.030,.022,length((q-vec3(.036,-.014,0.))*vec3(1.,1.25,1.)));
  if(k<2.){ c=mix(vec3(.46,.235,.085),vec3(.31,.130,.038),stripe); c=mix(c,w,max(muz,bib)*step(.35,f)); } // ginger
  else if(k<3.4){ c=vec3(.018,.017,.018); c=mix(c,w,max(bib,muz)*step(.6,f)); } // black, some with a white bib
  else if(k<5.2){ c=mix(vec3(.205,.170,.125),vec3(.060,.049,.038),stripe); c=mix(c,w,max(muz,max(bib,low))*step(.45,f)); } // tabby
  else if(k<6.4) c=mix(w,vec3(.022,.021,.021),patch_*(1.-muz)); // black and white
  else if(k<7.3) c=mix(mix(w,vec3(.48,.20,.055),patch_*(1.-muz)),vec3(.022,.020,.019),smoothstep(.56,.60,blob(vO.zyx*vec3(12.,10.,14.)+s*33.))*(1.-muz)); // three colours
  else c=vec3(.145,.150,.165); // grey
  c*=.86+.28*mix(.5,vnoise(vec2(vO.x*160.+vO.z*60.,vO.y*210.)),nr);
  if(vH>.6){ vec2 e=vec2(q.y-.005,abs(q.z)-.0195); float face=step(.020,q.x),l=length(e*vec2(1.,.92)); // eyes, a pink nose, the line of the mouth
    float eye=face*smoothstep(.0076,.0064,l); vec3 iris=fract(s*23.)<.6?vec3(.24,.27,.06):vec3(.33,.19,.03); c=mix(c,vec3(.012),face*smoothstep(.0096,.0080,l)*.8); c=mix(c,mix(iris,vec3(.004),smoothstep(.0031,.0019,abs(e.y))),eye); r=mix(r,.12,eye);
    c=mix(c,vec3(.34,.13,.11),smoothstep(.0068,.0050,length(vec2(q.y+.003,q.z)))*step(.036,q.x)); c*=1.-.55*smoothstep(.0020,.0008,abs(q.y+.0135+.0-abs(q.z)*.25))*step(abs(q.z),.014)*step(.034,q.x)*nr;
    c=mix(c,vec3(.36,.17,.14),.7*smoothstep(.034,.042,q.y)*step(.0,dot(vec2(q.x+.004,0.),vec2(1.,0.)))*smoothstep(.016,.006,abs(abs(q.z)-.030))*step(q.y,.056)); } // the inside of the ears
  float ao=mix(.55,1.,smoothstep(-.7,.3,n.y))*mix(.62,1.,smoothstep(.0,.10,vO.y)),fuzz=pow(1.-clamp(dot(n,v),0.,1.),3.); c*=1.+.7*fuzz; vec3 L=groundL(vP.xz,1.);
  outColor=vec4(haze(shade(c,n,v,r,0.,L.x*castShadow(vP,n),ao*mix(1.,L.y,.7))*daylight(vP),vP),1.); }`;

const hash = (x, z, k) => { let h = Math.imul(Math.round(x), 374761393) + Math.imul(Math.round(z), 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), EVERY = 24, SHARE = .55; // metres of street to a place, and how many of the places have a cat

export class Cats {
  static async load(world, base = new URL('.', import.meta.url).href) {
    const g = new Cats(), r = await fetch(base + 'data/cat.bin'); if (!r.ok) throw new Error('cats ' + r.status); g.w = world; const l = world.q.level; g.max = [8, 12, 16, 20][Math.min(3, l)]; g.reach = [45, 60, 80, 95][Math.min(3, l)]; g.at = new Map(); g.open = []; g.scan = 0; g.build(await gunzip(new Uint8Array(await r.arrayBuffer())), l); return g;
  }
  build(b, l) {
    const H = new Uint32Array(b.buffer, b.byteOffset, 12); let k = 48; this.sets = []; this.fine = l ? 9 : 0;
    for (let j = 0; j < 6; j++) {
      const n = H[j * 2], c = H[j * 2 + 1], at = k; k += n * 16 + c * 2; if (!l && !(j & 1)) { this.sets.push(null); continue; }
      const q = new Int16Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + n * 12)), w = b.subarray(at + n * 12, at + n * 16), P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { P[i * 3 + e] = q[i * 6 + e] / 50000; N[i * 3 + e] = q[i * 6 + 3 + e] / 32000; }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('wt', new THREE.BufferAttribute(Float32Array.from(w, (x, i) => i % 4 < 2 ? x / 255 : x), 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.buffer.slice(b.byteOffset + at + n * 16, b.byteOffset + k)), 1));
      const A = [['iA', 4], ['iB', 4], ['iC', 1]].map(([a, s]) => { const t = new THREE.InstancedBufferAttribute(new Float32Array(this.max * s), s); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, t); return t; }); g.instanceCount = 1; // one cat of size nothing keeps the shader ready
      const o = { side: THREE.DoubleSide, vertexShader: VS }, u = () => ({ uHead: { value: new THREE.Vector2(...HEADS[j >> 1]) } }), mesh = new THREE.Mesh(g, mat({ ...o, uniforms: u(), fragmentShader: FS })); mesh.frustumCulled = false; mesh.userData.cast = true; mesh.userData.castMax = 0; mesh.userData.depth = mat({ ...o, uniforms: u(), fragmentShader: 'void main(){ outColor=vec4(1.); }' }); this.w.scene.add(mesh); this.sets.push({ mesh, A, n: 0 });
    }
  }
  // the cats at one place beside the road: at the foot of the wall there. null: not yet, because the land is not loaded
  settle(i, sd) {
    const { route, terrain: T, bare, house } = this.w, p = route.p[i], f = route.f[i], R = k => hash(i, sd * 7, k), at = (x, u = 0) => [p[0] - f[1] * x * sd + f[0] * u, p[2] + f[0] * x * sd + f[1] * u], out = []; if (!house || R(1) > SHARE) return out;
    let wall = 0; for (let x = 5.4; x < 12; x += .25) { const q = at(x); if (house(q[0], q[1])) { wall = x; break; } } if (!wall || wall < 6.1) return out;
    const n = R(2) < .18 ? 2 + (R(3) < .4 ? 1 : 0) : 1, walker = n === 1 && R(4) < .34, free = (x, z) => !house(x, z) && !bare?.(x, z) && !(this.w.sideGap?.(x, z) < .4); 
    for (let k = 0; k < n; k++) { const q = at(wall - .95 - (k ? R(10 + k) * .35 : 0), k * (.55 + .5 * R(20 + k))); if (!free(...q)) continue; const y = T.height(...q); if (y === -20) return null; if (Math.abs(y - p[1]) > .7) continue;
      const along = Math.atan2(f[1], f[0]) + (R(5) < .5 ? Math.PI : 0), face = Math.atan2(-f[0] * sd, f[1] * sd); out.push({ x: q[0], z: q[1], x0: q[0], z0: q[1], fx: f[0], fz: f[1], pose: walker ? 0 : R(30 + k) < .55 ? 1 : 2, a: walker ? along : face + (R(40 + k) - .5) * 2.6, seed: R(50 + k), size: .94 + .16 * R(60 + k), v: 0, ph: 0, yaw: 0, t: R(70 + k) * 6, go: null, free }); }
    return out;
  }
  update(dt, me) { // me: { fx, fz } the way the rider looks
    const p = this.w.focus, T = this.w.terrain, route = this.w.route, town = route.town; if (!town) return;
    if ((this.scan -= dt) <= 0) { this.scan = .7; this.open = []; const gap = Math.round(EVERY / route.step), r2 = (this.reach + 12) ** 2; let made = 0; for (let i = gap; i < route.n - 2; i += gap) { if (!town[i]) continue; const q = route.p[i]; if ((q[0] - p.x) ** 2 + (q[2] - p.z) ** 2 > r2) continue; for (const sd of [-1, 1]) { const key = i * sd; let L = this.at.get(key); if (!L && made < 4) { L = this.settle(i, sd); if (L) { this.at.set(key, L); made++; } } if (L) this.open.push(...L); } } }
    const show = []; for (const g of this.open) { const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz); if (d < this.reach && !(d > 20 && dx * me.fx + dz * me.fz < -12)) show.push([d, g, dx, dz]); } show.sort((a, b) => a[0] - b[0]); for (const s of this.sets) if (s) s.n = 0;
    for (const [d, g, dx, dz] of show.slice(0, this.max)) {
      g.t -= dt; const wary = d < 15;
      if (g.pose === 0) { // up and down the street, with a stop now and then
        if (g.go) { const ex = g.go[0] - g.x, ez = g.go[1] - g.z, l = Math.hypot(ex, ez); if (l < .06) { g.go = null; g.t = 1.5 + 5 * Math.random(); } else { const e = wrap(Math.atan2(ez, ex) - g.a); g.a += Math.max(-2.6 * dt, Math.min(2.6 * dt, e)); const to = d < 7 ? 0 : .62; g.v += Math.max(-2 * dt, Math.min(dt, to - g.v)); const k = Math.min(l, g.v * dt) * Math.max(0, Math.cos(e)); g.x += ex / l * k; g.z += ez / l * k; } }
        else { g.v = Math.max(0, g.v - 2 * dt); if (g.t < 0) { const u = (Math.random() - .5) * 11, x = g.x0 + g.fx * u, z = g.z0 + g.fz * u; let ok = true; for (let k = 1; k <= 8 && ok; k++) ok = g.free(g.x + (x - g.x) * k / 8, g.z + (z - g.z) * k / 8); if (ok) g.go = [x, z]; g.t = 1; } }
        g.ph += g.v * dt * 6.283 / (.34 * g.size);
      }
      const yaw = wary ? Math.max(-1.25, Math.min(1.25, wrap(Math.atan2(-dz, -dx) - g.a))) : g.v > .1 ? 0 : .55 * Math.sin(g.seed * 50 + performance.now() * .0002 * (1 + g.seed)); g.yaw += (yaw - g.yaw) * Math.min(1, dt * 3.5);
      const y = T.height(g.x, g.z); if (y === -20) continue; const S = this.sets[g.pose * 2 + (d < this.fine ? 0 : 1)], i = S.n++; S.A[0].setXYZW(i, g.x, g.a, g.z, g.size); S.A[1].setXYZW(i, g.seed, g.ph, Math.min(1, g.v / .45), g.yaw); S.A[2].setX(i, y);
    }
    for (const s of this.sets) if (s) { if (!s.n) s.A[0].setW(0, 0); s.mesh.geometry.instanceCount = Math.max(1, s.n); for (const t of s.A) t.needsUpdate = true; }
  }
}
