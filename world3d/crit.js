// The race on a closed circuit (a ride with `circuit`): riders in small bunches who pass you and are passed again, and a crowd
// that leans on the barriers, bangs on them and cheers when anybody comes by. The barriers themselves are in course-britain.js.
import { People, read } from './life.js';
import { KITS } from './rider.js';
import { DESIGN, anyone, outfit, person, ways } from './riders.js';
import { stepSpeed } from './pace.js';
import { TEAMS as CLUBS } from './race.js';
import { Cheers } from './cheers.js';
import { Placards, firstName, CARDS, SHEETS } from './placards.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pick = a => a[Math.floor(Math.random() * a.length)], G = 9.81;
// bunches of riders: how many in each, by picture setting
const BUNCHES = { basic: [2], low: [2, 1], medium: [3, 2], high: [3, 2, 2], ultra: [4, 3, 2] };

export class Crit {
  static async load(ride, { sex, others, name, race }) {
    const c = new Crit(); c.t = 0; c.r = ride; c.w = ride.w; c.field = []; c.packs = []; c.heard = { gain: 0, bang: 0, pan: 0 }; c.cheers = new Cheers();
    c.tail = 0; if (race) { // everybody in it, in the colours of their club; how they ride is race.js
      c.race = race; ride.lat = race.me.lat; for (const o of race.riders) { if (o.me) continue; const m = await ride.w.addRider(o.sex, { ...outfit(race.seed + o.i, { jersey: o.jersey, accent: o.accent, third: o.look[1], design: DESIGN[o.look[0]], bib: o.look[0].length % 2 === 0 }), name: o.club, no: o.no, who: person(race.seed + o.i, o.sex, o.mass / race.me.mass) });
        Object.assign(m, { on: true, o, ph: o.i * 1.7, dist: 0, roll: 0, v: 0, spin: 0, cad: 86 + o.i * 5 % 13, stand: 0, i: o.i, s: 0, lat: o.lat }); m.detail(1); c.field.push(m); }
    } else if (others) {
      const seed = Math.floor(Math.random() * 1e6), first = seed % CLUBS.length, free = Array.from({ length: 88 }, (_, k) => k + 11).filter(k => k !== ride.no).sort(() => Math.random() - .5); let i = 0; for (const [k, n] of BUNCHES[ride.quality].entries()) {
        const p = { rel: [5, -7, 60][k] ?? 0, up: k !== 1, k: [1.05, .97, .92][k], wait: 6 + k * 9, all: [], kick: 0 }; c.packs.push(p);
        for (let j = 0; j < n; j++, i++) { const club = i === 3, low = ride.w.q.level === 0, him = !low && i % 3 === 1 ? (sex === 'male' ? 'female' : 'male') : sex, one = CLUBS[(first + i) % CLUBS.length], m = await ride.w.addRider(him, { ...(club ? { ...anyone(seed + i, him), ...KITS.club, plain: 1 } : { ...outfit(seed + i, { jersey: one[1], accent: one[2], third: one[3][1], design: DESIGN[one[3][0]] }), name: one[0], who: person(seed + i, him) }), no: free.pop() });
          Object.assign(m, { on: true, off: -j * (j % 2 ? 1.5 : 1.9) - (j > 1 ? 1 : 0), line: j % 2 ? -.95 : -1.75, lat: -1.4, ph: i * 1.7, dist: 0, roll: 0, v: 0, cad: 84 + i * 5 % 13, stand: 0, look: 0, i, s: 0 }); m.detail(1); p.all.push(m); c.field.push(m); }
      }
    }
    c.crowd = await Crowd.load(ride.w, firstName(name)).catch(e => (console.warn('crowd', e), null)); c.place(0); return c;
  }
  // Each bunch rides at about your own power, a little more or less, so that it comes past, gets away, tires and comes back
  // to you. Who stands still sees them come round lap after lap
  update(dt) {
    if (this.race) return this.follow(dt); const r = this.r, R = this.w.route, L = R.length, a = this.a ||= {}, b = this.b ||= {}; this.t = (this.t || 0) + dt; const begun = this.begun ||= r.moving && r.v > .3 || r.dist > 5; this.ref = (this.ref ?? Math.max(110, r.watts || r.ftp * .7)) + (clamp(r.watts, 110, 420) - (this.ref ?? 150)) * Math.min(1, dt * .12);
    for (const p of this.packs) {
      if (begun) {
        const me = r.v < 2.2, base = me ? r.ftp * .85 : this.ref; p.wait -= dt; if (p.rel > 75) p.up = false; if (p.rel < -55) p.up = true; if (p.wait < 0) { p.wait = 14 + Math.random() * 25; p.kick = Math.random() < .5 ? .12 : -.06; }
        const far = clamp(Math.abs(p.rel) / 160, 0, 1), k = me ? 1 : p.up ? 1.10 + .35 * far + p.kick : .88 - .30 * far + p.kick * .5, s = r.s + p.rel, q = R.lane(s, 1, a), x = q.fx, z = q.fz, g = q.grade; p.v = stepSpeed(p.v ?? r.v, base * k, g, r.mass, dt); let top = 30; for (let u = 6; u < 40; u += 6) { const e = R.lane(s + u, 1, b), f = R.lane(s + u - 6, 1, this.c ||= {}), bend = Math.abs(f.fx * e.fz - f.fz * e.fx) / 6; top = Math.min(top, Math.sqrt(7 / Math.max(bend, .004) + 6 * (u - 6))); } p.v = Math.min(p.v, top);
        if (!me && Math.abs(p.rel) > 40) p.v = Math.max(p.v, Math.min(r.v * .7, top)); p.rel += (p.v - r.v) * dt; if (p.rel > L * .5) p.rel -= L; else if (p.rel < -L * .5) p.rel += L;
      } else p.v = 0;
    }
    // bunches that meet go by one another instead of through: the faster one waits behind, or both share the road
    for (const [i, p] of this.packs.entries()) for (const q of this.packs.slice(i + 1)) { const d = q.rel - p.rel, room = 8.5; if (Math.abs(d) < room && p.v) { const push = (room - Math.abs(d)) * .22 * dt * Math.min(1, p.v / 3) * (d < 0 ? -1 : 1); p.rel -= push; q.rel += push; } }
    this.place(dt); this.crowd?.update(dt, r, this); this.listen(dt); this.w.course?.lap((r.laps || 0) + 1, r.times?.length ? stamp(r.times[r.times.length - 1]) : '');
  }
  // the race: everybody where race.js has them
  follow(dt) {
    const r = this.r, q = this.race, L = this.w.route.length; this.t += dt; this.packs = q.groups.filter(g => g.some(o => !o.me)).map(g => ({ rel: g[0].s - q.me.s, v: g[0].v })); this.place(dt); this.crowd?.update(dt, r, this); this.listen(dt); const zero = q.warm ? 1 : 0, n = Math.floor(q.top.s / L);
    if (q.phase === 'end') this.w.course?.lap('0', 'FINISHED', 'TO GO'); else if (q.final) this.w.course?.lap(Math.max(1, q.final - n), q.final - n <= 1 ? 'LAST LAP' : 'NEARLY THERE', 'TO GO'); else this.w.course?.lap(Math.max(1, n + 1 - zero), q.lapTime ? stamp(q.lapTime) : '');
  }
  // the finish once more (replay.js): everybody where the film has them, and the crowd for those who come by
  again(dt, show) { this.show = show; this.t += dt; this.placeRace(dt); this.show = null; }
  applaud(dt, packs) { this.packs = packs; this.crowd?.update(dt, this.r, this); this.listen(dt); }
  placeRace(dt) {
    const r = this.r, R = this.w.route, a = this.a ||= {}, b = this.b ||= {}, low = r.w.q.level === 0, cam = r.w.camera.position, off = this.race.off ?? r.s - this.race.me.s, show = this.show, here = show ? show.here : r.s; let tail = 0;
    for (const m of this.field) {
      const o = show ? show.of(m.o) : m.o, s = o.s + off, rel = s - here, d = Math.abs(rel - R.length * Math.round(rel / R.length)); m.s = s; m.v = this.r.moving ? o.v : 0; m.dist += m.v * dt; m.lat = o.lat; if (rel < -.8 && rel > -8.5 && Math.abs(o.lat - r.lat) < 1.6) tail = 1;
      m.root.visible = d < (low ? 240 : 400); m.root.userData.vis = undefined; if (!m.root.visible) continue;
      const p = R.lane(s, 1, a), x = p.fx, z = p.fz, gr = p.grade, f = R.lane(s + 6, 1, b), k = (x * f.fz - z * f.fx) / 6, lean = clamp(-Math.atan(m.v * m.v * k / G), -.62, .62) * .9, hard = o.p / o.ftp, spent = clamp((.32 - o.f) / .25, 0, 1);
      // what gives them away: out of the saddle when they go, and when the tank runs low the shoulders rock and the pedals turn heavily
      const easy = o.p < 25 || m.v < .8, cad = easy ? 0 : clamp(m.v * 9.2 + hard * 7 - spent * 14, 56, o.state === 'sprint' ? 122 : m.cad + 12); m.spin += (cad - m.spin) * Math.min(1, dt * 2.5); m.ph += m.spin / 60 * 6.283 * dt; const up = !easy && m.v > 1.5 && (hard > 1.75 || gr > .045 && hard > 1.05 && Math.sin(this.t * .2 + m.i * 2.7) > .1 || spent > .5 && gr > .03 && Math.sin(this.t * .5 + m.i) > .2) ? 1 : 0;
      m.stand += (up - m.stand) * Math.min(1, dt * 2.4); m.roll += (lean - m.roll) * Math.min(1, dt * 7 || 1); const es = m.stand * m.stand * (3 - 2 * m.stand);
      m.root.userData.cast = d < 26; r.w.seat(m, s, 1, m.lat, m.roll); const e = m.root.matrix.elements, near = Math.hypot(e[12] - cam.x, e[14] - cam.z) * (show ? show.zoom : 1); m.detail(near < (low ? 3.5 : m.l === 0 ? 8 : 7) ? 0 : d < (low ? 0 : 45) ? 1 : 2); if (this.t > 1 && near < 1.25 && cam.y < e[13] + 2.3) { m.root.visible = false; continue; } // never with the camera in somebody's back
      const sprint = o.state === 'sprint' || o.state === 'attack' && hard > 1.4, w = ways(m, dt, this.t, { hard, v: m.v, tow: clamp((1 - (o.air ?? 1)) * 2.4, 0, 1), race: true, sprint, bend: lean, still: sprint || m.stand > .5 });
      m.pose(m.ph, m.dist, es, m.roll, [w.head, .10 * spent + .05 * Math.sin(m.ph * 2) * m.stand - .06 * w.low * (1 - spent), (.004 + .004 * Math.min(1.5, hard)) * Math.sin(this.t * (2.4 + 2.2 * Math.min(1.6, hard)) + m.i)], -1, -1, { low: w.low, rock: .010 + .012 * Math.min(1.5, hard) + .045 * spent + (sprint ? .115 : .075) * es, knee: easy && Math.abs(lean) > .25 ? lean * -.16 : 0, v: m.v });
    }
    this.tail += (tail - this.tail) * Math.min(1, dt * 1.2 || 1);
  }
  place(dt = 0) {
    if (this.race) return this.placeRace(dt);
    const r = this.r, R = this.w.route, a = this.a ||= {}, b = this.b ||= {}, low = r.w.q.level === 0;
    for (const p of this.packs) for (const m of p.all) {
      const off = m.off * (1 + clamp((p.v || 0) - 8, 0, 8) * .03) + Math.sin(this.t * .23 + m.i * 2.1) * .35 * (this.begun ? 1 : 0), s = r.s + p.rel + off; m.s = s; m.v = p.v || 0; m.dist += m.v * dt; const d = Math.abs(p.rel + off), q = R.lane(s, 1, a), x = q.fx, z = q.fz, gr = q.grade, f = R.lane(s + 6, 1, b), k = (x * f.fz - z * f.fx) / 6;
      m.root.visible = d < (low ? 240 : 400); m.root.userData.vis = undefined; if (!m.root.visible) continue;
      const want = m.line + Math.sin(this.t * .31 + m.i * 1.9) * .12, lean = clamp(-Math.atan(m.v * m.v * k / G), -.62, .62) * .9, easy = m.v < 1 || gr < -.045 && m.v > 11; m.lat += (want - m.lat) * Math.min(1, dt * .8); if (!dt) m.lat = want; m.spin = (m.spin ?? 0) + ((easy ? 0 : clamp(m.v * 10.5, 58, m.cad + 6)) - (m.spin ?? 0)) * Math.min(1, dt * 2); m.ph += m.spin / 60 * 6.283 * dt;
      const home = R.length - R.lap(s), up = m.v > 1.5 && (gr > .05 && Math.sin(this.t * .2 + m.i * 2.7) > .3 || home < 130 && p.up && m.i % 2 === 0) ? 1 : 0; m.stand += (up - m.stand) * Math.min(1, dt * 1.8); m.roll += (lean - m.roll) * Math.min(1, dt * 4 || 1); const es = m.stand * m.stand * (3 - 2 * m.stand);
      m.root.userData.cast = d < 26; m.detail(!low && d < 5 ? 0 : d < (low ? 0 : 45) ? 1 : 2); r.w.seat(m, s, 1, m.lat, m.roll); const w = ways(m, dt, this.t || 0, { hard: .8 + p.kick, v: m.v, tow: m.off < -1 ? .6 : 0, race: true, bend: lean, still: m.stand > .5 }); m.pose(m.ph, m.dist, es, m.roll, [w.head, -.05 * w.low, .004 * Math.sin((this.t || 0) * 3 + m.i)], -1, -1, { low: w.low, rock: .016 + .075 * es, knee: easy && Math.abs(lean) > .25 ? lean * -.16 : 0, v: m.v });
    }
  }
  // how loud the crowd is where you are, and on which side: it swells as you come up to it and fades once you are past
  listen(dt) {
    const r = this.r, R = this.w.route, L = R.length, s = R.lap(r.s), h = this.heard; let gain = 0, bang = 0, left = 0, right = 0; for (const z of this.w.course?.zones || []) { const off = v => v < z.a ? z.a - v : v > z.b ? v - z.b : 0, d = Math.min(off(s), off(s - L), off(s + L)); const k = z.loud / (1 + (d / 17) ** 2); if (k > gain) gain = k; const q = z.loud * z.hit / (1 + (d / 13) ** 2); if (q > bang) bang = q; if (z.side > 0) right = Math.max(right, k); else left = Math.max(left, k); }
    const keen = r.moving || r.v > 1 ? 1 : .45, e = Math.min(1, dt * 1.6); h.gain += (gain * keen - h.gain) * e; h.bang += (bang * keen - h.bang) * e; h.pan += (clamp((right - left) * 1.1, -.6, .6) - h.pan) * e;
    this.cheers.update(r.snd, h.gain, h.pan, dt);
  }
  dispose() { for (const m of this.field) m.root.removeFromParent(); this.field = []; }
}
export const stamp = t => { const q = Math.max(0, Math.round(t * 10)); return Math.floor(q / 600) + ':' + String(Math.floor(q % 600 / 10)).padStart(2, '0') + '.' + q % 10; };

// ---- the crowd: the people of life.js in the poses of data/cheer*.bin (made by people.py), two and two: hands apart and
// together, arms up, a fist in the air, on the barrier and off it, leaning on it, filming
const POSE = { clap: 0, up: 2, fist: 4, bang: 6, lean: 8, film: 10 }, RATE = { clap: 3.3, up: 1.5, fist: 1.5, bang: 2.5, lean: .12, film: .2 };
const TALL = [1.85, 1.72, 1.67, 1.61, 1.76, 1.64].map(h => h / 1.84); // the six figures, against the one the poses were made for
const CROWDED = { basic: 34, low: 64, medium: 170, high: 300, ultra: 420 };
export class Crowd extends People {
  static async load(w, name) {
    const p = new Crowd(), low = w.q.level === 0, max = CROWDED[Object.keys(CROWDED)[w.q.lite ? 0 : w.q.level + 1]]; p.w = w; p.max = max; p.reach = low ? 90 : 190; const [far, fine] = await Promise.all([read('cheer.bin'), low ? null : read('cheer-fine.bin')]); p.who = far.who;
    p.sets = (low ? [far.lod[0], far.lod[1]] : [fine.lod[0], far.lod[0], far.lod[1]]).map((l, i) => p.set(l, (low ? [20, max] : [w.q.level > 1 ? 10 : 6, 34, max])[i])); p.step = low ? [26, 1e9] : [w.q.level > 1 ? 11 : 7, 28, 1e9]; p.tris = far.lod[1].t;
    p.all = (w.course?.folk || []).map(f => { const m = p.dress({ ...f }); if (f.vest) { if (m.who === 2) m.who = 3; m.top = [.62, .80, .03]; m.d = .1; m.hat = false; m.bag = false; } const u = Math.random(); m.act = f.act || (f.hit && u < f.hit * .62 ? 'bang' : pick(['clap', 'clap', 'clap', 'up', 'fist', 'film'])); m.rest = f.hit !== undefined && f.row === 0 && Math.random() < .6 ? 'lean' : 'clap'; if (m.act === 'watch') { m.act = m.rest = 'film'; m.still = 1; } m.hot = 0; m.go = Math.random(); m.pace = .85 + Math.random() * .35; m.ph = Math.random() * 9; m.near = 40 + Math.random() * 45; return m; }); p.signs(name); return p;
  }
  // who holds up a sign: one in nine, more on the climbs; and two and two in the back row with a sheet between them
  signs(name) {
    const R = this.w.route, q = {}; this.cards = new Placards(this.w, name, 70); let k = Math.floor(Math.random() * CARDS), n = Math.floor(Math.random() * SHEETS), last = -99, prev = null;
    for (const m of this.all) {
      if (m.vest || m.still) { prev = null; continue; } const hill = R.at(m.s, q).grade > .02; if (m.row === 1 && prev?.row === 1 && !prev.card && !prev.pole && Math.abs(m.s - last) > (hill ? 26 : 45)) { const d = Math.hypot(m.x - prev.x, m.z - prev.z); if (d > 1.3 && d < 3) { m.pole = prev.pole = { a: prev, b: m, kind: CARDS + n++ % SHEETS, seen: 0 }; m.hat = prev.hat = false; last = m.s; } }
      if (!m.pole && m.hit !== undefined && Math.random() < (hill ? .2 : .11)) { m.card = 1 + k++ % CARDS; m.act = m.rest = 'up'; m.hat = false; } prev = m;
    }
  }
  update(dt, me, crit) {
    const p = this.w.focus, R = this.w.route, L = R.length; this.t = (this.t || 0) + dt; const s0 = R.lap(me.s), h = this.h ||= {}; R.at(me.s, h); const ahead = (m, s) => { let d = m.s - s; d -= L * Math.round(d / L); return d; }, on = me.v > .8;
    if ((this.scan = (this.scan ?? 0) - dt) <= 0) { this.scan = .5; this.close = this.all.filter(m => Math.hypot(m.x - p.x, m.z - p.z) < this.reach + 15); }
    const packs = crit.packs.filter(q => q.v > 1).map(q => R.lap(me.s + q.rel)), show = []; let bang = 0;
    for (const m of this.close) {
      const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d > this.reach || d > 25 && dx * h.fx + dz * h.fz < -20 && me.view !== 'front' && me.view !== 'drone') continue;
      let hot = 0; for (const s of on ? [s0, ...packs] : packs) { const a = ahead(m, s); if (a > -16 && a < m.near) hot = 1; } if (m.still) hot = 0; m.hot = clamp(m.hot + (hot ? 2.6 : -.8) * dt * m.pace, 0, 1); if (m.hot > .5 && m.act === 'bang' && d < 60) bang = Math.max(bang, m.hot); show.push([d, m, dx, dz]);
    }
    const c = this.w.course; if (c) c.bang.value += (bang - c.bang.value) * Math.min(1, dt * 3); show.sort((a, b) => a[0] - b[0]); const at = this.sets.map(() => 0); this.cards.begin();
    for (const [d, m, dx, dz] of show) {
      let k = this.step.findIndex(v => d < v || v === 0); if (k < 0) k = this.sets.length - 1; while (k < this.sets.length - 1 && at[k] >= this.sets[k].MAX) k++; const S = this.sets[k], i = at[k]; if (i >= S.MAX) continue; at[k]++;
      let yaw = 0; if (d < 45) { yaw = Math.atan2(m.fx * -dz - m.fz * -dx, m.fx * -dx + m.fz * -dz); yaw = m.hold || Math.abs(yaw) > 2 ? 0 : clamp(yaw, -1.15, 1.15); } m.yaw += (yaw - m.yaw) * Math.min(1, dt * 3.5);
      // from what they do while they wait to what they do now, by way of the first of its two poses; then to and fro between them
      const act = POSE[m.act], rest = POSE[m.rest]; let a, b, t; if (m.hot <= 0) { a = rest; b = rest + 1; t = m.rest === 'clap' ? (Math.sin(this.t * .4 + m.ph * 7) > .3 ? this.beat(m, 'clap') : .85) : .5 + .5 * Math.sin(this.t * RATE[m.rest] * 6 + m.ph); m.o = t; } else if (m.hot < .4) { a = rest + (m.o > .5 ? 1 : 0); b = act; t = m.hot / .4; t *= t * (3 - 2 * t); } else { a = act; b = act + 1; t = this.beat(m, m.act) * Math.min(1, (m.hot - .4) * 6); }
      let fx = m.fx, fz = m.fz; if (m.card || m.pole) { const c = TALL[m.who] * m.size, sway = Math.sin(this.t * 2.3 * m.pace + m.ph) * (.4 + .6 * m.hot); if (m.card) { a = 2; b = 3; t = .12 + .1 * sway; const w = clamp(m.yaw, -.7, .7) * .8, C = Math.cos(w), Q = Math.sin(w); [fx, fz] = [fx * C - fz * Q, fx * Q + fz * C]; m.up = m.hot > .5 ? .05 * Math.abs(Math.sin(this.t * 4.4 * m.pace + m.ph)) : 0; this.cards.put(m.x + fx * .215 * c, m.y + m.up + 1.97 * c, m.z + fz * .215 * c, sway * .07 + (m.d - .5) * .12, fx, fz, m.card - 1, m.d); }
        else { a = 4; b = 5; t = 0; const o = m.pole; if (o.seen !== this.t) { o.seen = this.t; const { a: u, b: v } = o, hand = e => { const q = TALL[e.who] * e.size; return [e.x - e.fz * .24 * q + e.fx * .17 * q, e.y, e.z + e.fx * .24 * q + e.fz * .17 * q]; }, g = hand(u), h = hand(v), l = Math.hypot(g[0] - h[0], g[2] - h[2]); let nx = -(h[2] - g[2]) / l, nz = (h[0] - g[0]) / l; if (nx * u.fx + nz * u.fz < 0) { nx = -nx; nz = -nz; } this.cards.put((g[0] + h[0]) / 2, (g[1] + h[1]) / 2 + 2.02, (g[2] + h[2]) / 2, sway * .02, nx, nz, o.kind, m.d, l + .06); } } }
      const A = S.g.attributes, hop = m.card ? m.up : m.pole ? 0 : m.act === 'up' && m.hot > .6 && m.d > .5 ? .07 * Math.abs(Math.sin(this.t * 5.2 * m.pace + m.ph)) : 0; A.iPos.setXYZW(i, m.x, m.y + hop, m.z, m.size); A.iTurn.setXYZW(i, fx, fz, m.card ? m.yaw * .3 : m.yaw, m.d); A.iAnim.setXYZW(i, a, b, t, m.who + (m.hat ? 8 : 0) + (m.bag ? 16 : 0)); A.iTop.setXYZW(i, ...m.top, m.skin); A.iLow.setXYZW(i, ...m.low, m.hair);
    }
    this.cards.end(); this.sets.forEach((S, k) => { S.o.visible = at[k] > 0; S.o.userData.vis = undefined; if (at[k] || S.g.instanceCount) { S.g.instanceCount = at[k]; for (const n in S.g.attributes) { const q = S.g.attributes[n]; q.clearUpdateRanges(); q.addUpdateRange(0, at[k] * 4); q.needsUpdate = true; } } });
  }
  // nobody keeps perfect time: each has a rhythm of their own that drifts
  beat(m, act) { const x = this.t * RATE[act] * m.pace * 6.283 + m.ph + .8 * Math.sin(this.t * .9 + m.ph * 3), s = .5 + .5 * Math.sin(x); return act === 'bang' || act === 'clap' ? 1 - (1 - s) ** 2.2 : s; }
}
