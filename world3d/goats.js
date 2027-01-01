// The wild goats of the Tramuntana: small groups grazing on the verge, some of them in the road until a rider comes.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';
import { gunzip } from './decode.js';

const VS = COMMON + /* glsl */`in vec4 wt; in vec4 iA; in vec4 iB; in vec4 iC; out vec3 vP; out vec3 vN; out vec3 vO; flat out vec2 vK;
void rot(inout vec2 p,float a){ float c=cos(a),s=sin(a); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
void turn(inout vec3 p,inout vec3 n,vec2 o,float a){ p.xy-=o; rot(p.xy,a); p.xy+=o; rot(n.xy,a); }
void main(){ vec3 p=position,n=normal; vO=p; vK=vec2(wt.w,iC.x); float leg=floor(wt.z/64.),w=fract(wt.z/64.)*64./63.;
  if(w>.001){ bool back=leg>1.5; float f=iB.x+(leg<.5?0.:leg<1.5?PI:leg<2.5?PI*.62:PI*1.62); // four beats to a stride
    float knee=smoothstep(.33,.25,p.y)*w; turn(p,n,back?vec2(-.43,.29):vec2(.265,.31),(back?-.55:-1.05)*max(0.,cos(f))*iB.y*knee); turn(p,n,back?vec2(-.34,.56):vec2(.275,.52),.40*sin(f)*iB.y*w); }
  p.y+=.012*iB.y*sin(iB.x*2.)*(1.-w);
  if(wt.x>0.){ turn(p,n,vec2(.52,.90),.95*iB.z*wt.y); turn(p,n,vec2(.29,.66),-1.80*iB.z*wt.x); p.x-=.29; rot(p.xz,iB.w*wt.x); p.x+=.29; rot(n.xz,iB.w*wt.x); }
  p*=iC.y; vec2 h=vec2(cos(iA.w),sin(iA.w)); vP=iA.xyz+vec3(h.x*p.x-h.y*p.z,p.y+iC.z*p.x+iC.w*p.z*.6,h.y*p.x+h.x*p.z); vN=vec3(h.x*n.x-h.y*n.z,n.y,h.y*n.x+h.x*n.z); gl_Position=projectionMatrix*toEye(vP); }`;
const FS = COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vO; flat in vec2 vK;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c; float r=.8,s=vK.y,z=abs(vO.z),d=distance(vP,uCam); float hair=vnoise(vec2(vO.x*34.+vO.y*20.,vO.y*110.-vO.x*30.+vO.z*60.)),big=fbm2(vO.xy*7.+s*31.);
  if(vK.x<.5||vK.x>3.5){ vec3 a=s<.5?vec3(.190,.088,.038):s<.68?vec3(.105,.050,.024):s<.86?vec3(.46,.33,.19):vec3(.028,.022,.018),dk=s>.68&&s<.86?vec3(.16,.085,.04):vec3(.014,.011,.010); 
    float m=smoothstep(.050,.022,z+(big-.5)*.03)*smoothstep(.68,.73,vO.y)*step(vO.x,.42); m=max(m,smoothstep(.40,.27,vO.y+(big-.5)*.12)*.9); m=max(m,smoothstep(.028,.012,z)*step(.60,vO.x)*step(.86,vO.y)); m=max(m,vK.x>3.5?.9:0.); m=max(m,smoothstep(.10,.0,distance(vO.xy,vec2(.27,.56))-.05)*.45*step(s,.5)); m=max(m,smoothstep(-.50,-.53,vO.x)*smoothstep(.69,.72,vO.y)*.9);
    c=mix(a*(.75+.55*big),dk,clamp(m,0.,1.)); float pale=smoothstep(.50,.42,vO.y)*smoothstep(.12,.05,z)*step(-.3,vO.x)*step(vO.x,.2)+smoothstep(.735,.755,vO.x); c=mix(c,a*1.5+.05,clamp(pale,0.,1.)*.6); c*=mix(1.,.62+.76*hair,1.-smoothstep(6.,26.,d)); if(z>.09&&vO.y>.93) c*=.7;
    vec3 t=normalize(cross(n,vec3(0,1,0))+1e-4); n=normalize(n+(t*(hair-.5)+vec3(0,1,0)*(vnoise(vO.xy*61.)-.5))*.5*(1.-smoothstep(6.,20.,d))); c+=a*.18*pow(1.-clamp(dot(n,v),0.,1.),3.); }
  else if(vK.x<1.5){ c=vec3(.12,.092,.066)*(.7+.6*vnoise(vec2(vO.x*20.,vO.y*150.))); r=.6; } else if(vK.x<2.5){ c=vec3(.03,.026,.022); r=.5; } else { c=mix(vec3(.30,.17,.03),vec3(.004),smoothstep(.0045,.003,abs(vO.y-.951))); r=.08; }
  float ao=mix(.55,1.,smoothstep(-.7,.3,n.y))*mix(.75,1.,smoothstep(.0,.5,vO.y)); vec3 L=groundL(vP.xz,1.); L.x=max(L.x,.75*step(.02,L.x)); outColor=vec4(haze(shade(c,n,v,r,0.,L.x*castShadow(vP,n),ao*mix(1.,L.y,.7))*daylight(vP),vP),1.); }`;

let file = null;
const read = base => file ||= fetch(base + 'data/goat.bin').then(async r => { if (!r.ok) throw new Error('goat ' + r.status); return gunzip(new Uint8Array(await r.arrayBuffer())); }).catch(e => { file = null; throw e; });
const R0 = (a, b) => a + Math.random() * (b - a), near = (a, b, k) => a + Math.max(-k, Math.min(k, b - a)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Goats {
  static async load(world, base = new URL('.', import.meta.url).href) { const g = new Goats(); g.w = world; g.max = world.q.level ? 7 : 4; g.all = []; g.build(await read(base)); g.plan(); return g; }
  build(b) {
    const [n, m] = new Uint32Array(b.buffer, b.byteOffset, 2), q = new Int16Array(b.buffer, b.byteOffset + 8, n * 6), k = 8 + n * 12, P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { P[i * 3 + c] = q[i * 6 + c] / 20000; N[i * 3 + c] = q[i * 6 + 3 + c] / 32000; }
    const wt = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) wt[i] = i % 4 < 2 ? b[k + i] / 255 : b[k + i];
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('wt', new THREE.BufferAttribute(wt, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.buffer.slice(b.byteOffset + k + n * 4, b.byteOffset + k + n * 4 + m * 2)), 1));
    this.at = ['iA', 'iB', 'iC'].map(a => { const t = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, t); return t; }); g.instanceCount = 1; // one goat of size nothing keeps the shader ready
    const o = this.mesh = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS })); o.frustumCulled = false; o.userData.cast = true; o.userData.castMax = 1; o.userData.depth = mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: 'void main(){ outColor=vec4(1.); }' }); this.w.scene.add(o);
  }
  // where the herds are today: in the hills, away from towns, tunnels and car parks
  plan(from = 0) { const { route } = this.w, L = route.length, q = {}; this.herds = []; for (let s = from + R0(400, 1500); s < L - 200; s += R0(700, 2100)) { if (route.at(s, q).y < 70 || route.flat(s) || route.towns.some(t => Math.abs(t.s - s) < 700) || route.tunnelAt(s, 60) || route.gaps.some(g => Math.abs(g - s) < 60) || route.climbs.some(c => Math.min(Math.abs(c.a - s), Math.abs(c.b - s)) < 40) || route.places.some(p => Math.abs(p.s - s) < 140)) continue; this.herds.push({ s, road: Math.random() < .5 }); } }
  // the side of the road with room to stand: no wall, no drop and no cliff
  side(s) { const q = this.w.route.at(s, {}), h = (x, u) => this.w.land.height(q.x - q.fz * x + q.fx * u, q.z + q.fx * x + q.fz * u) - q.y, c = {}; let best = 0, k = 1.5; for (const d of [1, -1]) { const a = [h(5.2 * d, 0), h(6.2 * d, -4), h(6.2 * d, 4), h(9 * d, 0), h(14 * d, 0) * .6], m = Math.max(...a.map(Math.abs)); if (a[3] < -.9 || a[4] < -.8) continue; this.w.land.sample(q.x - q.fz * 7 * d, q.z + q.fx * 7 * d, c); if (m < k && !(c.d < 4)) { k = m; best = d; } } return best; }
  // the rider has taken another road: herds before the junction stay, in metres along the new ride. to(s): the same place on it, or null
  follow(to, turned, from) { this.plan(from); if (!this.herd) return; const s = to(this.herd.s); if (s === null) { this.herd = null; this.all = []; return; } const f = turned ? -1 : 1, d = s - this.herd.s * f; this.herd.s = s; this.herd.d *= f; for (const g of this.all) { g.s = g.s * f + d; g.x *= f; if (g.go) { g.go.s = g.go.s * f + d; g.go.x *= f; } } }
  settle(H, dir) {
    let s = H.s, d = 0; for (let k = 0; k < 8 && !(d = this.side(s)); k++) s += 14 * dir; const tight = !d; if (tight) { s = H.s; d = -dir; } // between a cliff and a drop they keep to the edge of the road, on the far side
    const n = Math.round(R0(2, tight ? 3.4 : this.max + .4)), band = tight ? [2.95, 3.3] : [4.5, 6.1]; this.herd = { s, d, band };
    this.all = Array.from({ length: n }, (_, i) => { const road = H.road && i < 1 + (n > 4), kid = i > 1 && Math.random() < .3, x = road ? R0(-2.4, 2.4) : d * R0(...band); return { s: s + (i - n / 2) * (tight ? 3 : 1.9) + R0(-.6, .6), x, road, a: R0(-3.1, 3.1), v: 0, ph: R0(0, 6), seed: Math.random(), size: kid ? R0(.58, .7) : R0(.92, 1.08), pitch: 0, yaw: 0, t: R0(0, 5), eat: Math.random() < .7, go: null, brave: Math.random() }; });
  }
  update(dt, me) { // me: { s, dir, v, x } of the rider
    const { route, land } = this.w; if (this.herd && ((me.s - this.herd.s) * me.dir > 70 || (me.s - this.herd.s) * me.dir < -420)) { this.herd = null; this.all = []; }
    if (!this.herd) { const H = this.herds.find(h => !h.done && (h.s - me.s) * me.dir > 60 && (h.s - me.s) * me.dir < 260); if (H) { H.done = true; this.settle(H, me.dir); } }
    const [A, B, C] = this.at.map(t => t.array), q = {}; let n = 0; if (!this.all.length) C[1] = 0;
    for (const g of this.all) {
      const gap = (g.s - me.s) * me.dir, tta = gap / Math.max(me.v, 2), D = this.herd.d; route.at(g.s, q); g.t -= dt;
      // time to get out of the road; one on the far side stays there if it would have to cross in front of the bike
      if (g.road && gap > -2 && (tta < 5.5 || gap < 20)) { const lane = g.x * me.dir > -.5; if (lane || D === -me.dir || tta > 4.2) { g.road = false; g.go = { s: g.s + R0(-1, 1), x: D * R0(...this.herd.band), v: R0(2.2, 2.9) }; } }
      if (g.go) { const ds = g.go.s - g.s, dx = g.go.x - g.x, l = Math.hypot(ds, dx); if (l < .12) { g.go = null; g.t = R0(1, 4); g.eat = false; } else { const want = Math.atan2(q.fz * ds + q.fx * dx, q.fx * ds - q.fz * dx), e = wrap(want - g.a); g.a += Math.max(-4.5 * dt, Math.min(4.5 * dt, e)); g.v = near(g.v, g.go.v * Math.max(.25, Math.cos(e)), 3.5 * dt); const k = Math.min(l, g.v * dt) / l; g.s += ds * k; g.x += dx * k; } }
      else { g.v = near(g.v, 0, 3 * dt); if (g.t < 0) { const r = Math.random(); g.t = R0(3, 9); if (g.road) { g.eat = false; if (r < .3) g.go = { s: g.s + R0(-1.5, 1.5), x: Math.max(-2.6, Math.min(2.6, g.x + R0(-2, 2))), v: .55 }; } else if (r < .4) { g.eat = false; g.go = { s: g.s + R0(-1.6, 1.6), x: this.herd.d * R0(...this.herd.band), v: .5 }; } else g.eat = r < .85; } }
      const wary = Math.abs(gap) < 26 && g.brave > .35, down = g.eat && !g.go && !wary && !g.road ? 1 : 0; g.pitch += (down - g.pitch) * Math.min(1, dt * 2.6); let yaw = 0; if (wary) { const p = route.at(me.s, this.o ||= {}), x = p.x - p.fz * me.x, z = p.z + p.fx * me.x; route.at(g.s, q); yaw = Math.max(-1.15, Math.min(1.15, wrap(Math.atan2(z - q.z - q.fx * g.x, x - q.x + q.fz * g.x) - g.a))); } g.yaw += (yaw - g.yaw) * Math.min(1, dt * 3.5);
      g.ph += g.v * dt * 6.283 / ((.50 + .22 * g.v) * g.size); const X = q.x - q.fz * g.x, Z = q.z + q.fx * g.x, y = (x, z, w) => { const r = q.y + .085 - Math.abs(w) * .012, k = Math.max(0, Math.min(1, (Math.abs(w) - 3.9) / .9)); return r + (land.height(x, z) - r) * k; }, cx = Math.cos(g.a), cz = Math.sin(g.a), f = .35 * g.size, w = cx * -q.fz + cz * q.fx, up = q.grade * (cx * q.fx + cz * q.fz), hf = y(X + cx * f, Z + cz * f, g.x + w * f), hb = y(X - cx * f, Z - cz * f, g.x - w * f), wr = -cz * -q.fz + cx * q.fx, rf = y(X - cz * .15, Z + cx * .15, g.x + wr * .15), rb = y(X + cz * .15, Z - cx * .15, g.x - wr * .15);
      const nib = g.pitch > .8 ? .03 * Math.sin(performance.now() * .006 + g.ph) : 0, i = n++ * 4; A[i] = X; A[i + 1] = (hf + hb) / 2 - .01; A[i + 2] = Z; A[i + 3] = g.a; B[i] = g.ph; B[i + 1] = Math.min(1.25, g.v / .75); B[i + 2] = g.pitch * .97 + nib; B[i + 3] = g.yaw; C[i] = g.seed; C[i + 1] = g.size; C[i + 2] = Math.max(-.5, Math.min(.5, (hf - hb) / (2 * f) + up * .0)); C[i + 3] = Math.max(-.5, Math.min(.5, (rf - rb) / .3));
    }
    this.mesh.geometry.instanceCount = Math.max(1, n); for (const t of this.at) t.needsUpdate = true;
  }
}
