// The people of Broughton: life.js, and what the hour and the weather do to them. Few are about early and late, some have an
// umbrella when it rains, and now and then somebody comes by on a run or with a dog. Their extra poses are in data/village*.bin (made by people.py).
import * as THREE from './lib/three.module.min.js';
import { mat, mode, COMMON, SHADOW, LIGHT } from './glsl.js';
import { People, read } from './life.js';
import { Dogs } from './dogs-britain.js';

const BROLLY = 24, STAND = 32, RUN = 33, RUNS = 12, STRIDE = 2.05; // where the extra poses begin; metres in two steps of a run
const pick = a => a[Math.floor(Math.random() * a.length)];
const VESTS = [[.55, .72, .03], [.62, .20, .02], [.02, .22, .52], [.50, .03, .16], [.03, .34, .30], [.60, .60, .58]];
const CLOTH = [[.018, .018, .022], [.018, .018, .022], [.018, .018, .022], [.015, .025, .075], [.015, .025, .075], [.24, .015, .02], [.03, .10, .07], [.16, .04, .16], [.42, .10, .02]];
// a pinkish brown top is fine in summer, but as a coat it looks like bare skin
export const coat = m => { if (mode.cold && m.top[0] === .50 && m.top[1] === .24) m.top = [.36, .04, .05]; };
// how many are out, by the hour, from midnight on
const ABOUT = [.02, 0, 0, 0, 0, .02, .10, .28, .62, .9, 1, 1, 1, 1, 1, 1, 1, .85, .65, .45, .32, .22, .13, .06];
export const clock = day => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(day.time)), n = t => +p.find(q => q.type === t).value; return n('hour') + n('minute') / 60; };

function brolly() { // y from the hand up; eight ribs, the cloth hangs in between
  const P = [], K = [], I = [], N = 24, rib = i => .5 + .5 * Math.cos(i / N * 6.28319 * 8), R = .50, top = [[.004, .0], [.14, -.018], [.28, -.075], [.40, -.16], [R, -.27]];
  top.forEach(([r, y], j) => { for (let i = 0; i <= N; i++) { const a = i / N * 6.28319, k = rib(i), q = r * (1 - .045 * (1 - k) * j / 4); P.push(Math.sin(a) * q, .86 + y + .028 * (1 - k) * (j / 4) ** 2, Math.cos(a) * q); K.push(1); } }); for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; I.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
  const rod = (r, y0, y1) => { const at = P.length / 3; for (const y of [y0, y1]) for (let i = 0; i <= 5; i++) { const a = i / 5 * 6.28319; P.push(Math.sin(a) * r, y, Math.cos(a) * r); K.push(y1 > .5 ? 0 : 2); } for (let i = 0; i < 5; i++) I.push(at + i, at + i + 1, at + i + 6, at + i + 1, at + i + 7, at + i + 6); }; rod(.007, .02, .91); rod(.014, -.09, .05);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const OVER = /* glsl */`in float part; in vec4 iPos,iTurn,iCol; // the hand and the size; heading, lean to the side, lean back
vec3 held(out vec3 n){ vec3 p=position; n=normal; float a=iTurn.z,b=iTurn.w,c=cos(a),s=sin(a); p.xy=mat2(c,s,-s,c)*p.xy; n.xy=mat2(c,s,-s,c)*n.xy; c=cos(b); s=sin(b); p.yz=mat2(c,s,-s,c)*p.yz; n.yz=mat2(c,s,-s,c)*n.yz; mat2 r=mat2(-iTurn.y,iTurn.x,-iTurn.x,-iTurn.y); p.xz=r*p.xz; n.xz=r*n.xz; return iPos.xyz+p*iPos.w; }`;

export class Villagers extends People {
  static async load(world) {
    const low = world.q.level === 0, files = await Promise.all([read('village.bin'), low ? null : read('village-fine.bin')]), p = await super.load(world, files); p.files = files; p.dogs = await Dogs.load(world, files[0]);
    const g = p.g = brolly(), N = p.many = Math.ceil(p.max * .6); for (const n of ['iPos', 'iTurn', 'iCol']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0;
    const o = p.o = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: OVER + 'out vec3 vP; out vec3 vN; out vec3 vQ; flat out vec4 vC; flat out float vK; void main(){ vP=held(vN); vQ=position; vC=iCol; vK=part; gl_Position=projectionMatrix*toEye(vP); }', fragmentShader: COMMON + SHADOW + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vQ; flat in vec4 vC; flat in float vK;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c=vC.rgb; if(n.y<0.) n=-n; bool under=dot(n,v)<0.; if(under) n=-n; float r=.42; if(vK<.5){ c=vec3(.30); r=.35; } else if(vK>1.5) c=vec3(.03,.025,.02); else { float a=atan(vQ.x,vQ.z)/6.28319*8.; if(vC.a>.5) c=mix(c,vec3(.58),step(.5,fract(a*.5))); float rib=abs(fract(a+.5)-.5)*length(vQ.xz); c*=1.-.35*smoothstep(.010,.004,rib); if(under) c=c*.55+.004; }
  outColor=vec4(haze(shade(c,n,v,r,0.,castShadow(vP,n),under?.55:1.),vP),1.); }` }));
    o.userData.depth = mat({ side: THREE.DoubleSide, vertexShader: OVER + 'void main(){ vec3 n; gl_Position=projectionMatrix*toEye(held(n)); }', fragmentShader: 'void main(){ outColor=vec4(1.); }' }); o.userData.cast = !low; o.userData.castMax = 1; o.frustumCulled = false; o.visible = false; world.scene.add(o); return p;
  }
  get rain() { return this.w.day?.seen.rain || 0; }
  // how many of the people that could be about are: by the hour, and fewer in the wet
  get busy() { const d = this.w.day, t = Math.floor(performance.now() / 6e4); if (t !== this.at || this.wet !== this.rain) { this.at = t; this.wet = this.rain; const h = clock(d), i = Math.floor(h); this.hour = h; this.out = (ABOUT[i] + (ABOUT[(i + 1) % 24] - ABOUT[i]) * (h - i)) * (1 - .45 * Math.min(1, this.rain * 1.4)); } return this.out; }
  dress(m) {
    super.dress(m); coat(m); if (mode.cold) m.hat = m.who === 1; m.shade = m.kind < 3 && !m.phone && Math.random() < .62; m.cloth = pick(CLOTH); m.gay = Math.random() < .22 ? 1 : 0; if (m.kind !== 0) return m;
    const early = this.busy < .5; if (Math.random() < (early ? .30 : .07) && (this.hour > 5.5 && this.hour < 22)) Object.assign(m, { runs: true, who: pick([0, 0, 3, 3]), hat: false, bag: false, d: .5, top: pick(VESTS), low: [.022, .022, .028], hair: Math.floor(Math.random() * 4) + 56, pace: 2.6 + Math.random() * .8, side: .5, shade: false });
    else if (Math.random() < (early ? .42 : .11) * (this.rain > .3 ? .6 : 1) && this.all.filter(o => o.dog).length < this.dogs.max) { m.dog = this.dogs.give(); m.bag = false; m.pace = 1 + Math.random() * .2; }
    return m;
  }
  add(p, first, ride) {
    const n = this.all.length; super.add(p, first, ride); const [a, b] = this.all.slice(n); if (a?.kind === 3 && (this.rain > .05 || mode.cold && Math.random() < .8 || this.busy < .3)) { this.all.length = n; return; }
    if (b) { if (a.runs || b.runs || b.dog) { this.all.length = n + 1; } else { if (a.shade) b.shade = false; if (a.kind === 0) a.pace = b.pace; } } // two of them share one
  }
  frame(m) {
    if (m.dog?.ease > 0) { const [a, b, t] = this.gait(m), e = m.dog.ease; return [t < .5 ? a : b, m.under ? STAND : 16, e * e * (3 - 2 * e)]; }
    return this.gait(m);
  }
  gait(m) {
    if (m.runs) { const f = m.ph * RUNS, a = Math.floor(f) % RUNS; return [RUN + a, RUN + (a + 1) % RUNS, f - Math.floor(f)]; }
    if (!m.under) return super.frame(m); if (m.kind) return [STAND, STAND, 0]; const f = m.ph * 8, a = Math.floor(f) % 8; return [BROLLY + a, BROLLY + (a + 1) % 8, f - Math.floor(f)];
  }
  walk(m, dt) { if (m.dog && dt && this.dogs.rest(m, dt)) return; if (m.runs) m.stride = STRIDE * this.who[m.who].top / 1.836; super.walk(m, dt); }
  update(dt, ride) {
    const wet = this.rain > .12 && this.w.day.seen.snow < .5; for (const m of this.all) m.under = wet && m.shade; super.update(dt, ride); this.dogs.update(dt, this, this.w.focus, mode.night && this.w.day.el < 0);
    const A = this.g.attributes, F = this.w.focus; let i = 0; if (wet) for (const m of this.all) { if (!m.under || i >= this.many || Math.hypot(m.x - F.x, m.z - F.z) > this.reach) continue; const h = this.who[m.who].top / 1.836 * m.size, x = .165 * h, z = -.315 * h, sway = m.kind ? 0 : .025 * Math.sin(m.ph * 12.566); A.iPos.setXYZW(i, m.x - m.fz * x - m.fx * z, m.y + (1.255 * h) + (m.kind ? 0 : .012 * Math.sin(m.ph * 12.566)), m.z + m.fx * x - m.fz * z, .97); A.iTurn.setXYZW(i, m.fx, m.fz, .10 + sway, .17); A.iCol.setXYZW(i, ...m.cloth, m.gay); i++; }
    this.g.instanceCount = i; this.o.visible = i > 0; if (i) for (const n of ['iPos', 'iTurn', 'iCol']) A[n].needsUpdate = true;
  }
}
