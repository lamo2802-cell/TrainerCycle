// A tandem that goes past now and then: it catches you up, pulls out, overtakes and rides on up the road, or comes the
// other way. Two riders on one long bicycle, pedalling as one. It is put together from the same parts as the other bicycles.
import * as THREE from './lib/three.module.min.js';
import { WAVE } from './rider.js';
import { stepSpeed } from './ride.js';

const D = .95; // metres from the front rider to the back one
const PAIRS = [[[.045, .20, .46], [.85, .86, .86]], [[.72, .50, .06], [.03, .03, .04]], [[.62, .06, .05], [.85, .84, .80]], [[.06, .34, .38], [.86, .85, .80]]], FRAMES = [[.36, .025, .03], [.03, .10, .30], [.02, .16, .10]];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), flat = g => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); return o; };

// One long frame out of an ordinary one: its loose pieces are sorted by where they are into those that belong to the front,
// those that move to the back and those that both riders need; tubes are added in between
function longFrame(frames, H) {
  const g = frames[0], P = g.attributes.position.array, N = g.attributes.normal.array, M = g.attributes.mid.array, n = M.length, [, by] = H.bb, az = H.axr[2];
  const up = new Int32Array(n).map((_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), I = g.index.array;
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 1e4)}_${Math.round(P[i * 3 + 1] * 1e4)}_${Math.round(P[i * 3 + 2] * 1e4)}`; if (at.has(k)) up[top(i)] = top(at.get(k)); else at.set(k, i); }
  for (let i = 0; i < I.length; i += 3) { up[top(I[i + 1])] = top(I[i]); up[top(I[i + 2])] = top(I[i]); }
  const box = new Map(); for (let i = 0; i < n; i++) { const k = top(i); let b = box.get(k); if (!b) box.set(k, b = [9, 9, 9, -9, -9, -9]); for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], P[i * 3 + c]); b[c + 3] = Math.max(b[c + 3], P[i * 3 + c]); } }
  const kind = new Map(); for (const [k, [x0, y0, z0, x1, y1, z1]] of box) { // 1 front, 2 back, 3 both
    const rear = z1 > az - .08 && y0 < .5 || M[k] === 18, bars = Math.max(-x0, x1) > .15 && z1 < -.3, seat = y0 > .72 && z0 > .05, post = y0 < by + .02 && y1 > by + .4 && z0 > -.08, shell = y1 < by + .05 && z1 < .05 && z0 > -.05 && y0 > by - .05; kind.set(k, rear ? 2 : bars || seat || post || shell ? 3 : 1); }
  const pos = [...P], nor = [...N], mid = [...M]; for (let i = 0; i < n; i++) { pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2] + D); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); mid.push(M[i]); }
  const extra = [], tube = (a, b, r, m, flat = 1, x = 0) => { const s = 12, o = mid.length, dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz), u = [-dz / l, dy / l]; for (const e of [a, b]) for (let i = 0; i < s; i++) { const t = i / s * 6.2832, c = Math.cos(t), q = Math.sin(t); pos.push(x + c * r * flat, e[0] + u[0] * q * r, e[1] + u[1] * q * r); nor.push(c, u[0] * q, u[1] * q); mid.push(m); } for (let i = 0; i < s; i++) { const j = (i + 1) % s; extra.push(o + i, o + j, o + s + i, o + j, o + s + j, o + s + i); } };
  const s0 = H.paint[3], sy = s0[0], sz = s0[1], hb = [H.paint[2][0], H.paint[2][1]]; // where the top tube meets the seat tube, and the head tube
  tube([by, 0], [by, D], .025, 9, .85); tube([sy - .02, sz], [sy - .02, sz + D], .017, 9); tube([sy - .06, sz - .01], [by + .03, D - .01], .018, 9); // along the bottom, along the top, and the brace between them
  tube([hb[0] + .055, .165], [hb[0] + .057, D - .585], .013, 10); for (const h of [.098, -.098]) tube([by + h, 0], [by + h, D], .0035, 12, 1, .046); // the back rider's stem, on the front seat post, and the chain that joins the cranks
  return frames.map(f => { const o = new THREE.BufferGeometry(), q = f.index.array, L = []; for (let i = 0; i < q.length; i += 3) { const k = kind.get(top(q[i])); if (k & 1) L.push(q[i], q[i + 1], q[i + 2]); if (k & 2) L.push(q[i] + n, q[i + 1] + n, q[i + 2] + n); }
    o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('mid', new THREE.Float32BufferAttribute(mid, 1)); o.setIndex([...L, ...extra]); return o; });
}

export class Tandem {
  static async load(ride, sex = 'male') {
    const t = new Tandem(), w = ride.w, pick = a => a[Math.floor(Math.random() * a.length)], [jersey, accent] = pick(PAIRS), kit = { plain: 1, jersey, accent, bibs: [.012, .013, .016], sock: [.78, .78, .77], shoe: [.05, .05, .055], helmet: [.8, .8, .8], frame: pick(FRAMES) }; t.r = ride;
    const none = b => ({ ...b, parts: { ...b.parts, frame: [0, 0, 0].map(flat), fw: [0, 0, 0].map(flat), rw: [0, 0, 0].map(flat), bottle: [0, 0, 0].map(flat), fs: [0, 0, 0].map(flat), rs: [0, 0, 0].map(flat), veil: [0, 0, 0].map(flat) } });
    t.a = await w.addRider(sex, kit, b => ({ ...b, H: { ...b.H, axr: [b.H.axr[0], b.H.axr[1], b.H.axr[2] + D] }, parts: { ...b.parts, frame: longFrame(b.parts.frame, b.H) } }));
    t.b = await w.addRider(w.q.level ? (sex === 'male' ? 'female' : 'male') : sex, { ...kit, helmet: [.03, .03, .035] }, none);
    const back = t.b.root; back.removeFromParent(); back.matrix.makeTranslation(0, 0, D); back.matrixWorldNeedsUpdate = true; t.a.root.children[0].add(back);
    t.on = false; t.root = t.a.root; t.root.visible = false; t.wait = 70 + Math.random() * 80; t.look = 0; t.hi = -1; t.all = [t]; return t;
  }
  // drawn once before the ride starts, so that its first pass costs no stutter
  warm() { const R = this.r; this.on = true; this.s = R.s + R.dir * 9; this.d = R.dir; this.lat = 1.4; this.roll = this.ph = this.dist = 0; this.v = 0; for (const l of [1, 2]) { this.show(l); R.w.draw(0); } this.on = false; this.root.visible = false; }
  // past: whether it overtakes, or else comes the other way
  send(past) {
    const R = this.r, route = R.w.route, s = R.s + R.dir * (past ? -65 : 380); if (s < R.end + 5 || s > R.L - R.end - 5) return false;
    Object.assign(this, { on: true, past, way: null, s, d: past ? R.dir : -R.dir, lat: 1.5, v: past ? R.v + 2.5 : 8, watts: 330 + Math.random() * 80, ph: Math.random() * 6, dist: 0, roll: 0, hi: -1, out: false, gone: false, cad: 80 + Math.random() * 8 });
    if (!past) for (let k = 0; k < 40; k++) this.v = stepSpeed(this.v, this.watts, route.at(s, R.ahead).grade * this.d, 165, 1, 14); if (R.others) R.others.wait = Math.max(R.others.wait, past ? 25 : 12); return true;
  }
  // somebody is alongside, or about to be: the group rides in single file
  get beside() { if (!this.on || this.way) return false; const a = (this.s - this.r.s) * this.r.dir; return this.past ? a > -34 && a < 26 : a > -12 && a < 85; }
  update(dt) {
    const R = this.r, G = R.group; if (R.t < 4) return;
    if (!this.on) {
      if (R.v < 2.5 || R.back || R.cross || (this.wait -= dt) > 0) return; const e = R.w.route.at(clamp(R.s + R.dir * 150, 0, R.L), R.ahead).grade * R.dir, past = Math.random() < .65 && R.v < 12.5 && Math.abs(e) < .05;
      this.wait = R.others?.all.some(m => m.on) || !this.send(past) ? 8 : 200 + Math.random() * 260; return;
    }
    const way = this.way || R.w.route, c = this.c ||= {}, f = this.f ||= {}; way.lane(this.s, this.d, c); const x = c.fx, z = c.fz, kk = c.k, g = c.grade * this.d; way.lane(clamp(this.s + 8 * this.d, 0, way.length), this.d, f); const k = (x * f.fz - z * f.fx) / 8;
    let want = null, lat = 1.5; const a = (this.s - R.s) * R.dir;
    if (this.past && !this.way) { // overtaking: wait behind until the road is clear, pull out, go past everybody and pull in again
      const lead = Math.max(0, ...(G?.all || []).map(m => m.off)), tail = Math.max(0, ...(G?.all || []).map(m => -m.off)), ahead = a > lead + 9, behind = a < -tail - 5;
      const clear = !R.back && !R.others?.all.some(m => m.on && !m.way && (m.s - R.s) * R.dir > -8 && (m.s - R.s) * R.dir < 190) && ![0, 40, 80, 120].some(q => way.round(this.s + q * this.d, 10)) && !(R.cross && R.cross.away < 130 && R.cross.away > -10);
      if (behind) this.out = clear && a > -tail - 26; else if (ahead) this.out = false; const wide = way.hw ? way.hw[clamp(Math.round(this.s / way.step), 0, way.n - 1)] : 3;
      want = behind && !clear ? Math.max(0, Math.min(R.v + 2, R.v + (-a - tail - 11) * .3)) : ahead ? Math.max(R.v + 1.6, 6.5) : Math.max(R.v + 2.7, 5); if (this.out) lat = -Math.min(.95, Math.max(.35, wide - .75));
      if (behind && R.v < 1 && a > -14) want = 3; if (a > 330 || a < -160) this.on = false;
    }
    this.v = want === null ? stepSpeed(this.v, this.watts, g, 165, dt, 14) : this.v + clamp(want - this.v, -2.6 * dt, 1.5 * dt); this.v = Math.min(this.v, Math.sqrt(4 / Math.max(Math.abs(k), .012)));
    this.lat += clamp((lat - this.lat) * 1.1, -.95, .95) * dt; const m = this.v * dt; this.s += m * this.d / kk; this.dist += m; this.ph += (g < -.03 ? 0 : this.cad) / 60 * 6.283 * dt; this.roll += (clamp(-Math.atan(this.v * this.v * k / 9.81), -.4, .4) * .85 - this.roll) * Math.min(1, dt * 4);
    if (this.s < R.end || this.s > way.length - R.end) this.on = false; if (this.way ? this.far() > 450 : !this.past && a < -60) this.on = false;
  }
  far() { const p = (this.way || this.r.w.route).at(this.s, this.p ||= {}), q = this.r.w.route.at(this.r.s, this.q ||= {}); return Math.hypot(p.x - q.x, p.z - q.z); }
  // you took another road at a junction: see Others in ride.js
  follow(was, to, dir) { if (!this.on || this.way) return; const s = to(this.s); if (s === null) this.way = was; else { this.s = s; this.d *= dir; } }
  leave() { if (this.on && !this.way) this.way = this.r.w.route; } // you turned round, they ride on
  place() {
    this.root.visible = this.on; this.root.userData.vis = undefined; if (!this.on) return; const R = this.r, dt = R.dt || 0, a = (this.s - R.s) * R.dir, d = this.way ? this.far() : Math.abs(a);
    if (this.hi >= 0) this.hi += dt; else if (this.hi === -1 && !this.way && (this.past ? a > -1 && a < 4 : a > 0 && d < 14 + (this.v + R.v) * 1.7)) { this.hi = 0; R.hello?.(.35 + Math.random() * .4); }
    this.look += ((d < 16 ? (this.past ? .5 : .35) : 0) - this.look) * .05; this.root.userData.cast = d < 28; this.show(d < (R.w.q.level ? 55 : 22) ? 1 : 2);
  }
  show(l) { this.a.detail(l); this.b.detail(l); this.r.w.seat(this, this.s, this.d, this.lat, this.roll, this.way || undefined); const t = this.r.t || 0, hand = this.r.w.route.hand; this.a.pose(this.ph, this.dist, 0, this.roll, [0, 0, .003 * Math.sin(t * 2.4)], this.past ? -1 : this.hi, -1, { v: this.v }); this.b.pose(this.ph, 0, 0, 0, [(this.past ? 1 : -1) * this.look * -hand, .05, .003 * Math.sin(t * 2.7 + 1)], this.hi < 0 ? -1 : this.hi < WAVE ? this.hi : -1); }
  dispose() { this.root.removeFromParent(); this.on = false; }
}
