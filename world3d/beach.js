// Life on the beaches of Mallorca: people on the loungers and on towels, couples talking, a few who walk along the edge of
// the water, and swimmers. Who is where hangs on the place, so the same beach is the same all through a ride. In the
// almond season there are only walkers, in April it is half full. And gulls that glide over the shore.
import * as THREE from './lib/three.module.min.js';
import { mat, mode, COMMON, LIGHT } from './glsl.js';
import { People, VS, FS, DV } from './life.js';

const LIE = 32, TOWEL = 64; // added to who somebody is: lying on a lounger, or flat on a towel
// from standing to lying on the back: the hips stay where the lounger bends, the knees come up a little with some
const DOWN = /* glsl */`if((w&96)!=0){ bool flat_=(w&64)!=0; float hip=uNeck[who].w*.53,u=p.y-hip,a=flat_?.10:.62,k=smoothstep(-.06,.10,u),th=-p.z+uNeck[who].z-.02; float up=fract(iTurn.w*5.7)>.45?.24+.12*fract(iTurn.w*9.1):0.; float kn=up*max(0.,1.-abs(u+hip*.50)/(hip*.48)); float c=cos(a*k),s=sin(a*k);
    vec3 m=vec3(-n.x,-n.z,-n.y); n=vec3(m.x,m.y*c-m.z*s,m.z*c+m.y*s); p=vec3(-p.x,(flat_?.12:.46+.035*k)-(up>0.?.07:.02)*smoothstep(-.10,-.55,u)+th*c+max(u,0.)*s+kn*(u<0.?1.:0.),-.33-(u>0.?u*c:u*(1.-up*.35))+th*s); }
  // a figure looks along -z`;
const lay = s => { const a = '// a figure looks along -z'; if (!s.includes(a)) throw new Error('life.js has changed'); return s.replace(a, DOWN); };
// bare feet, and shorts for those who have long trousers on in town
const BARE = (() => { const a = '  // folds in the cloth'; if (!FS.includes(a)) throw new Error('life.js has changed'); return FS.replace(a, '  if(vK==4||vK==3&&!dress&&vR.y<vE.y*.285){ c=skin*.95; r=.7; }\n  // folds in the cloth'); })();
const h2 = (x, z, k) => { let h = Math.imul(Math.round(x * 10), 374761393) + Math.imul(Math.round(z * 10), 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const CLOTH = [[.50, .05, .05], [.03, .16, .36], [.62, .60, .55], [.60, .38, .04], [.03, .28, .26], [.42, .10, .22]];

export class Bathers extends People {
  static MANY = [24, 32, 48, 64]; // the most drawn at once, for each picture setting
  static async load(world, files) {
    const p = await super.load(world, files), l = world.q.level; p.reach = [115, 140, 170, 200][l]; p.full = (mode.almond ? 0 : mode.april ? .5 : 1) * [.45, .65, .85, 1][l]; const seen = new Set(); p.spots = [];
    for (const b of world.beach || []) { const k = Math.round(b[0]) + '_' + Math.round(b[1]); if (!seen.has(k)) { seen.add(k); p.spots.push({ x: b[0], z: b[1], turn: b[2] }); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.42, 0, -1.05, .42, 0, -1.05, .42, 0, .95, -.42, 0, .95], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); p.cloth = ['iA', 'iB'].map(n => { const t = new THREE.InstancedBufferAttribute(new Float32Array(p.max * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t; }); g.instanceCount = 0;
    p.towels = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'in vec4 iA; in vec4 iB; out vec3 vP; out vec2 vO; flat out vec3 vC; void main(){ vec3 p=position; vO=p.xz; vC=iB.rgb; vec2 h=vec2(cos(iA.w),sin(iA.w)); vP=iA.xyz+vec3(h.x*p.x-h.y*p.z,.05,h.y*p.x+h.x*p.z); gl_Position=projectionMatrix*toEye(vP); }', fragmentShader: COMMON + LIGHT + 'in vec3 vP; in vec2 vO; flat in vec3 vC; void main(){ float s=step(.5,fract(vO.y*3.2)); vec3 c=mix(vC,vec3(.60,.58,.53),s*step(.25,fract(vC.r*37.)))*(.9+.2*vnoise(vO*40.)); outColor=vec4(haze(shade(c,vec3(0,1,0),normalize(uCam-vP),.95,0.,cloudSun(vP),.9),vP),1.); }' })); p.towels.frustumCulled = false; p.towels.visible = false; world.scene.add(p.towels); return p;
  }
  shaders() { return [lay(VS), BARE, lay(DV)]; }
  // who is at this spot of the beach; null as long as the land there is not loaded
  fill(b) {
    const T = this.w.terrain, H = (x, z) => T.height(x, z), y = H(b.x, b.z); if (y === -20) return null; const R = k => h2(b.x, b.z, k), out = [], one = o => { const m = this.dress({ kind: 1, fx: 1, fz: 0, ...o }); m.bag = false; if (m.flag) m.hat = m.look = false; out.push(m); return m; };
    if (y > .3 && y < 3) {
      if (b.turn !== null) { const c = Math.cos(b.turn), s = Math.sin(b.turn); for (const e of [-1, 1]) if (R(4 + e) < .40 * this.full) one({ flag: LIE, x: b.x + e * .85 * c, y, z: b.z - e * .85 * s, fx: -s, fz: -c }); }
      else if (R(8) < .13 * this.full) { const a = R(9) * .7 - 2.4; one({ flag: TOWEL, x: b.x, y, z: b.z, fx: Math.sin(a), fz: Math.cos(a), cloth: CLOTH[Math.floor(R(10) * CLOTH.length)] }); }
      if (R(11) < .035 * this.full + .006) { const a = R(12) * 6.28, x = b.x + 2.1, z = b.z + 1.7, h = H(x, z), c = Math.cos(a), s = Math.sin(a); for (const e of [-1, 1]) one({ x: x + c * .45 * e, y: h, z: z + s * .45 * e, fx: -c * e, fz: -s * e, chat: 1 }); }
    }
    // from here down to the sea: somebody in the water, or somebody walking along the edge of it
    const swim = R(13) < .14 * this.full, walk = !swim && R(13) > .955 - .02 * (1 - this.full); if (swim || walk) { let x = b.x, z = b.z, h = y; const to = swim ? -1.5 - 1.2 * R(14) : -.03 - .09 * R(14); for (let k = 0; k < 90 && h > to; k++) { const gx = H(x + 2, z) - H(x - 2, z), gz = H(x, z + 2) - H(x, z - 2), l = Math.hypot(gx, gz); if (l < 1e-3) break; x -= gx / l * .8; z -= gz / l * .8; h = H(x, z); }
      if (h <= to && h > -4) { const a = R(15) * 6.28, m = one({ x, y: h, z, fx: Math.cos(a), fz: Math.sin(a) }); if (swim) { m.swim = 1; m.hat = false; m.x0 = x; m.z0 = z; } else { m.kind = 0; m.to = to; m.way = R(16) < .5 ? -1 : 1; m.from = [x, z]; m.pace *= .8; } } }
    return out;
  }
  edge(m, dt) { // along the edge of the water, always as deep as before; back again after 60 metres
    const T = this.w.terrain, H = (x, z) => T.height(x, z), gx = H(m.x + 1.5, m.z) - H(m.x - 1.5, m.z), gz = H(m.x, m.z + 1.5) - H(m.x, m.z - 1.5), l = Math.hypot(gx, gz) || 1, off = Math.max(-.6, Math.min(.6, (m.to - H(m.x, m.z)) * 9)); let vx = -gz / l * m.way + gx / l * off, vz = gx / l * m.way + gz / l * off; const v = Math.hypot(vx, vz) || 1, k = Math.min(1, dt * 1.8); vx /= v; vz /= v;
    m.fx += (vx - m.fx) * k; m.fz += (vz - m.fz) * k; const f = Math.hypot(m.fx, m.fz) || 1; m.fx /= f; m.fz /= f; m.x += m.fx * m.pace * dt; m.z += m.fz * m.pace * dt; m.y = Math.max(-.2, H(m.x, m.z)); m.ph = (m.ph + m.pace * dt / (this.who[m.who].stride * m.size)) % 1;
    const gone = Math.hypot(m.x - m.from[0], m.z - m.from[1]); if (gone > 60 && !m.turned) { m.way *= -1; m.turned = true; } else if (gone < 50) m.turned = false;
  }
  update(dt, me) {
    const p = this.w.focus; this.t = (this.t || 0) + dt; if ((this.scan = (this.scan ?? 0) - dt) <= 0) { this.scan = 1; this.close = this.spots.filter(b => Math.hypot(b.x - p.x, b.z - p.z) < this.reach + 40); let n = 0; for (const b of this.close) { if (b.all === undefined || b.all === null) { b.all = this.fill(b); if (++n > 400) break; } } }
    const show = []; for (const b of this.close) for (const m of b.all || []) {
      if (m.kind === 0) this.edge(m, dt); else if (m.swim) { const t = this.t * .09 + m.d * 40, w = this.who[m.who]; m.x = m.x0 + 3 * Math.sin(t); m.z = m.z0 + 3 * Math.sin(t * .7 + 1); m.fx = Math.cos(t); m.fz = Math.cos(t * .7 + 1); const l = Math.hypot(m.fx, m.fz) || 1; m.fx /= l; m.fz /= l; m.y = -(w.eye[1] - .24) * m.size + .05 * Math.sin(this.t * 1.5 + m.d * 30); }
      const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d < this.reach && !(d > 30 && dx * me.fx + dz * me.fz < -25)) show.push([d, m, dx, dz]); }
    this.draw(show, dt); let n = 0; for (const [, m] of show.slice(0, this.max)) if (m.cloth) { this.cloth[0].setXYZW(n, m.x, m.y, m.z, Math.atan2(m.fx, -m.fz)); this.cloth[1].setXYZW(n++, ...m.cloth, 0); } this.towels.visible = n > 0; this.towels.userData.vis = undefined; this.towels.geometry.instanceCount = n; if (n) for (const a of this.cloth) a.needsUpdate = true;
  }
}

// ---- gulls: a body, and wings in two parts that beat now and then, and glide the rest of the time
function gull() {
  const P = [], C = [], W = [0, .58, .58], G = [.24, .26, .28], K = [.02, .02, .022], Y = [.55, .32, .03], tri = (a, b, c, col) => { for (const p of [a, b, c]) { P.push(...p); C.push(...col); } }, white = [.62, .62, .60], ring = (z, r, y) => Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047) * r, y + Math.sin(i * 1.047) * r * .9, z]);
  const R = [[-.30, .012, .012], [-.24, .045, .014], [-.16, .045, .006], [-.04, .072, 0], [.10, .060, 0], [.20, .030, .005]].map(a => ring(...a)); for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri(R[k][i], R[k + 1][i], R[k + 1][j], white); tri(R[k][i], R[k + 1][j], R[k][j], white); }
  tri([-.012, .012, -.29], [.012, .012, -.29], [0, 0, -.355], Y); tri([-.02, .008, .18], [.02, .008, .18], [-.075, .008, .33], white); tri([.02, .008, .18], [.075, .008, .33], [-.075, .008, .33], white);
  for (const s of [-1, 1]) { const q = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); }, w = (x, z) => [s * x, .03, z]; q(w(.04, -.11), w(.30, -.17), w(.30, .03), w(.04, .08), G); q(w(.30, -.17), w(.54, -.09), w(.52, .03), w(.30, .03), G); tri(w(.54, -.09), w(.70, .06), w(.52, .03), K); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(C, 3)); return g;
}
export class Gulls {
  constructor(world) {
    this.w = world; this.max = world.q.level ? 16 : 9; this.t = Math.random() * 99; this.all = []; const g = this.g = gull(); this.at = ['iA', 'iB'].map(n => { const t = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t; }); g.instanceCount = 0;
    this.o = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: `in vec3 tone; in vec4 iA; in vec4 iB; out vec3 vP; out vec3 vC; void main(){ vec3 p=position; vC=tone; float x=abs(p.x),s=sign(p.x);
  if(p.y==.03&&x>.035){ float a=iB.y,b=iB.z,i=min(x,.30)-.04,o=max(0.,x-.30); p.x=s*(.04+i*cos(a)+o*cos(a+b)); p.y=.03+i*sin(a)+o*sin(a+b); } // shoulder and wrist
  float c=cos(iB.x),q=sin(iB.x); p.xy=vec2(p.x*c-p.y*q,p.y*c+p.x*q); vec2 h=vec2(cos(iA.w),sin(iA.w)); vP=iA.xyz+1.05*vec3(h.x*p.x-h.y*p.z,p.y,h.y*p.x+h.x*p.z); gl_Position=projectionMatrix*toEye(vP); }`, fragmentShader: COMMON + LIGHT + `in vec3 vP; in vec3 vC; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec3 c=n.y<-.2?max(vC,vec3(.50)):vC; outColor=vec4(haze(shade(c,n,v,.8,0.,1.,1.)+c*uSunCol*max(dot(-n,uSun),0.)*.25/PI,vP),1.); }` }));
    this.o.frustumCulled = false; this.o.visible = false; world.scene.add(this.o);
  }
  update(dt) { // each glides round its own circle, somewhere over the shore near the rider
    const p = this.w.focus, T = this.w.terrain, r = Math.random; this.t += dt; if ((this.scan = (this.scan ?? 0) - dt) <= 0) { const first = this.scan === undefined || !this.begun; this.scan = .7; this.all = this.all.filter(b => Math.hypot(b.x - p.x, b.z - p.z) < 330);
      for (let k = 0; k < (first ? 90 : 12) && this.all.length < this.max; k++) { const a = r() * 6.283, d = first ? 30 + r() * 220 : 190 + r() * 100, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, h = T.height(x, z); if (h === -20 || h > 2.5 || h < -16) continue; this.all.push({ x, z, y: 7 + r() * 22, r: 12 + r() * 28, v: (7 + r() * 3) * (r() < .5 ? -1 : 1), f: r() * 6.28, s: r() * 50 }); } this.begun = true; }
    let n = 0; for (const b of this.all) { b.f += b.v / b.r * dt; const t = this.t + b.s, beat = Math.max(0, Math.min(1, (Math.sin(t * .55) - .15) * 4)), w = Math.sin(t * 17), e = Math.sign(b.v); this.at[0].setXYZW(n, b.x + Math.cos(b.f) * b.r, b.y + 1.6 * Math.sin(t * .31), b.z + Math.sin(b.f) * b.r * .7, Math.atan2(-Math.sin(b.f) * e, -Math.cos(b.f) * .7 * e)); this.at[1].setXYZW(n++, e * .38, .16 + beat * .50 * w, -.22 - beat * .30 * Math.cos(t * 17 - .5), 0); }
    this.o.visible = n > 0; this.o.userData.vis = undefined; this.g.instanceCount = n; if (n) for (const a of this.at) a.needsUpdate = true;
  }
}
