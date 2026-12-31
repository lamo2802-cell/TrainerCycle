// What a time trial looks like: the line and the boards at both ends, a few people clapping there, the next starters waiting
// by the roadside, and the others on the road, each alone. Where everybody is comes from tt.js.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, LIGHT } from './glsl.js';
import { DESIGN, outfit, person, ways } from './riders.js';
import { Crowd } from './crit.js';
import { Cheers } from './cheers.js';
import { firstName } from './placards.js';
import { GAP } from './tt.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), G = 9.81;
const FONT = 'Oswald, "Arial Narrow", Arial, sans-serif';
// everything flat with something on it, in one picture: the start board on the left, the finish board on the right, the chequered line below
function sheet(small, name, miles) {
  const c = document.createElement('canvas'), k = small ? .5 : 1; c.width = 1024 * k; c.height = 768 * k; const x = c.getContext('2d'); x.scale(k, k); x.textAlign = 'center'; x.textBaseline = 'middle'; const say = (t, X, Y, w, px, col) => { x.fillStyle = col; do x.font = `700 ${px}px ${FONT}`; while (x.measureText(t).width > w && (px -= 3) > 12); x.fillText(t, X, Y); };
  x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, 512, 640); x.fillStyle = '#0c6f66'; x.fillRect(0, 0, 512, 190); say('START', 256, 100, 440, 150, '#fff'); say(name.replace(/ \d+$/, ''), 256, 290, 450, 88, '#15181d'); say(miles + ' MILES', 256, 410, 450, 104, '#15181d'); say('TIME TRIAL', 256, 535, 420, 66, '#0c6f66');
  x.fillStyle = '#f4f2ec'; x.fillRect(512, 0, 512, 640); x.fillStyle = '#111'; for (const y of [0, 540]) for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) x.fillRect(512 + i * 51.2, y + j * 50, 51.2, 50); say('FINISH', 768, 245, 440, 170, '#15181d'); say(miles + ' MILES', 768, 425, 420, 92, '#b3130f');
  x.fillStyle = '#e9e8e2'; x.fillRect(0, 640, 1024, 128); x.fillStyle = '#16171a'; for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) x.fillRect(i * 42.67, 640 + j * 64, 42.67, 64);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}

export class TTScene {
  static async load(ride, { sex, name }) {
    const c = new TTScene(), T = c.T = ride.tt, w = c.w = ride.w; c.r = ride; c.t = 0; c.field = []; c.heard = { gain: 0, bang: 0, pan: 0 }; c.crowds = []; c.name = firstName(name); c.cheers = new Cheers(); const low = w.q.level === 0, tt = T.bike === 'tt';
    for (const o of T.rivals) { const him = low ? sex : o.sex, m = await w.addRider(him, { ...outfit(T.seed + o.i, { jersey: o.jersey, accent: o.accent, third: o.look[1], design: DESIGN[o.look[0]], bib: o.look[0].length % 2 === 0 }), name: o.club, no: o.no, tt, who: person(T.seed + o.i, him, o.mass / T.mass) }); Object.assign(m, { on: false, o, i: o.i, ph: o.ph, dist: 0, roll: 0, v: 0, spin: 0, stand: 0, s: 0, d: 1, lat: 1.6 }); m.detail(1); m.root.visible = false; c.field.push(m); }
    if (Math.abs(T.a - ride.s) < 700) { c.near = true; c.build(true); } return c;
  }
  // a point beside the lane: metres along the ride, and to the kerb side of the lane's middle (less than nothing: across the road)
  spot(s, x, up = null) { const R = this.w.route, p = R.lane(s, 1, {}), h = R.hand, X = p.x - p.fz * x * h, Z = p.z + p.fx * x * h; return { x: X, z: Z, y: up === null ? this.w.land.height(X, Z) : p.y + up, fx: p.fx, fz: p.fz }; }
  half(s) { const R = this.w.route; return R.hw ? R.hw[Math.min(R.n - 1, Math.round(s / R.step))] : 3; }
  // one end of the course: the ground there is only known once we are near
  build(start) {
    const T = this.T, R = this.w.route, P = [], N = [], U = [], I = [], quad = (a, b, c, d, n, u) => { const o = P.length / 3; for (const p of [a, b, c, d]) P.push(p.x, p.y, p.z); for (let i = 0; i < 4; i++) N.push(...n); U.push(u[0], u[3], u[2], u[3], u[2], u[1], u[0], u[1]); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }, W = [.02, .30, .06, .33]; // W: plain white
    // the lines: a white one to start from, a chequered one to finish on, following the camber
    for (const [s, deep, fin] of [start ? [T.a, .12, 0] : [T.b, .42, 1]]) { const h = this.half(s) - .12, n = 8; for (let i = 0; i < n; i++) { const a = -h + 2 * h * i / n, b = -h + 2 * h * (i + 1) / n, y = v => .099 - Math.abs(v) * .012; quad(this.spot(s - deep, a, y(a)), this.spot(s - deep, b, y(b)), this.spot(s + deep, b, y(b)), this.spot(s + deep, a, y(a)), [0, 1, 0], fin ? [i / n, .8333, (i + 1) / n, 1] : W); } }
    // the boards beside the road, on two legs, square to whoever comes up to them
    for (const [s, u] of [start ? [T.a + 4.5, 0] : [T.b + 1, .5]]) { const h = this.half(s) + .55, a = this.spot(s, h), b = this.spot(s, h + 1.0), y = Math.max(a.y, b.y) + .35, f = [-a.fx, 0, -a.fz], at = (p, Y, d = 0) => ({ x: p.x + f[0] * d, y: Y, z: p.z + f[2] * d }), hand = R.hand > 0, [l, r] = hand ? [a, b] : [b, a]; quad(at(l, y), at(r, y), at(r, y + 1.25), at(l, y + 1.25), f, [u, 0, u + .5, .8333]); for (const p of [l, r]) { const q = [-f[2] * .025, f[0] * .025], e = k => ({ x: p.x + q[0] * k, z: p.z + q[1] * k }); quad(at(e(-1), p.y - .3, -.02), at(e(1), p.y - .3, -.02), at(e(1), y + 1.25, -.02), at(e(-1), y + 1.25, -.02), f, [.503, .30, .505, .31]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere();
    const o = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, uniforms: { uT: { value: sheet(this.w.q.level < 1, R.ride.name, T.miles) } }, vertexShader: 'out vec3 vP; out vec3 vN; out vec2 vU; void main(){ vP=position; vN=normal; vU=uv; gl_Position=projectionMatrix*toEye(vP); }',
      fragmentShader: COMMON + SHADOW + LIGHT + 'in vec3 vP; in vec3 vN; in vec2 vU; uniform sampler2D uT; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),t=texture(uT,vU).rgb,c=t*t*.80; if(n.y>.5) c=c*.72+.02; else if(dot(n,v)<0.){ n=-n; c=vec3(.42,.43,.42); } float s=castShadow(vP,n); outColor=vec4(haze(shade(c,n,v,.75,0.,s,1.),vP),1.); }' })); o.frustumCulled = false; this.w.scene.add(o);
    // the people: a timekeeper and somebody with a clipboard in yellow, and family and friends
    const folk = [], put = (s, x, o) => { const p = this.spot(s, x); if (Math.abs(p.y - R.at(s, {}).y) > .9 || this.w.inside?.(p.x, p.z, -.2)) return; const k = Math.sign(x) * R.hand; folk.push({ x: p.x, y: p.y, z: p.z, fx: p.fz * k, fz: -p.fx * k, s, row: 1, hit: 0, ...o }); }, near = s => this.half(s) + .55;
    if (start) { put(T.a + 2.3, near(T.a), { vest: 1, row: 2 }); put(T.a + 3.2, near(T.a) + .35, { vest: 1, row: 2 }); for (let i = 0; i < 5; i++) put(T.a + 7.5 + i * 1.7, near(T.a) + (i % 2) * .15); for (let i = 0; i < 3; i++) put(T.a + 7 + i * 1.6, -near(T.a)); } else { put(T.b + 3.4, near(T.b) + .1, { vest: 1, row: 2 }); for (let i = 0; i < 7; i++) put(T.b - 22 + i * 1.7 + (i > 3 ? 4 : 0), near(T.b) + (i % 3) * .2); for (let i = 0; i < 5; i++) put(T.b - 15 + i * 1.8, -near(T.b) - (i % 2) * .2); }
    // and the one who holds you by the saddle until the clock starts
    if (start) { const f = R.lane(T.a, 1, {}); folk.push(this.holder = { hold: true, vest: 1, row: 2, hit: 0, act: 'clap', x: 0, y: 0, z: 0, fx: f.fx, fz: f.fz, s: T.a }); this.held = T.held ? 1 : 0; this.hold(0); }
    const at = Object.create(this.w); at.course = { folk, bang: { value: 0 } }; Crowd.load(at, this.name).then(p => { p.s = start ? T.a + 9 : T.b - 8; if (this.gone) return; if (start) this.holder = p.all.find(m => m.hold); this.crowds.push(p); this.hold(0); }).catch(e => console.warn('people', e));
  }
  // beside the road while you come up to the line, behind your saddle while you wait, and back to the side once you have gone
  hold(dt) {
    const m = this.holder, T = this.T; if (!m) return; const want = T.held && T.phase !== 'wait' || T.phase === 'go' && T.t < 1.2 ? 1 : 0; this.held += clamp(want - this.held, -dt / 1.6, dt / 1.1); const u = this.held * this.held * (3 - 2 * this.held), p = this.spot(T.a - .1 - .88 * u, (this.half(T.a) + .35) * (1 - u) + 1.47 * u, .02); m.x = p.x; m.y = Math.max(p.y, this.w.land.height(p.x, p.z)); m.z = p.z; m.rest = want ? 'lean' : 'clap'; m.act = want ? 'lean' : 'clap';
  }
  update(dt) {
    this.t += dt; this.place(dt); this.hold(dt); const r = this.r, T = this.T, packs = this.field.filter(m => m.on && m.v > 1 && Math.abs(m.s - r.s) < 200).map(m => ({ rel: m.s - r.s, v: m.v })), near = Math.min(Math.abs(r.s - T.a - 9), Math.abs(r.s - T.b + 8)); if (!this.near && Math.abs(T.a - r.s) < 700) { this.near = true; this.build(true); } if (!this.far && T.b - r.s < 700) { this.far = true; this.build(false); }
    for (const p of this.crowds) { if (Math.abs(p.s - r.s) < 260) p.update(dt, r, { packs }); else for (const S of p.sets) S.o.visible = false; }
    const h = this.heard, on = T.phase === 'line' ? .15 : .5 / (1 + (near / 16) ** 2); h.gain += (on - h.gain) * Math.min(1, dt * 1.6); this.cheers.update(r.snd, h.gain, .3 * this.w.route.hand, dt);
  }
  place(dt = 0) {
    const T = this.T, r = this.r, R = this.w.route, low = this.w.q.level === 0, cam = this.w.camera.position, a = this.a ||= {}, b = this.b ||= {}, q = this.q ||= {}, tt = T.bike === 'tt';
    for (const m of this.field) {
      const o = m.o; T.where(o, q); const wait = q.d === null && q.wait > 0 && q.wait <= 3 && Math.abs(r.s - T.a) < 150; m.on = q.d !== null || wait; const s = wait ? T.a - 1.5 - 3 * q.wait : q.d !== null ? T.at(q.d) : 0, d = Math.abs(s - r.s); m.s = s; m.root.userData.vis = undefined; if (!(m.root.visible = m.on && d < (low ? 240 : 420) && R.length - s > 34)) continue;
      m.v = wait ? 0 : r.moving || !T.live ? q.v : 0; if (T.phase === 'line') m.v = 0; m.dist += m.v * dt; const rel = q.d === null ? -99 : q.d - T.d, past = !wait && T.live && m.v > r.v && rel > -7 - (m.v - r.v) * 4 && rel < 5; m.lat += ((wait ? 2.55 : past ? .05 : 1.6) - m.lat) * Math.min(1, dt * .9); if (wait) m.lat = 2.55; // the one who comes past goes round
      const p = R.lane(s, 1, a), x = p.fx, z = p.fz, gr = p.grade, f = R.lane(s + 6, 1, b), k = (x * f.fz - z * f.fx) / 6, lean = clamp(-Math.atan(m.v * m.v * k / G), -.6, .6) * .9, hard = wait ? 0 : q.p / (T.ftp * o.k), easy = wait || q.p < 25, cad = easy ? 0 : clamp(o.cad * (1 - clamp(gr * 3, -.06, .22)) * (m.v < 5 ? .5 + m.v * .1 : 1), 45, 104);
      m.spin += (cad - m.spin) * Math.min(1, dt * 2.5); m.ph += m.spin / 60 * 6.283 * dt; const up = !easy && (m.v < 8 && hard > 1.3 || gr > .055 && Math.sin(this.t * .2 + m.i * 2.7) > .2) ? 1 : 0; m.stand += (up - m.stand) * Math.min(1, dt * 2.2); m.roll += (lean - m.roll) * Math.min(1, dt * 6 || 1); const es = m.stand * m.stand * (3 - 2 * m.stand);
      const w = tt ? (m.low = clamp((m.low ?? 0) + (up || wait || gr > .055 || m.v < 6 ? -1 : 1) * dt / 1.1, 0, 1), { low: m.low, head: .03 * Math.sin(this.t * .7 + m.i) }) : ways(m, dt, this.t, { hard, v: m.v, race: true, bend: lean, still: true });
      m.root.userData.cast = d < 26; r.w.seat(m, s, 1, m.lat, m.roll); const e = m.root.matrix.elements, near = Math.hypot(e[12] - cam.x, e[14] - cam.z); m.detail(near < (low ? 3.5 : 8) ? 0 : d < (low ? 0 : 45) ? 1 : 2); if (this.t > 1 && near < 1.2 && cam.y < e[13] + 2.3) { m.root.visible = false; continue; }
      m.pose(m.ph, m.dist, es, m.roll, [w.head, .02 * Math.sin(m.ph * 2) * es, (.004 + .003 * Math.min(1.4, hard)) * Math.sin(this.t * 3.6 + m.i)], -1, -1, { low: w.low, rock: .008 + .010 * hard + .08 * es, knee: 0, v: m.v });
    }
  }
  dispose() { this.gone = true; for (const m of this.field) m.root.removeFromParent(); this.field = []; }
}
