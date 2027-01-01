// The dogs that people take for a walk (people-britain.js): a Labrador, a terrier and a spaniel, each on a lead, made by
// dog.py into data/dogs.bin. They trot a little ahead, stop now and then for a good sniff and wag their tails.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, LIGHT } from './glsl.js';
import { gunzip } from './decode.js';

const VS = COMMON + /* glsl */`in vec4 wt; in vec4 iA; in vec4 iB; in vec4 iC; uniform vec4 uFore,uHind; uniform vec2 uNk,uHd,uTl; out vec3 vP; out vec3 vN; out vec3 vO; flat out vec2 vK; // iA: place, heading; iB: step, how much it steps, head down, look aside; iC: coat, size, slope, tail
void rot(inout vec2 p,float a){ float c=cos(a),s=sin(a); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
void turn(inout vec3 p,inout vec3 n,vec2 o,float a){ p.xy-=o; rot(p.xy,a); p.xy+=o; rot(n.xy,a); }
void main(){ vec3 p=position,n=normal; vO=p; float tail=floor(wt.w/8.)/31.,leg=floor(wt.z/64.),w=fract(wt.z/64.)*64./63.; vK=vec2(mod(wt.w,8.),iC.x);
  if(w>.001){ bool back=leg>1.5; vec4 J=back?uHind:uFore; float f=iB.x+(leg<.5?0.:leg<1.5?PI:leg<2.5?PI*.75:PI*1.75),l=J.y-J.w; // four beats to a stride
    float knee=smoothstep(J.w+l*.12,J.w-l*.25,p.y)*w; turn(p,n,J.zw,(back?-.70:-1.25)*max(0.,cos(f))*iB.y*knee); turn(p,n,J.xy,(.42*sin(f)+.03)*iB.y*w); }
  p.y+=.010*iB.y*sin(iB.x*2.)*(1.-w);
  if(tail>0.){ p.xz-=vec2(uTl.x,0.); rot(p.xz,iC.w*tail); rot(n.xz,iC.w*tail); p.xz+=vec2(uTl.x,0.); }
  if(wt.x>0.){ turn(p,n,uHd,.35*iB.z*wt.y); turn(p,n,uNk,-1.32*iB.z*wt.x); p.x-=uNk.x; rot(p.xz,iB.w*wt.x); p.x+=uNk.x; rot(n.xz,iB.w*wt.x); }
  p*=iC.y; vec2 h=vec2(cos(iA.w),sin(iA.w)); vP=iA.xyz+vec3(h.x*p.x-h.y*p.z,p.y+iC.z*p.x,h.y*p.x+h.x*p.z); vN=vec3(h.x*n.x-h.y*n.z,n.y,h.y*n.x+h.x*n.z); gl_Position=projectionMatrix*toEye(vP); }`;
const FS = COMMON + SHADOW + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; flat in vec2 vK; uniform float uBreed; uniform vec2 uHd;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c; if(dot(n,v)<0.) n=-n; float r=.72,s=vK.y,z=abs(vO.z),d=distance(vP,uCam),near=1.-smoothstep(3.,14.,d);
  float hair=vnoise(vec2(vO.x*60.+vO.y*30.,vO.y*170.-vO.x*50.+vO.z*90.)),big=fbm2(vO.xy*6.+sign(vO.z)*vO.z*9.+s*57.),up=vO.y-uHd.y,fw=vO.x-uHd.x;
  if(vK.x<.5||vK.x>1.5&&vK.x<2.5){ 
    if(uBreed<.5){ c=s<.42?vec3(.016,.015,.016):s<.78?vec3(.50,.32,.15):vec3(.085,.036,.018); c*=s>.42&&s<.78?.85+.3*big+.25*smoothstep(.45,.25,vO.y):1.; r=.5; }
    else if(uBreed<1.5){ if(s<.4) c=vec3(.60,.57,.50); else if(s<.75){ float m=smoothstep(.50,.54,big+.55*smoothstep(-.02,.06,up)*step(0.,fw+.06)*step(.018,z)-.12*step(fw,-.1)); c=mix(vec3(.62,.59,.53),s<.6?vec3(.24,.105,.04):vec3(.03,.025,.022),m); } else c=mix(vec3(.17,.095,.05),vec3(.035,.028,.024),smoothstep(.45,.62,big+.25*smoothstep(.3,.42,vO.y)*step(vO.x,.2))); r=.85; }
    else { float ear=smoothstep(.052,.060,z)*step(-.08,fw)*step(vO.y,uHd.y+.13)*step(uHd.x-.05,vO.x); if(s<.55){ vec3 k=s<.3?vec3(.10,.040,.018):vec3(.018,.016,.016); float m=smoothstep(.47,.52,big+.03); m=max(m,ear); m=mix(m,step(.018,z),smoothstep(.02,.05,up)*step(-.03,fw)); float fl=step(.60,vnoise(vO.xy*70.+vO.z*50.))*.6; c=mix(mix(vec3(.60,.57,.52),k,fl*step(vO.y,uHd.y-.02)),k,m); } else c=s<.8?vec3(.38,.185,.065)*(.8+.4*big):vec3(.02,.018,.018); r=.66; }
    c*=mix(1.,uBreed<.5?.84+.32*hair:.66+.68*hair,near); vec3 t=normalize(cross(n,vec3(0,1,0))+1e-4); n=normalize(n+(t*(hair-.5)+vec3(0,1,0)*(vnoise(vO.xy*95.+vO.z*70.)-.5))*(uBreed<.5?.16:uBreed<1.5?.75:.35)*near); c+=c*.25*pow(1.-clamp(dot(n,v),0.,1.),3.); if(vK.x>1.5) c*=.6; }
  else if(vK.x<1.5){ c=vec3(.012,.007,.004); r=.08; } else if(vK.x<3.5){ c=vec3(.014,.012,.012); r=.28; } else { float q=fract(s*7.); c=q<.3?vec3(.45,.02,.02):q<.55?vec3(.02,.06,.30):q<.8?vec3(.05,.035,.025):vec3(.02,.26,.20); r=.6; }
  float ao=mix(.55,1.,smoothstep(-.7,.3,n.y))*mix(.7,1.,smoothstep(.0,.3,vO.y)); outColor=vec4(haze(shade(c,n,v,r,0.,castShadow(vP,n),ao),vP),1.); }`;
// the lead: from the hand to the ring on the collar, and it hangs a little
const LEAD = /* glsl */`in vec4 iP,iQ; void main(){ float t=position.x; vec3 a=iP.xyz,b=iQ.xyz,p=mix(a,b,t); p.y-=iP.w*4.*t*(1.-t); vec3 d=normalize(b-a+vec3(0.,-iP.w*4.*(1.-2.*t),0.)),v=normalize(uCam-p),s=normalize(cross(d,v)); float w=max(.0045,distance(uCam,p)*.0007); vC=iQ.w; vP=p+s*w*position.y; vN=v; gl_Position=projectionMatrix*toEye(vP); }`;

const pick = a => a[Math.floor(Math.random() * a.length)], near = (a, b, k) => a + Math.max(-k, Math.min(k, b - a)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dynamic = (g, names, n) => names.map(k => { const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, t); return t; });

export class Dogs {
  static async load(world, folk) {
    const d = new Dogs(), res = await fetch(new URL('data/dogs.bin', import.meta.url)); if (!res.ok) throw new Error('dogs ' + res.status); const b = await gunzip(new Uint8Array(await res.arrayBuffer())), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new Uint32Array(buf, 0, 1)[0], info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
    d.w = world; d.max = world.q.level ? 6 : 3; d.kinds = []; d.sets = []; d.t = 0;
    for (const k of info) {
      const q = new Int16Array(buf, o, k.v * 6), P = new Float32Array(k.v * 3), N = new Float32Array(k.v * 3); for (let i = 0; i < k.v; i++) for (let c = 0; c < 3; c++) { P[i * 3 + c] = q[i * 6 + c] / 30000; N[i * 3 + c] = q[i * 6 + 3 + c] / 32000; } o += k.v * 12; const u = new Uint8Array(buf, o, k.v * 4), wt = new Float32Array(k.v * 4); for (let i = 0; i < k.v * 4; i++) wt[i] = i % 4 < 2 ? u[i] / 255 : u[i]; o += k.v * 4; const I = new Uint16Array(buf.slice(o, o + k.i * 2)); o += Math.ceil(k.i / 2) * 4;
      if (!k.lod) d.kinds.push(k); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('wt', new THREE.BufferAttribute(wt, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); const at = dynamic(g, ['iA', 'iB', 'iC'], d.max); g.instanceCount = 0;
      const uniforms = { uFore: { value: new THREE.Vector4(...k.fore) }, uHind: { value: new THREE.Vector4(...k.hind) }, uNk: { value: new THREE.Vector2(...k.neck) }, uHd: { value: new THREE.Vector2(...k.head) }, uTl: { value: new THREE.Vector2(...k.tail) }, uBreed: { value: d.kinds.findIndex(e => e.name === k.name) } };
      const m = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, uniforms, vertexShader: VS, fragmentShader: FS })); m.frustumCulled = false; m.userData.cast = world.q.level > 0; m.userData.castMax = 1; m.userData.depth = mat({ side: THREE.DoubleSide, uniforms, vertexShader: VS, fragmentShader: 'void main(){ outColor=vec4(1.); }' }); world.scene.add(m); d.sets.push({ m, g, at, name: k.name, lod: k.lod });
    }
    const g = d.g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let i = 0; i <= 10; i++) for (const s of [-1, 1]) P.push(i / 10, s, 0); for (let i = 0; i < 10; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); d.at = dynamic(g, ['iP', 'iQ'], d.max); g.instanceCount = 0;
    const m = d.o = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: COMMON + 'out vec3 vP; out vec3 vN; flat out float vC; ' + LEAD, fragmentShader: COMMON + SHADOW + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; flat in float vC; void main(){ vec3 c=vC<.4?vec3(.03):vC<.7?vec3(.35,.02,.02):vec3(.03,.07,.28); outColor=vec4(haze(shade(c,normalize(vN+vec3(0.,.6,0.)),normalize(uCam-vP),.7,0.,castShadow(vP,vec3(0.,1.,0.)),1.),vP),1.); }` })); m.frustumCulled = false; m.visible = false; world.scene.add(m);
    // which point of each figure is the palm of the left hand
    const l = d.folk = folk.lod[0], D = l.points.image.data; d.hand = folk.who.map((_, w) => { const at = v => ((w * l.f + l.f - 1) * l.v + v) * 4; let x = 0; for (let v = 0; v < l.v; v++) if (D[at(v) + 3] === 0) x = Math.min(x, D[at(v)]); const all = []; for (let v = 0; v < l.v; v++) if (D[at(v) + 3] === 0 && D[at(v)] < x + 800) all.push(v); return all; });
    return d;
  }
  // a dog for somebody
  give() { const k = Math.floor(Math.random() * 3); return { k, coat: Math.random(), size: this.kinds[k].size * (.93 + Math.random() * .14), lead: Math.random(), led: Math.random() < .55, a: 0, v: 0, ph: Math.random() * 6, down: 0, yaw: 0, stop: 5 + Math.random() * 25, halt: 0, ease: 0, o: Math.random() * 9 }; }
  // now and then the walk stops for something that smells good. True while they stand still
  rest(m, dt) { const d = m.dog; if (d.halt > 0) { d.halt -= dt; if (d.halt <= 0) d.stop = 12 + Math.random() * 35; } else if ((d.stop -= dt) < 0) { d.halt = 2.5 + Math.random() * 4; d.off = Math.random() < .5 ? .35 : -.3; } d.ease = near(d.ease, d.halt > 0 ? 1 : 0, dt * 2.6); return d.halt > 0; }
  palm(m, [a, b, t]) { const l = this.folk, D = l.points.image.data, H = this.hand[m.who], o = [0, 0, 0]; for (const v of H) for (const [f, k] of [[a, 1 - t], [b, t]]) { const i = ((m.who * l.f + f) * l.v + v) * 4; for (let c = 0; c < 3; c++) o[c] += D[i + c] * k / H.length / 8000; } const s = m.size; return [m.x + (-m.fz * o[0] - m.fx * o[2]) * s, m.y + o[1] * s, m.z + (m.fx * o[0] - m.fz * o[2]) * s]; }
  update(dt, people, F, night) {
    this.t += dt; const at = this.sets.map(() => 0); let n = 0, lit = 0; const G = this.w.glows, q = this.q ||= {};
    for (const m of people.all) {
      const d = m.dog; if (!d || m.kind !== 0 || n >= this.max) continue; const K = this.kinds[d.k], S = d.size, half = (m.L.half ?? 1.2) - .25, gone = 1.25 + .15 * Math.sin(this.t * .37 + d.o) - d.ease * .35, side = Math.max(-half, Math.min(half, m.side - .42 + .14 * Math.sin(this.t * .53 + d.o * 2) + (d.halt > 0 ? d.off : 0)));
      people.on(m.L, Math.max(0, Math.min(m.L.len, m.s + m.way * gone)), q); const over = Math.max(0, m.way > 0 ? m.s + gone - m.L.len : gone - m.s), tx = q.x - q.fz * side * m.way + q.fx * m.way * over * .6, tz = q.z + q.fx * side * m.way + q.fz * m.way * over * .6;
      if (d.x === undefined || Math.hypot(tx - d.x, tz - d.z) > 5) { d.x = tx; d.z = tz; d.y = q.y; d.a = Math.atan2(m.fz, m.fx); }
      const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz); let v = Math.min(l * 2.8, 2.6); if (l < .12) v = 0; d.v = near(d.v, v, dt * 4); if (l > .02 && d.v > .02) { const e = wrap(Math.atan2(dz, dx) - d.a); d.a += Math.max(-4 * dt, Math.min(4 * dt, e * 5 * dt)); const k = Math.min(l, d.v * dt) / l; d.x += dx * k; d.z += dz * k; }
      d.y += (q.y - d.y) * Math.min(1, dt * 6); d.ph = (d.ph + d.v * dt * 6.2832 / ((.42 + .22 * d.v) * S * (K.fore[1] / .4) ** .7)) % 6.2832; const amp = Math.min(1, d.v / .55); d.down = near(d.down, d.halt > 0 && d.v < .5 ? 1 : 0, dt * 2.2); d.yaw = near(d.yaw, d.halt > 0 ? .35 * Math.sin(this.t * 1.7 + d.o) : .22 * Math.sin(this.t * .6 + d.o), dt * 1.5);
      const far = Math.hypot(d.x - F.x, d.z - F.z), slope = Math.max(-.2, Math.min(.2, (q.y - m.y) / gone)) * Math.cos(wrap(d.a - Math.atan2(m.fz, m.fx))), si = this.sets.findIndex(s => s.name === K.name && s.lod === (far > 24 || !this.w.q.level ? 1 : 0)), set = this.sets[si], i = at[si]++, wag = (.30 + .35 * d.down) * Math.sin(this.t * (7 + 4 * d.down) + d.o), nod = d.down + (d.down > .5 ? .05 * Math.sin(this.t * 5) : 0);
      set.at[0].setXYZW(i, d.x, d.y, d.z, d.a); set.at[1].setXYZW(i, d.ph, amp, nod, d.yaw); set.at[2].setXYZW(i, d.coat, S, slope, wag);
      // the ring on top of the collar goes with the neck
      const P = K.neck, r = [K.ring[0] - .055 - P[0], K.ring[1] + .055 - P[1]], c = Math.cos(-1.32 * nod), s = Math.sin(-1.32 * nod), u = (r[0] * c - r[1] * s) * Math.cos(d.yaw) + P[0], h = r[0] * s + r[1] * c + P[1], X = Math.cos(d.a), Z = Math.sin(d.a), R = [d.x + X * u * S, d.y + (h + slope * u) * S, d.z + Z * u * S], A = this.palm(m, people.frame(m)), len = Math.hypot(R[0] - A[0], R[1] - A[1], R[2] - A[2]), away = Math.max(0, ((R[0] - A[0]) * X + (R[2] - A[2]) * Z) / (Math.hypot(R[0] - A[0], R[2] - A[2]) || 1)), sag = .30 * Math.sqrt(Math.max(.01, 1.75 - len)) * (1 - away) + .012; // pulled tight over the back of a dog in front
      this.at[0].setXYZW(n, ...A, Math.min(sag, Math.max(.012, (A[1] + R[1]) / 2 - d.y - .06))); this.at[1].setXYZW(n, ...R, d.lead); n++; if (night && d.led && far < 110) G.set('dog' + lit++, [...R, .06, d.lead < .5 ? 'green' : 'red', .10, 0]);
    }
    for (let k = lit; k < (this.lit || 0); k++) G.delete('dog' + k); this.lit = lit; this.sets.forEach((s, i) => { s.g.instanceCount = at[i]; s.m.visible = at[i] > 0; if (at[i]) for (const t of s.at) t.needsUpdate = true; }); this.g.instanceCount = n; this.o.visible = n > 0; if (n) for (const t of this.at) t.needsUpdate = true;
  }
}
