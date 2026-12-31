// Trick or treat: on the evenings round Halloween children go from door to door in the villages, in fancy dress and with a
// pumpkin lantern, a grown-up with them. They are the people of life.js made smaller, with the larger head of a child;
// robes, hats and the rest are drawn over them in one go.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, LIGHT } from './glsl.js';
import { People, VS, FS, DV } from './life.js';
import { clock, coat } from './people-britain.js';

const GHOST = 1, WITCH = 2, PUMPKIN = 3, BONES = 4, DEVIL = 5, WIZARD = 6, HEAD = 1.34;
const ROBE = 1, HAT = 2, BALL = 4, HORNS = 8, HOOD = 16, LAMP = 32; // what a costume is made of
const DRESS = { [GHOST]: { top: [.62, .62, .60], low: [.62, .62, .60], gear: ROBE | HOOD, col: [.62, .62, .60] }, [WITCH]: { top: [.03, .02, .04], low: [.16, .03, .24], gear: ROBE | HAT, col: [.035, .018, .05] }, [PUMPKIN]: { top: [.05, .16, .03], low: [.05, .16, .03], gear: BALL, col: [.60, .17, .01] }, [BONES]: { top: [.02, .02, .022], low: [.02, .02, .022], gear: 0, col: [0, 0, 0] }, [DEVIL]: { top: [.42, .012, .012], low: [.42, .012, .012], gear: HORNS, col: [.50, .012, .012] }, [WIZARD]: { top: [.03, .06, .28], low: [.03, .04, .12], gear: ROBE | HAT, col: [.03, .06, .30] } };
const pick = a => a[Math.floor(Math.random() * a.length)];

const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('life.js has changed: ' + a.slice(0, 40)); return s.replace(a, b); };
// a child's head is larger for its body; grown-ups (size over .85) keep theirs
const grow = s => swap(s, '// a figure looks along -z', `{ float hd=smoothstep(uNeck[who].y-.02,uNeck[who].y+.05,rest.y)*step(abs(rest.x),.19)*step(iPos.w,.85); vec3 nk=vec3(0.,uNeck[who].y,uNeck[who].z); p+=(p-nk)*${(HEAD - 1).toFixed(2)}*hd; }\n  // a figure looks along -z`);
const paint = () => { let s = swap(FS, 'int kind=int(vL.w)/8;', 'int kind=int(vL.w)/8; bool dressed=kind>0&&kind<7;');
  s = swap(s, '  vec3 coat=', '  if(dressed) cold=vK==0&&(vR.y<vE.y-.13&&abs(vR.x)<uWrist[who]||vR.y<vE.y*.45);\n  vec3 coat=dressed?vT.rgb:');
  return swap(s, '  // folds in the cloth', `  if(dressed&&vK==2) c=vT.rgb; if(dressed&&(vK==3||cold&&vR.y<vE.y*.5)) c=vL.rgb;
  if(kind==${BONES}){ float w=0.,x=abs(vR.x),e=vE.y; if(vK==0&&!cold){ float up=vR.y-e; c=vec3(.66,.65,.60); if(vR.z<-.03){ c*=1.-.97*smoothstep(1.15,.85,length(vec2((x-vE.x)/.024,up/.021))); c*=1.-.9*smoothstep(1.2,.8,length(vec2(x/.009,(up+.036)/.012))); c*=1.-.8*step(abs(up+.068),.013)*step(x,.04)*step(.35,fract(vR.x/.0125)); } } else if(vK==5) c=vec3(.02); else { if(vR.y>e*.62&&x<.13){ float q=(e-.16-vR.y)/.058; w=max(step(x,.013),step(.55,fract(q))*step(0.,q)*step(q,5.5)*step(x,.115-.006*q)); } else if(vR.y>e*.52&&x<.13) w=smoothstep(1.1,.9,length(vec2(x/.10,(vR.y-e*.57)/.045)))*step(.03,x); else if(vR.y<e*.52) w=step(abs(x-.085),.019)*step(.05,abs(vR.y-e*.29)); else w=step(.03,fract(vR.y*3.1))*step(abs(vR.z+.02),.020); c=mix(c,vec3(.66,.65,.60),w); } }
  // folds in the cloth`); };

// one shape with every robe and hat in it; each corner knows which it belongs to
function gear() {
  const P = [], K = [], I = [], lathe = (k, prof, n, wob, o = [0, 0]) => { const at = P.length / 3; prof.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, q = wob ? wob(i, j) : 1; P.push(o[0] + Math.sin(a) * r * q, y, o[1] + Math.cos(a) * r * q * (k === ROBE ? .82 : 1)); K.push(k); } }); for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const q = at + j * (n + 1) + i; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } };
  // robe: y from 0 at the ground to 1 at the neck. The head's things are measured from the eyes
  lathe(ROBE, [[.31, .14], [.27, .34], [.215, .60], [.195, .78], [.20, .90], [.13, .97], [.06, 1.0]], 20, (i, j) => j > 2 ? 1 : 1 + .10 * Math.cos(i / 20 * 6.28319 * 5) * (1 - j * .33));
  lathe(HAT, [[.215, .050], [.205, .062], [.105, .070], [.075, .17], [.045, .27], [.025, .33], [.001, .36]], 16);
  lathe(BALL, [[.10, .46], [.25, .50], [.33, .62], [.33, .74], [.25, .86], [.10, .91]], 20, i => i % 2 ? 1 : .93);
  for (const s of [-1, 1]) lathe(HORNS, [[.024, .04], [.020, .10], [.011, .14], [.001, .17]], 6, null, [s * .06, 0]);
  lathe(HOOD, [[.205, -.18], [.172, -.09], [.158, .02], [.135, .10], [.08, .15], [.001, .165]], 16);
  // a lantern like a pumpkin, by the hand
  lathe(LAMP, [[.03, .30], [.075, .315], [.09, .365], [.075, .415], [.03, .43]], 12, i => i % 2 ? 1 : .92, [.27, -.05]); lathe(LAMP, [[.004, .43], [.004, .52]], 4, null, [.27, -.05]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const PLACE = /* glsl */`in float part; in vec4 iPos,iTurn,iGear,iCol; // iGear: which parts, height of the eyes, how far forward the head is, a number of its own
vec3 worn(out vec3 n,out vec3 q){ q=position; n=normal; vec3 p=position; float eye=iGear.y,neck=eye-.115; if(mod(floor(iGear.x/part),2.)<.5) return vec3(0.); if(part<1.5||part>3.5&&part<4.5){ p.y*=neck; p.z+=iGear.z*.5*step(.8,position.y); } else if(part<31.) p=vec3(p.x*${HEAD.toFixed(2)},neck+(p.y+.115)*${HEAD.toFixed(2)},p.z*${HEAD.toFixed(2)}+iGear.z); else p.y*=eye*.96;
  mat2 r=mat2(-iTurn.y,iTurn.x,-iTurn.x,-iTurn.y); p.xz=r*p.xz; n.xz=r*n.xz; return iPos.xyz+p*iPos.w; }`;

export class Kids extends People {
  static async load(world, [far, fine]) {
    const k = new Kids(), q = world.q, low = q.level === 0; k.w = world; k.all = []; k.max = q.lite ? 8 : [12, 18, 28, 36][q.level]; k.reach = low ? 60 : 130; k.who = far.who;
    k.sets = (low ? [far.lod[0], far.lod[1]] : [fine.lod[0], far.lod[0], far.lod[1]]).map((l, i) => k.set(l, (low ? [4, k.max] : [8, 20, k.max])[i])); k.step = low ? [25, 1e9] : [14, 45, 1e9]; k.tris = far.lod[1].t;
    const g = k.g = gear(); for (const n of ['iPos', 'iTurn', 'iGear', 'iCol']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(k.max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0;
    k.o = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: PLACE + `out vec3 vP; out vec3 vN; out vec3 vQ; flat out vec4 vC; flat out float vK; void main(){ vP=worn(vN,vQ); vC=iCol; vK=part; gl_Position=projectionMatrix*toEye(vP); }`, fragmentShader: COMMON + SHADOW + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vQ; flat in vec4 vC; flat in float vK;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c=vC.rgb,g=vec3(0.); if(dot(n,v)<0.) n=-n; float x=abs(vQ.x); bool front=vQ.z<-.03;
  if(vK>1.5&&vK<2.5){ if(vQ.y>.075&&vQ.y<.10) c=vC.a<.5?vec3(.30,.05,.42):vec3(.55,.42,.05); }
  else if(vK>15.5&&vK<16.5){ if(front){ float e=min(length(vec2((x-.036)/.021,(vQ.y-.005)/.030)),length(vec2(x/.018,(vQ.y+.062)/.024))); c*=smoothstep(.85,1.1,e); } }
  else if(vK>3.5&&vK<4.5){ if(front){ float y=vQ.y; float m=max(step(abs(y-.76)+abs(x-.12)*.8,.045),step(x,.17)*step(abs(y-.625-x*x*1.6),.022)*step(.28,fract(vQ.x/.07))); c=mix(c,vec3(.02),m); } }
  else if(vK>31.){ c=vec3(.56,.15,.01); if(vQ.y>.432) c=vec3(.02); else g=vec3(1.,.30,.02)*(front&&abs(vQ.y-.365)<.03&&fract(vQ.x*22.)>.45?.9:.16); }
  else if(vK<1.5&&vC.a>.5&&vC.b>.2&&vC.r<.1){ vec2 q=vec2(atan(vQ.x,vQ.z)*3.,vQ.y*11.),f=fract(q)-.5; c=mix(c,vec3(.6,.5,.1),smoothstep(.13,.08,length(f*vec2(.7,1.)))*step(.5,hash12(floor(q)))); }
  outColor=vec4(haze(shade(c,n,v,.85,0.,castShadow(vP,n),mix(.6,1.,smoothstep(0.,.8,vQ.y)))+g*uNight*.42,vP),1.); }` }));
    k.o.userData.depth = mat({ side: THREE.DoubleSide, vertexShader: PLACE + 'void main(){ vec3 n,q; gl_Position=projectionMatrix*toEye(worn(n,q)); }', fragmentShader: 'void main(){ outColor=vec4(1.); }' }); k.o.userData.cast = q.level > 0; k.o.userData.castMax = 1; k.o.frustumCulled = false; k.o.visible = false; world.scene.add(k.o); return k;
  }
  shaders() { return [grow(VS), paint(), grow(DV)]; }
  // from when it gets dark until half past nine
  get out() { const d = this.w.day; if (!d || d.el > 6) return false; if (d.hold) return true; const h = clock(d); return h > 15 && h < 21.5; }
  grown(m) { this.dress(m); coat(m); if (m.who === 1) m.who = 0; m.hat = false; return m; }
  child(m) { const o = this.dress(m), k = 1 + Math.floor(Math.random() * 6), d = DRESS[k]; Object.assign(o, { who: pick([0, 2, 3]), hat: false, bag: false, size: .60 + Math.random() * .17, kid: k, top: d.top, low: d.low, col: d.col, gear: d.gear | (Math.random() < .7 ? LAMP : 0), d: .5 + Math.random() * .15, pace: .95, look: Math.random() < .8 }); o.hair = o.hair % 4 + 8 * k; return o; }
  add(p, first, ride) {
    const o = {}, near = q => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d < this.reach && (first || d > this.reach * .5 && (q.x - p.x) * ride.fx + (q.z - p.z) * ride.fz > 0); }, n = 2 + Math.floor(Math.random() * 2.6);
    if (Math.random() < .45) { const D = [...(this.w.fest?.doors.values() || [])].filter(d => near(d) && !this.all.some(m => m.seat === d)); if (D.length) { const d = pick(D); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * .55, b = .15 * (i % 2) + Math.random() * .15, x = d.x - d.fz * u + d.fx * b, z = d.z + d.fx * u + d.fz * b; this.all.push(this.child({ seat: d, kind: 1 + i % 2, x, y: this.w.land.height(x, z) + .02, z, fx: -d.fx, fz: -d.fz })); } const x = d.x + d.fx * 1.7 + d.fz, z = d.z + d.fz * 1.7 - d.fx; this.all.push(this.grown({ seat: d, kind: 1, x, y: this.w.land.height(x, z) + .02, z, fx: -d.fx, fz: -d.fz })); return; } }
    for (let k = 0; k < 8; k++) { let r = Math.random() * this.pull, L = null; for (const l of this.lines) if ((r -= l.pull) < 0) { L = l; break; } if (!L) return; const s = Math.random() * L.len, q = this.on(L, s, o); if (!near(q) || this.all.some(m => Math.hypot(m.x - q.x, m.z - q.z) < 5)) continue; const way = Math.random() < .5 ? 1 : -1, pace = .9 + Math.random() * .2;
      for (let i = 0; i <= n; i++) { const w = { kind: 0, L, s: Math.max(.3, Math.min(L.len - .3, s - way * (i >> 1) * .85)), way, side: i % 2 ? .62 : .05 }, m = i < n ? this.child(w) : this.grown(w); m.pace = pace; this.all.push(m); this.walk(m, 0); } return; }
  }
  near(p) { super.near(p); this.sum *= .5; return this.lines; }
  update(dt, ride) {
    const G = this.w.glows, F = this.w.focus; if (!this.out) { if (this.all.length) this.all = []; this.begun = false; if (this.lamps) for (let i = 0; i < this.lamps; i++) G.delete('kid' + i); this.lamps = 0; this.sets.forEach(S => { S.o.visible = false; S.g.instanceCount = 0; }); this.o.visible = false; return; }
    super.update(dt, ride); const A = this.g.attributes; let i = 0, l = 0; for (const m of this.all) { if (!m.kid || i >= this.max) continue; const d = Math.hypot(m.x - F.x, m.z - F.z); if (d > this.reach) continue; const w = this.who[m.who].eye; A.iPos.setXYZW(i, m.x, m.y, m.z, m.size); A.iTurn.setXYZW(i, m.fx, m.fz, m.yaw, m.d); A.iGear.setXYZW(i, m.gear, w[1], w[2] + .085, m.d); A.iCol.setXYZW(i, ...m.col, m.kid === WIZARD ? 1 : 0); i++;
      if (m.gear & LAMP && d < 110) { const h = m.size, x = .27 * h, z = .05 * h; G.set('kid' + l, [m.x - m.fz * x + m.fx * z, m.y + .36 * w[1] * h, m.z + m.fx * x + m.fz * z, .10, 'orange', .28, l % 2 ? 0 : .45]); l++; } }
    for (let k = l; k < (this.lamps || 0); k++) G.delete('kid' + k); this.lamps = l; this.g.instanceCount = i; this.o.visible = i > 0; for (const n of ['iPos', 'iTurn', 'iGear', 'iCol']) A[n].needsUpdate = true;
  }
}
