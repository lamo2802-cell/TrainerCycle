// A ride through the 3D world: turns power into speed on the real gradient, follows the road, moves the camera and
// animates the rider and the cyclists coming the other way. Used by world.html.
import { createWorld, QUALITY, KITS } from './world.js';
import { WAVE, DRINK } from './rider.js';
import { anyone, ways, jumps } from './riders.js';
import { TurnBack } from './turnback.js';
import { Life } from './life.js';
import { Goats } from './goats.js';
import { Sheep } from './sheep.js';
import { Cats } from './cats.js';
import { Sound } from './sound.js';
import { Turns } from './turns.js';
import { stepSpeed } from './pace.js';
import { Film, Replay } from './replay.js';
import * as THREE from './lib/three.module.min.js';

export const CAMERAS = [['chase', 'Behind'], ['close', 'Close up'], ['side', 'Side on'], ['front', 'In front'], ['helmet', 'Rider\'s eye'], ['drone', 'Drone']];
const G = 9.81;

// Steady-state physics with inertia: speed after dt seconds at this power on this slope
export { stepSpeed };
const GRIP = 7.5, BRAKE = 4.5, LEAN = .68; // metres a second, squared: sideways on dry tarmac, and on the brakes; the furthest the bike leans

// the settings from light to heavy
export const LEVELS = ['basic', 'low', 'medium', 'high', 'ultra'];
export function pickQuality() { // a starting point; the frame rate then fine-tunes the resolution
  try {
    const g = document.createElement('canvas').getContext('webgl2'); if (!g) return null; const e = g.getExtension('WEBGL_debug_renderer_info'), n = String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext();
    if (/Intel.*UHD Graphics(?! 60\d)|PowerVR.*DXT/i.test(n)) return 'high'; // ridden on both: a laptop with UHD 620 and a Pixel 10 keep up, at a lower resolution when they have to
    if (/swiftshader|llvmpipe|software|Intel.*HD Graphics|Mali-(T|G3|G5[12])|Adreno.*([345]\d\d|6[01]\d)\b|PowerVR Rogue/i.test(n)) return 'basic'; if (/RTX|Radeon (RX|Pro)|GTX 1[0-9]|Apple M\d/i.test(n)) return 'high'; if (/Adreno.*(6[0-4]\d|5\d\d|[34]\d\d)|Mali-(T|G[1-6]\d\b)|PowerVR/i.test(n)) return 'low'; if (/Adreno|Mali|Apple GPU|Xclipse/i.test(n)) return 'medium'; if (/Iris|Arc|Radeon|GeForce/i.test(n)) return 'medium'; return /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'low' : 'medium';
  } catch (_) { return 'low'; }
}

// Cyclists riding the other way, alone or in small groups, at whatever speed the slope gives them. They appear far up
// the road, use lighter models until they are close, and are put back in the pool once they have gone by.
class Others {
  constructor(ride, sex) { this.r = ride; this.all = []; this.wait = 6 + Math.random() * 14; this.max = ride.w.q.level ? 4 : 2; this.sex = sex; this.busy = false; this.far = ride.w.q.level ? 420 : 260; }
  // built, and drawn once, before the ride starts, so that nobody appearing up the road costs a stutter
  async fill() { while (this.all.length < this.max) await this.more(); }
  warm() {
    const R = this.r; R.place(); R.camera(9);
    for (const lod of [1, 2]) { this.all.forEach((m, i) => { m.root.visible = true; m.root.userData.cast = true; m.detail(lod); R.w.seat(m, R.s + R.dir * (6 + 4 * i), -R.dir, 1.5, 0); m.pose(1, 0, 0, 0, [0, 0, 0]); }); R.w.draw(0); }
    for (const m of this.all) m.root.visible = false;
  }
  async more() {
    this.busy = true; const sex = this.r.w.q.level && this.all.length % 2 ? (this.sex === 'male' ? 'female' : 'male') : this.sex;
    try { const m = await this.r.w.addRider(sex, anyone(Math.floor(Math.random() * 1e6), sex)); m.root.visible = false; m.detail(2); this.all.push(m); } catch (_) { this.max = this.all.length; }
    this.busy = false;
  }
  send() { const free = this.all.filter(m => !m.on), R = this.r, n = Math.min(free.length, Math.random() < .6 ? 1 : Math.random() < .6 ? 2 : 3); let s = R.s + R.dir * (this.far + Math.random() * 60); if (s < R.end || s > R.L - R.end || !n) return; const w = 150 + Math.random() * 110, who = Math.random() < .45 ? Math.floor(Math.random() * n) : -1; for (let i = 0; i < n; i++) { const m = free[i]; m.on = true; m.way = null; m.s = s + R.dir * (i * (2.4 + Math.random())); m.d = -R.dir; m.watts = w; m.lat = 1.35 + (i % 2) * .75 - Math.random() * .2; m.v = 6; for (let k = 0; k < 40; k++) m.v = stepSpeed(m.v, w, R.w.route.at(m.s, R.ahead).grade * m.d, 82, 1, 15); m.ph = Math.random() * 6; m.roll = 0; m.dist = 0; m.low = 0; m.k0 = Math.floor(Math.random() * 99); m.cad = 76 + Math.random() * 18; m.look = 0; m.sip = -1; m.hi = i === who ? -1 : -2; m.dry = i !== who && Math.random() < .3; } }
  advance(dt) {
    const R = this.r; if (R.t < 4) return;
    if (R.v > .5 && (this.wait -= dt) <= 0) { this.wait = 18 + Math.random() * 50; this.send(); }
    for (const m of this.all) { if (!m.on) continue; const way = m.way || R.w.route, a = way.lane(m.s, m.d, R.ahead), kk = a.k, g = a.grade * m.d, x = a.fx, z = a.fz; m.v = stepSpeed(m.v, m.watts, g, 82, dt, 13); const b = way.lane(m.s + 6 * m.d, m.d, R.ahead), k = (x * b.fz - z * b.fx) / 6; m.v = Math.min(m.v, Math.sqrt(4 / Math.max(Math.abs(k), .012))); m.s += m.v * dt * m.d / kk; m.dist += m.v * dt; m.ph += (g < -.03 ? 0 : m.cad) / 60 * 6.283 * dt; m.roll += (Math.max(-.45, Math.min(.45, -Math.atan(m.v * m.v * k / G))) * .85 - m.roll) * Math.min(1, dt * 4);
      if (m.way) { if (this.dist(m) > 600 || m.s < 5 || m.s > way.length - 5) m.on = false; continue; } const gone = (R.s - m.s) * R.dir; if (gone > 45 || gone < -900 || m.s < R.end * .67 || m.s > R.L - R.end * .67 || m.d === R.dir) m.on = false; }
  }
  dist(m) { const R = this.r, p = (m.way || R.w.route).at(m.s, this.o ||= {}), q = R.w.route.at(R.s, this.q ||= {}); return Math.hypot(p.x - q.x, p.z - q.z); }
  // the rider has taken another road: whoever is before the junction is on it too, the rest stay on the old one (way)
  follow(was, to, dir) { for (const m of this.all) if (m.on && !m.way) { const s = to(m.s); if (s === null) m.way = was; else { m.s = s; m.d *= dir; } } }
  place() { const R = this.r; for (const m of this.all) { m.root.visible = !!m.on; m.root.userData.vis = undefined; if (!m.on) continue; const d = m.way ? this.dist(m) : Math.abs(m.s - R.s); if (m.hi >= 0) m.hi += R.dt || 0; else if (m.hi === -1 && !m.way && d < 14 + (m.v + R.v) * 1.7 && (R.s - m.s) * R.dir < 0) { m.hi = 0; if (R.nod !== undefined && Math.random() < .55) R.hello(.35 + Math.random() * .4); } m.root.userData.cast = d < 26; m.detail(d < (R.w.q.level ? 55 : 22) ? 1 : 2); R.w.seat(m, m.s, m.d, m.lat, m.roll, m.way || undefined); const want = d < 30 && d > 4 ? .35 : 0; m.look += (want - m.look) * .05; if (m.sip >= 0) m.sip = m.sip > DRINK ? -1 : m.sip + (R.dt || 0); else if (m.dry && !m.way && d < 75 && d > 30 && (R.s - m.s) * R.dir < 0) { m.dry = false; if (R.w.route.at(m.s, R.ahead).grade * m.d < .03 && m.v < 10.5 && Math.abs(m.roll) < .12) m.sip = 0; } const w = ways(m, R.dt || 0, R.t, { hard: m.watts / 230, v: m.v, bend: m.roll, busy: m.hi > -2 && m.hi < WAVE || m.sip >= 0 || m.dry, still: d < 40 }); m.pose(m.ph, m.dist, 0, m.roll, [m.look + w.head, 0, .003 * Math.sin(R.t * 2.6 + m.ph * .01)], m.hi, m.sip, { low: w.low, rock: .014, v: m.v }); } }
}

const ROT = new THREE.Matrix4(), P0 = new THREE.Vector3();
export class RideWorld {
  static async create({ canvas, quality, sex = 'male', kit = 'green', others = true, ftp = 200, mass = 84, ride, name = '', group = null, when = null, year = 'now', sun = 'midday', start = 60, dir = 1, race = null, no = 0, tt = null, onProgress }) {
    const r = new RideWorld(); r.canvas = canvas; r.quality = quality && QUALITY[quality] ? quality : pickQuality() || 'low'; r.mass = mass; r.ftp = ftp || 200; r.sip = -1; r.thirst = 100 + Math.random() * 80; r.easy = 0; r.load = 0; r.w = await createWorld({ canvas, quality: r.quality, ride, start, year, sun, when: (race || tt) && when ? { ...when, time: when.time === 'morning' || when.time === 'midday' ? when.time : 'day' } : when, /* a race is always in daylight */ onProgress }); const laps = r.w.route.circuit; /* a closed circuit: laps without end, no traffic, and a race of its own (crit.js) */ r.end = laps ? 0 : r.w.route.place.margin || 60; if (laps) { if (race) r.race = race.step ? race : new (await import('./race.js')).Race({ route: r.w.route, ftp: r.ftp, mass, name: (await import('./placards.js')).firstName(name), ...race }); if (r.race) r.film = r.race.film ||= new Film(r.race); r.no = r.race?.me.no || no || 11 + Math.floor(Math.random() * 88); } if (tt && !laps) { r.tt = tt.step ? tt : new (await import('./tt.js')).TimeTrial({ route: r.w.route, ftp: r.ftp, mass, name: (await import('./placards.js')).firstName(name), ...tt }); r.no = r.tt.no; group = null; others = false; } /* against the clock: tt.js */ r.rider = await r.w.addRider(sex, laps ? { ...(KITS[kit] || KITS.green), no: r.no } : r.tt ? { ...(KITS[kit] || KITS.green), no: r.no, tt: r.tt.bike === 'tt' } : kit); r.others = others && !laps ? new Others(r, sex) : null; r.goats = r.w.route.place.goats === false ? null : await Goats.load(r.w).catch(() => null); r.sheep = r.w.route.place.live ? null : await Sheep.load(r.w).catch(() => null); r.cats = r.w.route.place.live ? null : await Cats.load(r.w).catch(() => null);
    r.L = r.w.route.length; if (!laps) start = Math.min(r.L - r.end, Math.max(r.end, start)); r.dir = dir < 0 && !laps ? -1 : 1; r.lapT = 0; r.times = []; r.s = start; r.v = 0; r.dist = 0; r.watts = 0; r.cad = 0; r.phase = 1.2; r.stand = 0; r.standWant = 0; r.standT = 0; r.view = 'chase'; r.t = 0; r.tick = 1 / 60; r.owed = 0; r.every = 1; r.gaps = []; r.beat = 0; r.seen = 0; r.late = 0; r.good = 0; r.tried = false; r.lat = 1.25; r.moving = false; r.climbed = 0; r.cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), init: false }; r.fps = 60; r.at = {}; r.ahead = {}; r.roll = 0; r.look = 0; r.nod = 0; r.scale = 1; r.slow = 0; r.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); r.lost = true; r.onLost?.(); }); r.resize(); r._rz = () => r.resize(); window.addEventListener('resize', r._rz); await r.others?.fill(); r.life = laps || r.w.q.life?.some(n => n) === false ? null : await Life.load(r).catch(() => null); /* people and cars */ if (laps) r.crit = await (await r.w.route.place.modules.circuit()).Crit.load(r, { sex, others, name, race: r.race }); if (r.tt) r.solo = await (await import('./tt-scene.js')).TTScene.load(r, { sex, name }); await r.w.ready(); r.others?.warm(); if (!laps && !r.tt) Turns.load(new URL('.', import.meta.url).href, r.w.route.ride.place || 'mallorca').then(t => { r.meets = t.along(r.w.route); r.turns = t; r.w.cars.keep([...t.lines.values()], t.list.map(j => [j.x, j.z, 14])); }).catch(() => {});
    if (others && !laps) { r.tandem = await (await r.w.route.place.modules?.tandem?.())?.Tandem.load(r, sex).catch(() => null); r.tandem?.warm(); }
    if (group && !race) r.group = await (await r.w.route.place.modules?.group?.())?.Group.load(r, group); r.w.fresh(); return r; // riders who go along with you, where a place has them
  }
  // The same ride at another picture setting, on a fresh canvas. halt() first: the old one stops drawing, but advance() still
  // moves it along, so nothing of the ride is lost while the new one loads. Then again() hands everything over.
  // a time trial: from wherever the warm-up ended to just before the start line, with the land loaded before you see it
  async toStart(away = 90) { const T = this.tt; T.phase = 'wait'; this.v = 0; this.s = T.a - away; this.cam.init = false; /* at once, or the land would go on loading round the old place */ if (!this.still) { const draw = this.w.draw; this.w.draw = () => {}; try { await Promise.race([this.w.jump(this.s), new Promise(r => setTimeout(r, 20000))]); } finally { this.w.draw = draw; } } this.cam.init = false; T.phase = 'roll'; this.v = 5; }
  halt() { if (this.still) return; this.still = true; this.show?.close(); this.stop(); this.onLost = null; this.quiet = !this.snd; this.setSound(false); this.crit?.dispose(); this.solo?.dispose(); this.others = this.life = this.goats = this.sheep = this.cats = this.group = this.solo = this.crit = this.tandem = this.turns = this.cross = this.back = null; this.turn = 0; window.removeEventListener('resize', this._rz); this.w.dispose(); this.w.renderer.dispose(); this.w.renderer.forceContextLoss(); }
  static async again(old, opt) {
    const r = await RideWorld.create({ ...opt, ride: old.w.route, start: old.s, dir: old.dir, race: old.race, no: old.no, tt: old.tt }), take = () => { for (const k of ['s', 'dir', 'v', 'dist', 'climbed', 'laps', 'phase', 'watts', 'cad', 'cadS', 'moving', 'view', 'from', 'thirst', 'load', 'lapT', 'times', 'best']) if (old[k] !== undefined) r[k] = old[k]; r.t = 1; };
    take(); await r.w.jump(r.s); take(); if (r.group) { r.group.s = r.s; r.group.dir = r.dir; } r.onRoad = old.onRoad; r.cam.init = false; if (!old.quiet) r.setSound(true); return r;
  }
  resize() { const b = this.canvas.parentElement.getBoundingClientRect(); if (b.width > 1 && b.height > 1) { this.w.scale = this.scale; this.w.lift = this.lift || 0; this.w.resize(b.width, b.height); } }
  // ---- junctions with other roads we have built
  // What is coming: null, or { name, away: metres, ways: [{ name, end, far, angle, stay }], pick: the way chosen, or null }
  get junction() {
    if (!this.turns || this.turn) return null; const near = Math.max(280, this.v * 24); if (this.cross && !this.cross.gone) { const c = this.cross, a = c.away = (c.s - this.s) * this.dir; if (c.dir === this.dir && a > -4 && a < near + 150) return a > c.shut ? c : null; } this.cross = null;
    if (this.done && Math.abs(this.done.s - this.s) > 340) this.done = null; const f = this.meets.find(f => f !== this.done && (f.s - this.s) * this.dir > 40 && (f.s - this.s) * this.dir < near); if (!f) return null;
    const ways = this.turns.ways(this.w.route, f, this.dir); if (ways.filter(w => !w.stay).length < 1) { this.done = f; return null; }
    // due: how far before the junction the rider has to be on the new road: before the two part, before the ring of a
    // roundabout begins, and before a ride that ends here turns round. After the first of them it is too late to choose
    const R = this.w.route, d = this.dir, first = Math.abs(f.s - (d > 0 ? this.L : 0)) < this.end ? this.end * .9 + 3 : 35, ring = R.rounds.filter(o => o.c && Math.abs(o.s - f.s) < 66).map(o => (f.s - (d > 0 ? o.a : o.b)) * d + 16);
    for (const w of ways) if (!w.stay) { w.plan = this.turns.plan(R, f, d, w); w.plan.due = Math.max(first, (f.i - w.plan.cut) * d * R.step + 30, ...ring); }
    return this.cross = { shut: Math.max(...ways.map(w => w.plan?.due || 0)) + 2, ...f, f, dir: this.dir, away: (f.s - this.s) * this.dir, ways, pick: null };
  }
  // take one of its ways; the one the ride goes by itself, or null, takes the choice back
  choose(way) {
    const c = this.junction; if (!c) return; c.pick = way && !way.stay ? way : null; const p = c.pick?.plan; if (!p || p.route) return; const pts = this.turns.points(p.ride); p.ride.lead = p.lead; this.w.hurry = true;
    p.route = this.w.lay(p.ride, pts); // the line to ride is there at once; what stands beside it follows
    { // and they part where the lanes do, a little earlier at some roundabouts
      const R = this.w.route, N = p.route, d = this.dir, A = {}, B = {}, off = m => { const i = (c.s - m * d) / R.step, e = p.lead - (p.cut - i) * d; if (e < 0) return 0; R.lane(i * R.step, d, A); N.lane(e * N.step, 1, B); return Math.hypot(A.x - B.x, A.z - B.z); }; let far = p.due; for (let m = p.due; m < p.due + 40 && m < c.away - 2; m += 2) if (off(m) > .12) far = m + 4; p.due = Math.min(far, Math.max(p.due, c.away - 2)); }
    // one road at a time: the world keeps them all, so one that was asked for and not taken does no harm
    p.ready = this.busy = (this.busy || Promise.resolve()).then(() => this.w.extend(p.route)).then(() => { p.built = true; }).catch(e => { console.warn('road', e); if (c.gone) return; p.failed = way.failed = true; if (c.pick === way) c.pick = null; }).finally(() => { if (c.gone || !c.pick) this.w.hurry = false; });
  }
  // Go over to the new road. Up to the junction both are the same, so nobody sees it happen. That is when everything along
  // it stands, or else at the last moment: the road is there as a side road until then, and the rider never waits for it
  fork() {
    const c = this.cross, p = c?.pick?.plan; if (!p?.route || c.gone || this.turn) return; const a = (c.s - this.s) * this.dir;
    if (a > p.due + 40 || a > p.due && !(p.built && this.near(p))) return;
    const was = this.w.route, next = p.route, d = this.dir, to = s => { const i = s / was.step, e = p.lead - (p.cut - i) * d; return (p.cut - i) * d < 12 || e < 0 ? null : e * next.step; }, from = to(this.s); if (from === null) return; let s = from; c.gone = true; this.cross = null;
    { const A = was.lane(this.s, d, {}), B = {}; let low = 1e9; for (let e = -4; e <= 4; e += .1) { next.lane(from + e, 1, B); const q = Math.hypot(A.x - B.x, A.z - B.z); if (q < low - 1e-3) { low = q; s = from + e; } } } // the same spot on both, to the centimetre
    this.w.route = next; this.back = null; this.spin = 0; this.w.hurry = !p.built; this.dir = 1; this.s = s; this.L = next.length; this.laps = 0; this.others?.follow(was, to, d); this.tandem?.follow(was, to, d); this.life?.follow(was, to, d); this.goats?.follow(to, d < 0, p.lead * next.step); if (this.group) { this.group.s = s; this.group.dir = 1; } this.meets = this.turns.along(next); this.done = this.meets.reduce((b, f) => !b || Math.abs(f.s - p.lead * next.step) < Math.abs(b.s - p.lead * next.step) ? f : b, null); this.from = p.lead * next.step; this.onRoad?.(c.pick, next);
  }
  near(p) { const q = p.route.at(p.lead * p.route.step, {}); return this.w.built(q.x, q.z, 260); }
  // what the rider is doing now. moving=false holds them still (paused)
  // turning: the pedals go round, even if there is hardly any power in it, as on a way down
  set({ watts, cadence, moving, turning }) { if (turning != null) this.turning = turning; if (watts != null) this.watts = watts; if (cadence != null) this.cad = cadence; if (moving != null) this.moving = moving; }
  get grade() { return this.w.route.at(this.s, this.at).grade * this.dir; }
  get altitude() { return Math.max(0, this.w.route.at(this.s, this.at).y); }
  // the climb the rider is on: how far in, how far to go, metres left to climb
  get climb() { const c = this.w.route.climbAt(this.s, this.dir); if (!c) return null; const R = this.w.route, top = R.at(c.b, this.ahead).y; return { ...c, length: Math.abs(c.b - c.a), done: Math.abs(this.s - c.a), left: Math.abs(c.b - this.s), up: Math.max(0, top - this.altitude) }; }
  get coming() { const c = this.w.route.nextClimb(this.s, this.dir); return c && { ...c, length: Math.abs(c.b - c.a), away: Math.abs(c.a - this.s) }; }
  get toGo() { const R = this.w.route; if (this.tt?.warming) return Math.max(0, this.tt.a - this.s); if (this.tt && !this.tt.done) return Math.max(0, this.tt.m - (this.tt.d || 0)); if (R.circuit) return this.L - R.lap(this.s); return this.dir > 0 ? this.L - this.end * .83 - this.s : this.s - this.end * .83; }
  // wave back, unless out of the saddle, going fast or in a bend
  hello(wait) { if (this.tt || this.sip >= 0 || this.nod > 0 || this.stand > .2 || this.low > .05 || this.v > 11 || Math.abs(this.roll) > .2 || !this.moving) return; this.nod = 1e-3 - wait; this.waves = true; }
  // Now and then a drink: every few minutes on an easy stretch, and soon after a hard effort, but never during one.
  drinks(dt, g) {
    const p = this.watts / this.ftp; this.load += ((p > .88 ? 1 : 0) - this.load) * dt / 45; if (this.load > .6) this.dry = true; // about 40 seconds of hard work
    if (this.sip >= 0) { this.sip += dt; if (this.sip > DRINK) this.sip = -1; return; }
    if (this.tt) return; this.thirst -= dt; const calm = this.moving && p < .68 && g < .045 && this.v > 2.5 && this.v < 11 && this.stand < .05 && !(this.low > .02) && !this.waves && !this.turn && Math.abs(this.roll) < .12 && this.bendLimit() > 15; this.easy = calm ? this.easy + dt : 0;
    if (this.easy > (this.dry ? 5 : 3) && (this.dry || this.thirst < 0)) { this.sip = 0; this.dry = false; this.load = 0; this.thirst = 200 + Math.random() * 200; }
  }
  // Who pedals keeps the speed their power gives, in bends too. Who freewheels rides down as a racer would: no brakes
  // unless a bend is too tight for the speed, and then late and hard, down to what the tyres hold
  bends(dt) { this.rest = this.watts > 5 || this.cad > 14 || this.turning ? 0 : (this.rest || 0) + dt; return this.rest > .8 ? this.bendLimit() : undefined; }
  // how fast one may go here with the bends ahead in mind. Each is measured over 12 m, as a rider cuts it a little
  bendLimit() {
    const h = this.heads ||= new Float64Array(30), R = this.w.route, n = 13; for (let i = 0; i < n + 2; i++) { const a = R.lane(this.s + i * 6 * this.dir, this.dir, this.ahead); h[i * 2] = a.fx; h[i * 2 + 1] = a.fz; }
    let q = 900; for (let i = 0; i < n; i++) { const x = h[i * 2], z = h[i * 2 + 1], u = h[i * 2 + 4], w = h[i * 2 + 5], k = Math.abs(Math.atan2(x * w - z * u, x * u + z * w)) / 12; q = Math.min(q, GRIP / Math.max(k, 1e-4) + 2 * BRAKE * i * 6); } return Math.sqrt(q);
  }
  // ---- turning round, see turnback.js. at: metres along the ride, or here
  turnBack(at) {
    if (this.back || this.w.route.circuit) return; const R = this.w.route, end = at !== undefined; if (!end) { at = this.s + this.dir * (TurnBack.room(this.v) + (this.group?.lead || 0)); at = Math.max(this.end * .75, Math.min(this.L - this.end * .75, at)); }
    this.back = new TurnBack(R, at, this.dir, { loop: end && !!R.ride.loop, lat: this.lat, lead: this.group?.lead, tail: this.group?.tail }); this.back.u = (this.s - at) * this.dir; this.base = this.lat;
  }
  // is it time to turn, and how fast may we go
  around(dt) {
    if (this.w.route.circuit) { this.turn = 0; return this.lap(dt); }
    if (!this.back) { const left = (this.dir > 0 ? this.L - this.end * .75 - this.s : this.s - this.end * .75), c = this.cross; if (left < TurnBack.room(this.v) + (this.group?.lead || 0) && !(c?.pick && !c.gone)) this.turnBack(this.dir > 0 ? this.L - this.end * .75 : this.end * .75); }
    else if (this.back.u < 0 && this.cross?.pick && !this.cross.gone) { this.back = null; this.lat = this.base; } // off to another road after all
    const b = this.back; this.turn = b && b.u > -14 && b.u < b.arc ? 1 : 0; if (b && this.v > b.cap) this.v = Math.max(b.cap, this.v - 4.5 * dt);
  }
  // over the line: the lap is timed to the hundredth, from where the line was crossed between two steps. No picture is needed for it
  lap(dt) {
    const n = Math.floor(this.s / this.L), was = this.laps || 0; if (n <= was) { if (this.v > .1 || this.lapT) this.lapT += dt; return; } const over = Math.min(this.lapT, (this.s - n * this.L) / Math.max(this.v, .5)), t = this.lapT - over; this.lapT = over + dt; this.laps = n; this.times.push(t);
    const best = this.best; this.best = Math.min(best ?? 1e9, t); this.onLap?.({ n, t, best });
  }
  swing(d) {
    const b = this.back; b.u += d; const p = b.place(b.u, this.base, this.spot ||= {}); this.s = p.s; this.lat = p.lat; this.spin = p.turn * this.w.route.hand;
    if (p.past && !b.half) { b.half = true; for (const m of this.others?.all || []) if (m.on && !m.way) m.way = this.w.route; this.tandem?.leave(); this.shift = true; if (b.loop) this.laps = (this.laps || 0) + 1; else this.dir *= -1; } // the others ride on as before
    if (b.over) { this.back = null; this.lat = this.base; this.spin = 0; }
  }
  advance(dt) {
    const g = this.grade, race = this.race, tt = this.tt; if (tt && !this.moving && !tt.done && !tt.warming) { this.cadS = Math.max(0, (this.cadS || 0) - 90 * dt); if (tt.held) { this.v = 0; if (tt.phase !== 'wait') { tt.phase = 'line'; tt.count = tt.from; } } return; } if (race && !this.moving && race.phase !== 'line') { this.cadS = Math.max(0, (this.cadS || 0) - 90 * dt); return; } // paused with the button, or the trainer has gone: the race waits, at the speed it had
    if (race && this.moving) { const was = this.v; race.step(dt, this); this.v = Math.min(stepSpeed(this.v, this.watts, g, this.mass, dt, 25, 3.2, race.me.air), Math.max(race.limit, was - 5 * dt)); this.lat = race.me.lat; } // no brakes for bends here: nobody uses them
    else if (tt && this.moving) { if (tt.step(dt, this)) this.v = 0; else { this.v = stepSpeed(this.v, this.watts, g, this.mass + tt.B.more, dt, this.bends(dt), BRAKE + 1.5, tt.air); this.lat = tt.lat; } } // against the clock, all alone in the wind
    else if (this.moving) { this.v = stepSpeed(this.v, this.watts, g, this.mass, dt, this.bends(dt), BRAKE + 1.5); } else this.v = Math.max(0, this.v - 2.5 * dt);
    this.around(dt);
    this.fork(); const d = this.v * dt; this.dist += d; if (g > 0) this.climbed += d * g; if (this.back) this.swing(d); else this.s += d * this.dir / this.w.route.lane(this.s, this.dir, this.ahead).k;
    // pedals: follow the cadence, coast when it drops away
    const c = this.moving ? this.cad : 0; this.cadS = (this.cadS ?? c) + (c - (this.cadS ?? c)) * Math.min(1, dt * (c < 5 ? 7 : 3)); this.phase += this.cadS / 60 * 2 * Math.PI * dt; if (this.cadS < 12 && this.v > .7) { const lean = Math.abs(this.roll) > .22, n = lean ? 2 * Math.PI : Math.PI, q = (this.phase - (lean ? this.roll > 0 ? Math.PI : 0 : Math.PI / 2)) / n; this.phase += (Math.round(q) - q) * n * Math.min(1, dt * (lean ? 5 : 3)); } /* feet level while coasting, the outside one down in a bend */ this.standT -= dt; if (this.standT <= 0) { const up = this.standWant; this.standWant = !up && g > .055 && this.cadS > 35 && this.cadS < 84 && Math.random() < (g > .085 ? .65 : .35) ? 1 : 0; this.standT = this.standWant ? 9 + Math.random() * 9 : 16 + Math.random() * 26; } this.drinks(dt, g); if (this.cadS < 30 || this.sip >= 0) this.standWant = 0;
    { const up = jumps(this.dash ||= {}, dt, this.watts / this.ftp, this.cad) && this.moving && this.cadS > 30 && this.v > 1.5; if (up && this.sip >= 0) this.sip += dt * 2; this.sprint = up && this.sip < 0 && !this.waves; } // a bottle in hand goes back quickly first
    this.stand += ((this.sprint ? 1 : this.standWant) - this.stand) * Math.min(1, dt * (this.sprint ? 3.5 : 1.8));
    const a = this.w.route.lane(this.s, this.dir, this.at), x = a.fx, z = a.fz, b = this.w.route.lane(this.s + 6 * this.dir, this.dir, this.ahead), k = (x * b.fz - z * b.fx) * this.dir / 6 * this.dir; const want = Math.max(-LEAN, Math.min(LEAN, this.spin ? Math.atan(this.v * this.v / this.back.r / G) * this.w.route.hand : -Math.atan(this.v * this.v * k / G))) * .9; this.roll += (want - this.roll) * Math.min(1, dt * 4);
    if (race && this.moving) this.film.take(this);
  }
  // the last metres of the race again, from the roadside: replay.js. The ride goes on meanwhile. Null if there is nothing to show
  replay() { if (this.show || this.lost || this.still || !this.film?.parts().length) return this.show || null; return this.show = new Replay(this); }
  place() {
    const w = this.w, br = Math.sin(this.t * .7) * .07; w.route.lane(this.s, this.dir, this.at); w.seat(this.rider, this.s, this.dir, this.lat + (this.spin ? 0 : br), this.roll); if (this.back || this.slip) this.face(); const e = this.stand * this.stand * (3 - 2 * this.stand); { const f = w.route.lane(this.s + 16 * this.dir, this.dir, this.ahead), tn = (this.at.fx * f.fz - this.at.fz * f.fx) * -1, idle = Math.max(0, Math.sin(this.t * .23) * Math.sin(this.t * .071 + 1) - .45) * (this.t % 90 < 45 ? 1 : -1); const want = this.spin ? .5 * w.route.hand : Math.max(-.55, Math.min(.55, tn * .75 + idle)); this.look += (want - this.look) * .06; }
    // down on the drops when it goes fast or hard, as a racer does; looking round is left to the rider's own head movement below
    const eff = this.watts / this.ftp, W = this.manner ||= { i: 0 }; ways(W, this.dt || 0, this.t, { hard: this.moving ? eff : 0, v: this.v, tow: this.race ? Math.min(1, (1 - this.race.me.air) * 2.4) : 0, race: !!(this.race || this.tt), sprint: !!this.sprint, busy: this.sip >= 0 || this.waves || !!this.spin, still: true }); this.low = this.tt?.bike === 'tt' ? this.tt.low * this.tt.low * (3 - 2 * this.tt.low) : W.low; const coast = this.cadS < 12 && this.v > 5 && Math.abs(this.roll) > .25;
    this.knee = (this.knee || 0) + ((coast ? this.roll * -.17 : 0) - (this.knee || 0)) * Math.min(1, (this.dt || 0) * 4); this.surge = (this.surge || 0) + ((this.sprint ? 1 : 0) - (this.surge || 0)) * Math.min(1, (this.dt || 0) * 3);
    const hard = Math.min(1, this.watts / 300), bt = this.t * (1.7 + hard * 1.6), breath = [this.look, .03 * Math.sin(this.t * .37) + .05 * e, (.0025 + .0035 * hard) * Math.sin(bt)]; if (this.waves) { this.nod += this.dt || 0; if (this.nod > WAVE) { this.waves = false; this.nod = 0; } } this.rider.pose(this.phase, this.dist, e, this.roll, breath, this.waves ? this.nod : -1, this.sip, { low: this.low, rock: (.008 + .014 * Math.min(1.6, eff)) * (this.cadS > 12 ? 1 : 0) + (.07 + .045 * this.surge) * e, knee: this.knee, v: this.v });
    this.others?.place(); this.tandem?.place();
  }
  // point the bicycle round the half circle; the road home of a loop may lie a hand's breadth beside the road out, which is made up for slowly
  face() {
    const M = this.rider.root.matrix, e = M.elements; if (this.spin) M.multiply(ROT.makeRotationY(this.spin)); if (this.shift && this.last3) { this.slip = this.last3.clone().sub(P0.set(e[12], e[13], e[14])); this.shift = false; }
    if (this.slip) { const k = Math.exp(-(this.dt || 0) * 1.6); this.slip.multiplyScalar(k); if (this.slip.length() < .01 || this.slip.length() > 4) this.slip = null; else { e[12] += this.slip.x; e[13] += this.slip.y; e[14] += this.slip.z; } }
    (this.last3 ||= new THREE.Vector3()).set(e[12], e[13], e[14]); this.rider.root.matrixWorldNeedsUpdate = true;
  }
  camera(dt) {
    const m = this.rider.root.matrix.elements, P = new THREE.Vector3(m[12], m[13], m[14]), X = new THREE.Vector3(m[0], 0, m[2]).normalize(); const a = this.w.route.lane(this.s + this.dir * 9, this.dir, this.ahead); const F = new THREE.Vector3(-m[8], 0, -m[10]).normalize(), Fa = new THREE.Vector3(a.fx * this.dir, 0, a.fz * this.dir), pitch = -m[9]; const g = this.grade, c = this.w.camera, p = new THREE.Vector3(), l = new THREE.Vector3(); let fov = 50, stiff = 3.2; const t = this.t, tail = this.crit?.tail || 0; /* somebody on your wheel: look over their head */
    const narrow = c.aspect < 1, spin = this.spin; const mx = spin ? F.clone() : F.clone().lerp(Fa, .55).normalize();
    const back = m => { if (spin) return F.clone().multiplyScalar(-Math.min(m, 4.2)); /* nearer, as there may be a house just behind */ const R = this.w.route, a = R.lane(this.s, this.dir, {}), b = R.lane(this.s - m * this.dir / a.k, this.dir, {}), v = new THREE.Vector3(b.x - a.x, 0, b.z - a.z), l = v.length(); return l > m * .5 && l < m * 1.3 ? v.multiplyScalar(m / Math.max(l, m * .85)) : mx.clone().multiplyScalar(-m); }; // behind the rider along the road, so that the view stays out of the houses on a tight corner
    const tun = this.w.tunnels.find(q => q.inside(P, 14)), view = tun && (this.view === 'drone' || this.view === 'side' || this.view === 'front') ? 'chase' : this.view; // no room for the wide views in a tunnel
    switch (view) {
      case 'close': p.copy(P).add(back(3.1)).addScaledVector(X, -.75); p.y += 1.75 - g * 3.1 + .75 * tail; l.copy(P).addScaledVector(mx, 6); l.y += 1.0 + g * 6; fov = 46; break;
      case 'side': p.copy(P).addScaledVector(X, -4.0).addScaledVector(F, .9 + Math.sin(t * .13) * 1.2); p.y += 1.15; l.copy(P).addScaledVector(F, .35); l.y += .85; fov = 42; break;
      case 'front': p.copy(P).addScaledVector(F, 5.8).addScaledVector(X, -1.9 + Math.sin(t * .1) * .5); p.y += 1.25 + g * 4.6; l.copy(P); l.y += .95; fov = 40; break;
      case 'helmet': p.copy(P).addScaledVector(F, .48); p.y += 1.62 + Math.sin(this.phase * 2) * .006; l.copy(P).addScaledVector(mx, 16); l.y += 1.0 + g * 16; fov = 62; stiff = 14; break;
      case 'drone': { const q = t * .045; p.copy(P).addScaledVector(F, -16 * Math.cos(q)).addScaledVector(X, -19 * Math.sin(q)); p.y += 11 + 4 * Math.sin(t * .07); l.copy(P).addScaledVector(F, 4); l.y += .6; fov = 46; stiff = 1.6; break; }
      default: p.copy(P).add(back(5.4)).addScaledVector(X, -.62); p.y += 2.05 - g * 5.4 * .9 + 1.15 * tail; l.copy(P).addScaledVector(mx, 9); l.y += 1.15 + g * 9 - .25 * tail; fov = 50;
    }
    if (narrow) fov = Math.min(78, fov * 1.32); const C = this.cam; if (!C.init) { C.p.copy(p); C.l.copy(l); C.off = p.clone().sub(P); C.lo = l.clone().sub(P); C.init = true; }
    // smooth the offset from the rider, not the position, so the rider never slides away at speed
    const k = 1 - Math.exp(-dt * stiff); C.off.lerp(p.sub(P), k); C.lo.lerp(l.sub(P), k); c.position.copy(P).add(C.off); C.l.copy(P).add(C.lo); const r = this.view === 'helmet' ? 0 : .55; const gy = this.w.terrain.height(c.position.x, c.position.z) + r; if (c.position.y < gy && !tun?.inside(c.position, 3)) c.position.y = gy; if (Math.abs(c.fov - fov) > .05) { c.fov += (fov - c.fov) * Math.min(1, k * 1.5); c.updateProjectionMatrix(); } c.up.set(0, 1, 0); if (this.view === 'helmet') c.up.addScaledVector(X, this.roll * -.45).normalize(); c.lookAt(C.l); this.w.focus.copy(P); this.w.focus.y += .8;
  }
  setView(v) { if (this.view !== v) { this.view = v; this.cam.init = false; } }
  setSound(on) { if (on && !this.snd) { try { this.snd = new Sound({ british: !!this.w.route.place.left }); } catch (_) {} } else if (!on && this.snd) { this.snd.close(); this.snd = null; } }
  // what is there to hear: the bike, the trees, the sea when it is close, and riders near enough
  hear(dt) {
    const p = this.at, w = this.w, o = w.plants?.look(p.x + 14, p.z + 9), R = w.route, side = (d, m) => Math.max(-.9, Math.min(.9, (this.lat - m) * -R.hand / Math.max(1.5, Math.abs(d))));
    if ((this.shore = (this.shore || 0) - dt) < 0) { this.shore = 1; let near = 0; if (R.place.sea !== false && !R.place.river) for (const r of [40, 90, 170, 280, 420]) { for (let a = 0; a < 6.28 && !near; a += .628) if (w.terrain.height(p.x + r * Math.cos(a), p.z + r * Math.sin(a)) < .15) near = Math.max(.12, 1 - r / 460); if (near) break; } this.sea = near * Math.max(0, 1 - p.y / 120); }
    let mate = null, shelter = 0, pass = null; for (const m of this.group?.all || []) { if (!m.root.visible) continue; const d = Math.hypot(m.off, (this.lat - m.lat)), k = 1 / (1 + (d / 3.2) ** 2); if (m.off > 0) shelter = Math.max(shelter, k * 1.4); if (m.spin < 14 && (!mate || k > mate.coast)) mate = { v: m.v, coast: k, pan: side(m.off, m.lat) }; }
    for (const m of [...this.others?.all || [], ...this.tandem?.all || [], ...this.crit?.field || [], ...this.solo?.field || []]) { if (!m.on) continue; const d = Math.abs(m.s - this.s), k = 1 / (1 + (d / 5) ** 2) * Math.min(1, (this.crit || this.solo ? Math.abs(m.v - this.v) * 3 : m.v + this.v) / 14); if (k > .03 && (!pass || k > pass.gain)) pass = { gain: k, pan: -.6 * R.hand }; }
    if (this.race) shelter = (1 - this.race.me.air) * 2.4;
    this.snd.update({ v: this.v, cad: this.cadS, watts: this.watts, trees: o ? Math.min(1, o.t + .12) : 0, sea: this.sea, moving: this.moving, shelter: Math.min(1, shelter), near: mate, pass, crowd: this.crit?.heard || this.solo?.heard }, dt);
  }
  // draws one frame. The ride moves by whole screen refreshes, which is how long each picture is really on show;
  // the small difference from the clock is fed back in slowly
  frame(now) {
    if (this.lost) return; const raw = this.last ? (now - this.last) / 1000 : this.tick; this.last = now; let step = raw;
    if (raw < .25) { step = Math.max(1, Math.round(raw / this.tick)) * this.tick; this.owed += raw - step; const pay = this.owed * .03; this.owed -= pay; step += pay; } else this.owed = 0;
    const dt = this.dt = Math.min(.1, step); this.t += dt; let left = Math.min(step, 5); while (left > 1e-4) { const q = Math.min(.1, left); this.advance(q); left -= q; } this.others?.advance(dt); this.tandem?.update(dt); { const me = { s: this.s, dir: this.dir, v: this.v, x: this.lat * this.dir }; this.goats?.update(dt, me); if (this.sheep || this.cats) { const q = this.w.route.at(this.s, this.qs ||= {}), f = { fx: q.fx * this.dir, fz: q.fz * this.dir }; this.sheep?.update(dt, f); this.cats?.update(dt, f); } this.group?.update(dt, me); this.life?.update(dt); if (!this.show) { this.crit?.update(dt); this.solo?.update(dt); } } if (this.show) this.show.frame(dt); else { this.place(); this.camera(dt); } this.w.draw(this.t);
    if (this.snd && !this.show) this.hear(dt);
    if (raw < 1) this.fps += (1 / raw - this.fps) * .04;
  }
  // An even rhythm looks smoother than a higher but uneven one, so draw on every 1st, 2nd or 3rd screen refresh and
  // change that only when pictures keep arriving late.
  pace(now) {
    const gap = (now - this.was) / 1000; this.was = now;
    // how often the screen refreshes: measured on a few empty frames before the ride starts, later only ever corrected downwards
    if (gap > .004 && gap < .1) { this.gaps.push(gap); if (this.gaps.length > 60) this.gaps.shift(); this.beat++; if (this.beat === 16 || this.beat > 16 && !(this.beat & 31)) { const g = [...this.gaps].sort((a, b) => a - b), lo = g[g.length >> 2], one = g.filter(x => x > lo * .7 && x < lo * 1.4), v = one.reduce((a, b) => a + b, 0) / one.length; if (this.beat === 16 || v < this.tick * 1.1) { if (v < this.tick * .8) { this.every = 0; this.owed = 0; } this.tick = v; } } }
    if (this.beat < 16 && now - (this.began ||= now) < 700) return;
    const base = Math.max(1, Math.round(1 / 60 / this.tick)); if (this.every < base) { this.every = base; this.seen = this.late = 0; } // 60 a second is plenty
    const due = this.last ? Math.round((now - this.last) / 1000 / this.tick) : this.every; if (due < this.every) return;
    if (this.last && due < 20) { this.seen++; if (due > this.every) this.late++; }
    if (this.seen * this.every * this.tick > (this.t < 15 ? 1.5 : 3)) {
      const bad = this.late / this.seen; this.good = bad < .02 ? this.good + 1 : 0; this.seen = this.late = 0;
      if (bad > .05) {
        if (this.scale > .8) { this.scale = Math.max(.8, this.scale * .85); this.resize(); } else if ((this.every + 1) * this.tick < .052) this.every++; else if (this.scale > .6) { this.scale = Math.max(.6, this.scale * .85); this.resize(); }
      } else if (this.good > 8 && this.every > base && !this.tried) { this.tried = true; this.every--; this.good = 0; } // one try at going faster again
    }
    this.frame(now);
  }
  start() { if (this.raf) return; this.last = 0; this.was = 0; const f = n => { this.raf = requestAnimationFrame(f); this.pace(n); }; this.raf = requestAnimationFrame(f); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  // from where the profile starts: a ride that turned off another one begins at the junction
  get first() { return this.dir > 0 ? Math.max(0, (this.from || 0) - 300) : this.L; }
  get progress() { if (this.w.route.circuit) return 1 - this.toGo / this.L; const a = this.first, b = this.dir > 0 ? this.L : 0; return Math.max(0, (this.s - a) / (b - a)); }
  dispose() { if (this.still) return; this.stop(); this.group?.dispose(); this.tandem?.dispose(); this.crit?.dispose(); this.solo?.dispose(); this.setSound(false); window.removeEventListener('resize', this._rz); this.w.dispose(); this.w.renderer.dispose(); this.w.renderer.forceContextLoss(); }
}
export { KITS, QUALITY };
