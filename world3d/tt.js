// The time trial: you against the clock, over an exact number of miles. No 3D code here: tt-scene.js draws the others and the
// start and finish, world-tt.js shows the numbers, and tools can ride a thousand of them without a picture.
//
// Everybody goes alone, a minute apart, and nobody gets any shelter. The others are ridden before you start: the same hills
// and the same physics as yours, their own legs, and their own idea of how to share them out. What they do never depends on you.
import { stepSpeed } from './pace.js';
import { MILE } from './tt-courses.js';
import { TEAMS, NAMES } from './race.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
export const COUNT = 10, REST = 30, GAP = 60, PARTS = 20, SPLITS = 5; // seconds of countdown, of countdown after a warm-up, and between riders; in how many pieces a ride is kept, and how many of them are called out
// The bikes. air: what is left of the wind against a road bike in the usual position; up: the same with the hands on the base
// bar, on steep or slow stretches and out of the saddle; more: kilograms on top
export const BIKES = { tt: { name: 'TT bike', air: .77, up: .92, more: 1 }, road: { name: 'Road bike', air: .97, up: 1, more: 0 } };
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// how people share out their legs: against an even ride, at the start, in the middle and at the end
const PLANS = [[1, 1, 1], [1.02, .99, 1.02], [1.09, 1, .93], [1.05, 1, .96], [.95, 1, 1.06], [.98, 1, 1.03]];

// The warm-up before it: ten minutes, easy to begin with, a taste of the pace, three short efforts to open the legs, and easy up to the line
const hill = g => clamp(g * 4.2, -.42, .22); // harder uphill, easier down
const step = (duration, pct, note) => ({ duration, targetType: 'ftp_pct', low: pct, high: pct, note });
export const WARM = { id: 'tt-warm', name: 'Warm-up', category: null, steps: [step(120, 50, 'Easy spinning'), step(120, 60, 'Steady'), step(90, 72, 'A little firmer'), step(60, 88, 'Close to your pace'), step(30, 50, 'Easy'), ...[1, 2, 3].flatMap(i => [step(20, 112, i < 3 ? 'Short and quick' : 'Last quick one'), step(40, i < 3 ? 50 : 45, 'Easy')])] };
const SHORT = 170; // metres before the line that the warm-up should end
// where to begin, so that the ten minutes end just before the start: ridden the way it will be, from further and further down the road
export function warmStart(route, { ftp, mass = 84, bike = 'tt', margin = 60 }) {
  const T = route.ride.tt, B = BIKES[bike] || BIKES.tt, E = warmEnd(route), q = {}, far = s0 => { let s = s0, v = 0; for (const p of WARM.steps) for (let i = 0; i < p.duration; i++) { v = stepSpeed(v, ftp * p.low / 100, route.at(Math.min(s, route.length - 1), q).grade, mass + B.more, 1, 25, 3.2, v < 6.5 ? B.up : B.air); s += v; if (s > E) return s + (WARM.steps.length + 1) * 60; } return s; };
  let a = margin, b = Math.max(margin, E - 400); if (far(a) > E) return a; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (far(m) > E) b = m; else a = m; } return a;
}
export const warmEnd = route => (route.ride.tt.foot ?? route.ride.tt.go) - SHORT;

export class TimeTrial {
  // bike: tt or road, the same for everybody. best: your best here so far, { t, sp }, or null. others: false to have the road to yourself
  constructor({ route, ftp = 200, mass = 84, bike = 'tt', others = true, best = null, warm = false, name = '', seed = Math.random() * 2 ** 31 | 0 }) {
    const r = this.rnd = seeded(seed), T = route.ride.tt; this.seed = seed; this.course = route.id; this.bike = BIKES[bike] ? bike : 'tt'; this.B = BIKES[this.bike]; this.ftp = ftp; this.mass = mass; this.best = best; this.miles = T.miles; this.m = T.miles * MILE; this.a = T.go; this.foot = T.foot; this.events = [];
    // the lane is longer than the line of the road at roundabouts, so distances are added up along the lane, metre by metre of the ride
    const q = {}, n = this.n = Math.ceil(route.length / 4); this.g = new Float32Array(n + 1); this.cum = new Float64Array(n + 1); for (let i = 0; i <= n; i++) { let k = 0; for (let j = 0; j < 4; j++) { route.lane((i + (j + .5) / 4) * 4, 1, q); k += q.k; } this.cum[i + 1] = this.cum[i] + k; route.lane(i * 4, 1, q); this.g[i] = q.grade; }
    this.zero = this.along(this.a); this.b = this.at(this.m); this.end = this.along(route.length - 30) - this.zero;
    this.warm = warm; this.from = warm ? REST : COUNT; this.phase = warm ? 'warm' : 'line'; this.count = this.from; this.t = 0; /* warm: you come to the line from a warm-up */ this.w = 0; this.sp = []; this.wp = []; this.wd = 0; this.wt = 0; this.low = 0; this.lat = 1.25; this.air = this.B.up; this.recent = 0; this.done = null; this.paused = false; this.est = null; this.ew = 0;
    this.tilt = 0; this.rivals = others ? this.field(r, name) : []; this.slot = this.rivals.length ? this.mine : 0; this.no = this.slot + 1; for (const o of this.rivals) o.was = undefined;
  }
  // metres along the lane at a place on the ride, and the other way round: the place d metres after the start
  along(s) { const u = clamp(s / 4, 0, this.n), i = Math.min(this.n - 1, Math.floor(u)); return lerp(this.cum[i], this.cum[i + 1], u - i); }
  at(d) { const v = d + this.zero, c = this.cum; let a = 0, b = this.n; while (b - a > 1) { const m = a + b >> 1; if (c[m] <= v) a = m; else b = m; } return (a + (v - c[a]) / (c[a + 1] - c[a])) * 4; }
  slope(d) { const u = clamp(this.at(d) / 4, 0, this.n - 1.01), i = Math.floor(u); return lerp(this.g[i], this.g[i + 1], u - i); }
  // who else is on the start sheet: from a little weaker to a little stronger than you, the better ones mostly later
  field(r, name) {
    const N = 14, own = name.toUpperCase(), all = [...NAMES.m.map(x => [x, 'male']), ...NAMES.f.map(x => [x, 'female'])].filter(x => x[0].toUpperCase() !== own), clubs = TEAMS.map((_, i) => i), take = l => l.splice(Math.floor(r() * l.length), 1)[0], gs = this.steps ||= this.profile(); { let x = 0, v = 9, t = 0, up = 0; while (x < this.m && t < 9000) { const g = gs[Math.min(gs.length - 1, Math.floor(x / 5))]; v = stepSpeed(v, this.ftp * .96, g, this.mass + this.B.more, 2, 25, 3.2, g > .05 ? this.B.up : this.B.air); x += v * 2; t += 2; up += hill(g) * 2; } this.long = t; this.tilt = up / t; } // about how long it takes, for how hard it can be ridden, and how much of it is uphill: nobody can push harder on every slope of a climb
    const list = Array.from({ length: N }, (_, i) => ({ k: lerp(.80, 1.12, (i + .15 + r() * .7) / N), o: i + (r() - .5) * 9 })).sort((a, b) => a.o - b.o); this.mine = 5 + Math.floor(r() * 5); // you start as number 6 to 10
    // whoever starts just before you is somebody you may catch, whoever comes after you may catch you
    const swap = (at, ok) => { if (ok(list[at].k)) return; const j = list.findIndex((x, i) => i !== at && i !== this.mine - 1 && ok(x.k)); if (j >= 0) [list[at], list[j]] = [list[j], list[at]]; }; swap(this.mine - 1, k => k > .85 && k < .96); swap(this.mine, k => k > 1.01 && k < 1.1);
    return list.map((x, i) => { const [nm, sex] = take(all), c = TEAMS[take(clubs)], o = { i, no: (i >= this.mine ? i + 1 : i) + 1, slot: i >= this.mine ? i + 1 : i, name: nm, sex, club: c[0], jersey: c[1], accent: c[2], look: c[3], k: x.k, mass: this.mass * lerp(.88, 1.10, r()), cad: 82 + r() * 16, plan: PLANS[Math.floor(r() * PLANS.length)], ph: r() * 9 }; this.ride(o, r, gs); return o; });
  }
  profile() { const g = new Float32Array(Math.ceil(this.end / 5) + 1); for (let i = 0; i < g.length; i++) g[i] = this.slope(i * 5); return g; }
  // one of the others from the line to the finish and a little beyond, a second at a time
  ride(o, r, gs) {
    const ftp = this.ftp * o.k, hold = (.955 + 9000 / this.long / 210) * ftp, cda = lerp(.95, 1.05, r()), B = this.B, d = o.d = [0], p = o.p = [0], V = o.v = [0]; let x = 0, v = 1.5, t = 0, mood = 0, w = 0; o.sp = []; o.t = null;
    const wave = [r() * 9, r() * 9]; while (t < 9000 && x < this.end) {
      const u = x / this.m, g = gs[Math.min(gs.length - 1, Math.floor(x / 5))], P = o.plan, share = u < .5 ? lerp(P[0], P[1], u * 2) : lerp(P[1], P[2], Math.min(1, u * 2 - 1)); mood = .02 * Math.sin(t / 47 + wave[0]) + .018 * Math.sin(t / 19 + wave[1]);
      let q = hold * (share + mood + hill(g) - this.tilt); if (t < 7) q = Math.max(q, ftp * 1.7); if (u > .965) q *= 1.12; if (x > this.m) q = x > this.m + 40 ? ftp * .42 : 0; const y = v; v = stepSpeed(v, q, g, o.mass + B.more, 1, 25, 3.2, (g > .05 || v < 6 || x > this.m + 25 ? B.up : B.air) * cda); const next = x + (v + y) / 2;
      if (x <= this.m) w += q; while (o.sp.length < PARTS && next >= (o.sp.length + 1) / PARTS * this.m) { const e = (o.sp.length + 1) / PARTS * this.m; o.sp.push(t + (e - x) / (next - x)); if (o.sp.length === PARTS) { o.t = o.sp[PARTS - 1]; o.w = w / (t + 1); } } x = next; t++; d.push(x); p.push(q); V.push(v);
    }
  }
  // the clock of the whole event: 0 when the first rider leaves
  get clock() { return this.slot * GAP + (this.held || this.warming ? -this.count : this.t); }
  // where one of the others is now: metres past the start (null before and after), speed, power; wait: how many go before them
  where(o, out = {}) {
    const t = this.clock - o.slot * GAP; out.wait = t < 0 ? Math.ceil(-t / GAP) : 0; if (t < 0) { out.d = null; return out; } const i = Math.floor(t); if (i >= o.d.length - 1) { out.d = null; return out; }
    const u = t - i, a = o.d[i], b = o.d[i + 1]; out.d = lerp(a, b, u); out.v = lerp(o.v[i], o.v[i + 1], u); out.p = o.p[i + 1]; return out;
  }
  // how long somebody needed to get d metres
  timeAt(o, d) { const l = o.d; let a = 0, b = l.length - 1; if (d >= l[b]) return b; while (b - a > 1) { const m = a + b >> 1; if (l[m] <= d) a = m; else b = m; } return a + (d - l[a]) / Math.max(.01, l[b] - l[a]); }
  get live() { return this.phase === 'go'; }
  get held() { return this.phase === 'line' || this.phase === 'count' || this.phase === 'wait'; }
  get warming() { return this.phase === 'warm' || this.phase === 'roll'; }
  get avg() { return this.t > 0 ? this.w / this.t : 0; }
  // seconds against your best at d metres: below nothing is faster
  gap(d = this.d, t = this.t) { const s = this.best?.sp; if (!s || !(d > 0)) return null; const u = clamp(d / this.m * PARTS, 0, PARTS), i = Math.min(PARTS - 1, Math.floor(u)); return t - lerp(i ? s[i - 1] : 0, s[i], u - i); }
  // One step, before the ride moves on by dt. Returns true while you are held on the line
  step(dt, ride) {
    if (this.phase === 'wait') return true; // being taken to the start
    if (this.warming) { // warming up on the road to the start, and then the last bit up to the line: it stops you by itself
      const left = this.a - ride.s; this.d = this.along(ride.s) - this.zero; this.count = Math.max(REST, this.count - dt); this.posture(dt, ride, Math.max(0, this.d)); this.lat += clamp(1.25 - this.lat, -.75 * dt, .55 * dt);
      if (this.phase === 'roll') { ride.v = clamp(ride.v, Math.min(3.2, .5 + left * .4), Math.sqrt(2 * 1.6 * Math.max(0, left)) + .5); if (left < .5) { this.phase = 'line'; this.count = REST; this.d = 0; this.low = 0; } } if (this.warming) return false;
    }
    if (this.phase === 'line') { this.phase = 'count'; this.said = this.from + 1; }
    if (this.phase === 'count') {
      this.count -= dt; const n = Math.ceil(this.count); if (n < this.said && n > 0) { this.said = n; this.events.push({ kind: 'count', n }); } this.d = 0; ride.s = this.a; if (this.count > 0) return true;
      this.count = 0; this.phase = 'go'; ride.v = 1.9; if (!this.warm) ride.dist = ride.climbed = 0; this.events.push({ kind: 'go' }); return false; // a push off from the timekeeper
    }
    const v = Math.max(ride.v, .3), d = this.d = this.along(ride.s) - this.zero; if (this.phase === 'done') { this.posture(dt, ride, d); this.move(dt, ride); return false; }
    // over a mark since the step before: when exactly
    while (this.sp.length < PARTS && d >= (this.sp.length + 1) / PARTS * this.m) {
      const e = (this.sp.length + 1) / PARTS * this.m, at = Math.max(0, this.t - (d - e) / v); this.sp.push(Math.round(at * 100) / 100); this.wp.push(this.wt ? this.wd / this.wt : 0); this.wd = this.wt = 0;
      if (this.sp.length === PARTS) { this.t = at; this.finish(); return false; } if (this.sp.length % (PARTS / SPLITS) === 0) this.events.push({ kind: 'split', n: this.sp.length / (PARTS / SPLITS), t: at, gap: this.best ? at - this.best.sp[this.sp.length - 1] : null });
    }
    this.t += dt; this.w += ride.watts * dt; this.wd += ride.watts * dt; this.wt += dt; this.recent = this.t < 5 ? ride.watts : this.recent + (ride.watts - this.recent) * Math.min(1, dt / 40); if ((this.ew -= dt) <= 0) { this.ew = 2; this.guess(d, v); }
    this.posture(dt, ride, d); this.move(dt, ride); return false;
  }
  // down on the extensions, unless it is steep or slow or you are out of the saddle
  posture(dt, ride, d) { const g = this.slope(d), up = g > (this.down ? .058 : .045) || ride.v < (this.down ? 5 : 6.5) || ride.stand > .2 || this.phase === 'roll' || this.phase === 'done' && d > this.m + 30; this.down = !up; this.low = clamp(this.low + (up ? -1 : 1) * dt / 1.1, 0, 1); this.air = lerp(this.B.up, this.B.air, this.low); }
  // the others near you: who is caught, who comes past, and room for each of them
  move(dt, ride) {
    let want = 1.25; for (const o of this.rivals) { const w = this.where(o, o.w_ ||= {}); if (w.d === null) { o.was = undefined; continue; } const rel = w.d - this.d; if (rel > -5 && rel < 6 + Math.max(0, ride.v - w.v) * 4 && ride.v > w.v) want = .25;
      if (o.was !== undefined && this.phase === 'go' && w.d < this.m && this.d > 60 && Math.sign(rel) !== Math.sign(o.was) && Math.abs(rel) > 4 && Math.abs(rel) < 40) this.events.push({ kind: rel < 0 ? 'catch' : 'caught', who: o, by: Math.abs(o.slot - this.slot) }); if (Math.abs(rel) > 4 || o.was === undefined) o.was = rel || 1; o.rel = rel; }
    this.lat += clamp(want - this.lat, -.75 * dt, .55 * dt);
  }
  // what the clock will say at the finish: the rest of the course at the power you have been holding
  guess(d, v) {
    if (this.t < 30) return; const w = Math.max(40, lerp(this.recent, this.avg, clamp(this.t / 240, .5, .8))), gs = this.steps ||= this.profile(); let t = this.t, x = d; while (x < this.m && t < 4 * 3600) { const g = gs[Math.min(gs.length - 1, Math.floor(x / 5))], dt = 20 / Math.max(v, 1); v = stepSpeed(v, w, g, this.mass + this.B.more, dt, 25, 3.2, g > .05 || v < 6 ? this.B.up : this.B.air); x += 20; t += dt; } this.est = t - (x - this.m) / Math.max(1, v); }
  finish() { this.phase = 'done'; this.done = { t: this.sp[PARTS - 1], w: Math.round(this.avg), v: this.m / this.sp[PARTS - 1] }; this.events.push({ kind: 'finish' }); }
  // everybody in order, once you are in: the later starters have ridden their time as well, you just don't see it any more
  standings() { return [...this.rivals.filter(o => o.t).map(o => ({ o, t: o.t, w: Math.round(o.w) })), ...(this.done ? [{ me: true, t: this.done.t, w: this.done.w }] : [])].sort((a, b) => a.t - b.t); }
  // the fifths of the ride: time and power in each
  fifths() { const k = PARTS / SPLITS; return Array.from({ length: SPLITS }, (_, i) => { const t = this.sp[(i + 1) * k - 1] - (i ? this.sp[i * k - 1] : 0); let w = 0, n = 0; for (let j = i * k; j < (i + 1) * k; j++) { const q = this.sp[j] - (j ? this.sp[j - 1] : 0); w += this.wp[j] * q; n += q; } return { t, w: n ? Math.round(w / n) : 0, v: this.m / SPLITS / t }; }); }
}
