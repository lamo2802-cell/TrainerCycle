// The crit race: you against computer riders who tire as you do. No 3D code here: crit.js draws the riders, world-race.js
// shows the numbers, and tools can run a thousand races without a picture.
//
// Everybody plays by the same rules. A rider has a threshold power and a tank above it (W'), in joules: over threshold it
// drains, under it it fills again, slower the fuller it is. Sitting on a wheel saves wind. A computer rider whose tank is
// empty cannot follow, whatever they want. What they want is drawn afresh for every race: who comes, how good a day they
// have, what they are planning, and how much the bunch cares about chasing. They never look at your watts or your tank,
// only at what they could see from the saddle.
import { stepSpeed, wattsFor } from './pace.js';
import { circuit } from './circuits.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const WHEEL = 1.95, REACH = 12, SPLIT = 14; // metres: from wheel to wheel when sitting tight, how far shelter reaches, and the hole that makes two groups of one
export const EMPTY = .04, LEVELS = { easy: .85, club: .94, hard: 1.02 };
const MAX_LINE = 1.7, MIN_LINE = -1.6; // how far to the kerb and to the other side they ride

// ftp, tank, sprint: against yours. pull: how hard they ride at the front, turn: for how many seconds. go: how often they
// attack, follow: how readily they go with others, chase: how much they do to bring somebody back, jump: metres from the line
export const STYLES = {
  sprinter: { name: 'Sprinter', ftp: .97, tank: 1.3, sprint: 4.5, mass: 1.05, pull: .80, turn: 14, go: .15, hill: .3, follow: .45, chase: .75, jump: [130, 230] },
  attacker: { name: 'Attacker', ftp: .985, tank: 1.2, sprint: 3.4, mass: .98, pull: .90, turn: 18, go: 2.0, hill: 1.4, follow: .75, chase: .5, jump: [220, 480] },
  diesel: { name: 'Diesel', ftp: 1.065, tank: .85, sprint: 2.7, mass: 1.03, pull: 1.0, turn: 45, go: .3, hill: .6, follow: .35, chase: 1.0, jump: [350, 900] },
  wheelsucker: { name: 'Wheelsucker', ftp: .975, tank: 1.05, sprint: 3.9, mass: 1.0, pull: .62, turn: 5, go: .1, hill: .5, follow: .9, chase: .1, jump: [140, 280] },
  climber: { name: 'Climber', ftp: 1.0, tank: .95, sprint: 3.1, mass: .93, pull: .88, turn: 18, go: .8, hill: 5, follow: .6, chase: .6, jump: [300, 1500] },
  gambler: { name: 'Gambler', ftp: 1.0, tank: 1.1, sprint: 3.5, mass: 1.0, pull: .84, turn: 15, go: .5, hill: 1, follow: .7, chase: .45, jump: [180, 700] },
};
// made-up clubs, and first names
const CLUBS = [['Soggy Chamois RT', [.72, .50, .06], [.03, .03, .04]], ['Punctured Egos CC', [.62, .06, .05], [.82, .82, .80]], ['Café Stop Velo', [.045, .20, .46], [.82, .82, .80]], ['Second Breakfast CC', [.75, .26, .04], [.03, .03, .04]], ['Team Marginal Losses', [.45, .10, .32], [.82, .82, .80]], ['Chain Reaction Wheelers', [.06, .34, .38], [.82, .82, .80]], ['Slow Lane Racing', [.02, .02, .025], [.75, .62, .10]], ['Tailwind Truthers', [.70, .70, .68], [.05, .12, .40]], ['The Late Brakers', [.22, .40, .05], [.03, .03, .04]], ['Flat White Racing', [.36, .20, .09], [.82, .82, .80]], ['Pain Au Chocolat RC', [.80, .32, .42], [.05, .05, .06]], ['Bonk & Sons', [.03, .16, .08], [.75, .62, .10]], ['Granny Gear Gang', [.28, .13, .52], [.72, .70, .20]], ['One More Lap CC', [.10, .50, .72], [.03, .03, .04]], ['Legs Like Jelly', [.55, .03, .10], [.10, .30, .55]], ['Hi-Vis Heroes', [.62, .72, .04], [.30, .32, .34]]];
// what the club jerseys look like (DESIGN in riders.js), in the order of the clubs, and their third colour
const LOOKS = [['hoops', [.03, .03, .04]], ['sash', [.03, .03, .04]], ['halves', [.72, .50, .06]], ['chevrons', [.82, .82, .80]], ['shards', [.10, .30, .55]], ['quarters', [.03, .03, .04]], ['pinstripe', [.75, .62, .10]], ['centre', [.62, .06, .05]], ['fade', [.82, .82, .80]], ['sleeves', [.75, .62, .10]], ['chequer', [.82, .82, .80]], ['sash', [.82, .82, .80]], ['hoops', [.72, .70, .20]], ['fade', [.82, .82, .80]], ['halves', [.82, .82, .80]], ['chequer', [.82, .82, .80]]];
export const TEAMS = CLUBS.map((c, i) => [...c, LOOKS[i]]);
export const NAMES = { m: ['Dan', 'Ollie', 'Kev', 'Josh', 'Craig', 'Tom', 'Liam', 'Nige', 'Callum', 'Baz', 'Hamish', 'Raj', 'Gaz', 'Pete', 'Theo', 'Femi'], f: ['Priya', 'Beth', 'Jess', 'Carys', 'Holly', 'Sam', 'Megan', 'Zoe', 'Freya', 'Nat', 'Amara', 'Steph'] };

const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Race {
  // route: length and lane(). level: easy, club or hard. minutes, then two more laps. warm: a neutral lap first. name: yours,
  // so that nobody else has it. seed: the same one gives the same field and the same plans
  constructor({ route, ftp = 200, tank = 0, mass = 84, level = 'club', minutes = 20, laps = 2, warm = false, name = '', seed = Math.random() * 2 ** 31 | 0, rivals = 0, avoid = [] }) {
    const r = this.rnd = seeded(seed); this.seed = seed; this.L = route.length; this.level = level; this.ftp = ftp; this.minutes = minutes; this.extra = laps; this.warm = warm; this.t = 0; this.clock = 0; this.phase = 'line'; this.toGo = null; this.final = null; this.events = []; this.log = []; this.moves = []; this.primes = []; this.calm = 0; this.thinkAt = 0; this.logAt = 0;
    const n = this.N = Math.round(this.L / 4), q = {}; this.g = new Float32Array(n); this.k = new Float32Array(n); for (let i = 0; i < n; i++) { route.lane((i + .5) * this.L / n, 1, q); this.g[i] = q.grade; this.k[i] = q.k; }
    this.hills = []; for (let i = 0; i < n; i++) { const up = this.g[i] > .034, h = this.hills[this.hills.length - 1], s = (i + .5) * this.L / n; if (up) { if (h && s - h[1] < 45) h[1] = s; else this.hills.push([s, s]); } } this.hills = this.hills.filter(h => h[1] - h[0] > 70);
    const C = this.course = circuit(route.ride?.id), flat = !this.hills.length && !!C.hard; if (flat) this.hills = C.hard; // on the flat it gets hard out of the slow corners
    // the day: how lively, how hard the bunch rides, and how much it cares when somebody is away
    this.day = { lively: lerp(.55, 1.7, r()), tempo: lerp(.80, .98, r()), chase: lerp(.55, 1.35, r()), nerves: r(), split: r(), shrug: lerp(.05, .5, r()), company: lerp(.45, .92, r()) };
    // some days somebody strong rides so hard up a climb that the bunch comes apart: when, as a part of the race. Often never, at most three times
    this.drives = Array.from({ length: Math.floor(this.day.split * 3.3 + r() * .7) }, () => lerp(.12, .95, r())).sort((a, b) => a - b);
    rivals ||= 10 + Math.floor(r() * 6); // ten to fifteen of them, as it falls
    const T = tank > 0 ? tank : clamp(ftp * 78, 7000, 24000); this.me = { me: true, i: 0, name: name || 'You', ftp, W: T, w: T, mass, s: 0, v: 0, lat: .5, line: .5, p: 0, state: 'sit', air: 1, need: 0, plan: [] }; this.riders = [this.me];
    // who comes: always a sprinter or a wheelsucker and somebody who attacks, the rest by chance, no style more than a few times
    const keys = Object.keys(STYLES).filter(k => !flat || k !== 'climber'), cast = [r() < .6 ? 'sprinter' : 'wheelsucker', r() < .6 ? 'attacker' : r() < .5 && !flat ? 'climber' : 'gambler']; while (cast.length < rivals) { const k = keys[Math.floor(r() * keys.length)]; if (cast.filter(c => c === k).length < Math.ceil(rivals / 6) + 1) cast.push(k); } this.mix(cast);
    const clubs = this.mix(CLUBS.slice()), men = this.mix(NAMES.m.slice()), women = this.mix(NAMES.f.slice()), own = name.toLowerCase(), numbers = this.mix(Array.from({ length: 88 }, (_, i) => i + 11)); this.me.no = numbers.pop();
    const pair = r() < .5 ? [0, 1] : null; // in half of the races two of them ride for the same club, and work for each other
    cast.forEach((key, j) => {
      const S = STYLES[key], sex = r() < .3 ? 'female' : 'male', list = (sex === 'female' ? women : men), at = list.findIndex(x => x.toLowerCase() !== own && !avoid.includes(x)), nick = list.splice(Math.max(0, at), 1)[0], club = clubs[pair && j === 1 ? 0 : j], form = 1 + (r() + r() - 1) * .055, m = mass * S.mass * lerp(.96, 1.04, r());
      const o = { i: j + 1, key, S, name: nick, sex, no: numbers.pop(), club: club[0], jersey: club[1], accent: club[2], look: LOOKS[CLUBS.indexOf(club)], team: pair && j < 2 ? 1 : 0, form, ftp: ftp * LEVELS[level] * S.ftp * form, mass: m, s: 0, v: 0, lat: 0, line: .5, p: 0, state: 'sit', air: 1, phase: r() * 9, gap: lerp(0, .7, r()), will: lerp(.75, 1.25, r()), jump: lerp(S.jump[0], S.jump[1], r() ** 1.3), plan: [], rest: 0, until: 0, turn: 0, up: r() * 6 };
      o.W = o.w = T * LEVELS[level] * S.tank * lerp(.88, 1.12, r()); o.max = o.ftp * S.sprint * lerp(.92, 1.08, r());
      // moves thought up beforehand: when, and where on the lap. Most have one or two, some none at all
      for (let k = Math.round(S.go * lerp(.4, 1.6, r()) * this.day.lively); k > 0 && o.plan.length < 5; k--) o.plan.push({ at: lerp(.05, .96, r()), where: r() < clamp(S.hill * .25, .1, .85) ? 'hill' : r() < .5 ? 'any' : 'after' });
      o.plan.sort((a, b) => a.at - b.at); this.riders.push(o);
    });
    // on the line: two rows, you in the second one or the first, just as it falls
    const grid = this.mix(this.riders.slice()); grid.forEach((o, i) => { o.s = -Math.floor(i / 2) * 2.1; o.lat = o.line = i % 2 ? 1.25 : -.35; }); this.shift = this.me.s; for (const o of this.riders) { o.s -= this.shift; o.stat = { front: 0, sit: 0, kj: 0, hard: 0, goes: 0, best: 0, low: 1, moved: 0 }; o.f = 1; o.hi = 1; o.burnt = 0; o.done = null; o.laps = 0; o.lapAt = 0; }
    for (let k = Math.floor(r() * 2.6), l = 1; k > 0; k--) { l += 1 + Math.floor(r() * 2); this.primes.push({ lap: l + (warm ? 1 : 0), by: null }); } this.order();
  }
  mix(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  grade(s) { const u = ((s / this.L) % 1 + 1) % 1 * this.N; return this.g[Math.min(this.N - 1, Math.floor(u))]; }
  bend(s) { const u = ((s / this.L) % 1 + 1) % 1 * this.N; return this.k[Math.min(this.N - 1, Math.floor(u))]; }
  hill(s) { const m = ((s % this.L) + this.L) % this.L; return this.hills.find(h => m >= h[0] - 25 && m < h[1] - 40) || null; }
  say(kind, who, o = {}) { this.events.push({ kind, who, t: this.clock, ...o }); }
  // how far the race is, 0 to 1. Before the last laps are known it goes by the clock
  get gone() { const lap = this.lapTime || 260; if (this.final) return clamp(1 - (this.final * this.L - this.top.s) / this.L * lap / (this.minutes * 60 + (this.extra + .5) * lap), 0, 1); return clamp(this.clock / (this.minutes * 60 + (this.extra + .5) * lap), 0, .97); }
  get racing() { return this.phase === 'race' || this.phase === 'end'; }
  left(o) { return this.final ? this.final * this.L - o.s : Infinity; } // metres to the finish, once anybody knows

  // everybody in the order they are on the road, and the groups they ride in
  order() {
    const a = this.sorted ||= this.riders.slice(); a.sort((x, y) => y.s - x.s); this.groups = []; let g = null; for (const o of a) { if (!g || g[g.length - 1].s - o.s > SPLIT) this.groups.push(g = []); o.g = this.groups.length - 1; o.at = g.length; g.push(o); }
    this.top = a[0]; a.forEach((o, i) => { o.pos = i + 1; }); return a;
  }
  // how much wind somebody at this place feels: the wheel in front gives most, a second one a little more
  wind(o) {
    let a = 1, one = 0; for (const x of this.riders) { if (x === o || x.gone) continue; let d = x.s - o.s; d -= this.L * Math.round(d / this.L); if (d < .9 || d > REACH + 6) continue; const side = x.lat - o.lat, k = .36 * Math.exp(-Math.max(0, d - WHEEL - .3) / 4.2) * Math.exp(-((side / .85) ** 2)); if (k > one) one = k; a *= 1 - k * .62; } return clamp(Math.min(a, 1 - one), .52, 1);
  }
  // what they have to spend: the sprint is only there while the tank is
  able(o) { if (o.blown) return o.ftp * .80; const f = o.w / o.W; return o.ftp + (o.max - o.ftp) * clamp(f * 2.2, 0, 1); }
  spend(o, p, dt) {
    o.w = clamp(o.w - (p > o.ftp ? (p - o.ftp) * dt : (p - o.ftp) * dt * (1 - o.w / o.W)), 0, o.W); const f = o.f = o.w / o.W, st = o.stat; st.kj += p * dt / 1000; if (f < st.low) st.low = f; if (o.air < .8) st.sit += dt; if (p > o.ftp * 1.2) st.hard += dt;
    if (f > o.hi) o.hi = f; if (o.hi - f > .18) { if (!o.lit) { o.lit = true; o.burnt++; } } if (p < o.ftp && f < o.hi) { o.hi = Math.max(f, o.hi - dt * .02); if (o.hi - f < .05) o.lit = false; } // a match: a good part of the tank in one go
    if (!o.me) { if (f < EMPTY && !o.blown) { o.blown = true; if (this.racing && this.near(o)) this.say('blown', o); } else if (o.blown && f > .22 * o.will) o.blown = false; }
  }
  near(o) { return Math.abs(o.s - this.me.s) < 160 || o.g === 0; }

  // ---- one step of the race. me: { s, v, watts, moving } from ride.js. Moves everybody but you, and says how you go:
  // air for your speed, and a limit to it when you sit so well that you would ride into the wheel in front
  step(dt, me) {
    const M = this.me, R = this.riders; M.s = me.s - this.base0(me); M.v = me.v; M.p = me.watts; this.t += dt; if (!M.done && this.phase !== 'line') this.spend(M, me.watts, dt); if (this.racing) this.clock += dt;
    if (this.phase === 'line') { this.phase = 'roll'; this.rollFor = this.warm ? 1e9 : 14; this.say(this.warm ? 'neutral' : 'roll'); }
    if (this.phase === 'roll' && (this.warm ? this.top.s >= this.L : (this.rollFor -= dt) < 0 && (this.me.v > 3 && (!this.ahead || this.gapUp < 6) || this.rollFor < -45))) { this.phase = 'race'; this.from = this.warm ? this.L : 0; this.say('on'); }
    // acc: a wheel that slows down costs less than its speed says, as you roll too
    this.order(); for (const o of R) { o.air = this.wind(o); o.acc = lerp(o.acc || 0, clamp((o.v - (o.v0 ?? o.v)) / Math.max(dt, 1e-3), -2, 2), Math.min(1, dt / .8)); o.v0 = o.v; } if ((this.thinkAt -= dt) <= 0) { this.think(.25); this.thinkAt = .25; }
    const sorted = this.sorted; for (const o of sorted) if (!o.me) this.ride(o, dt); this.steer(M, dt); for (const o of R) { const e = o.line - o.lat; o.lat += clamp(e * 1.6, -1.0, 1.0) * Math.min(1, o.v / 4) * dt; }
    this.over(dt); this.lanes(); if ((this.logAt -= dt) <= 0 && this.racing) { this.logAt = 2; this.log.push([this.clock, ...R.map(o => o.done ? NaN : o.s)]); }
  }
  base0(me) { return this.off ??= me.s - this.me.s; } // your place on the line is where the ride begins
  // power to speed for one of them, with whoever is right in front as the limit
  ride(o, dt) {
    const g = this.grade(o.s), top = this.able(o); let p = this.wish(o, g, dt); p = clamp(p, 0, top); o.p += (p - o.p) * Math.min(1, dt * 3.5); const jit = 1 + .03 * Math.sin(this.t * .9 + o.phase * 3); this.spend(o, o.p * jit, dt); let v = stepSpeed(o.v, o.p * jit, g, o.mass, dt, 25, 3.2, o.air); if (o.brake) v = Math.max(o.brake, v - 2.6 * dt); v = Math.min(v, Math.max(o.v - 5 * dt, this.room(o))); o.v = Math.max(0, v); o.s += o.v * dt / this.bend(o.s);
    if (this.racing && o.at === 0 && this.groups[o.g].length > 1) o.stat.front += dt;
  }
  // how fast one may go without touching the wheel in front
  room(o) { let v = 99; for (const x of this.riders) { if (x === o) continue; let d = x.s - o.s; d -= this.L * Math.round(d / this.L); if (d <= .2 || d > 9 || Math.abs(x.lat - o.lat) > .5) continue; v = Math.min(v, x.v + Math.max(-.8, (d - WHEEL) * .9)); } return Math.max(0, v); }
  // the wheel to follow: the next one up the road who is not on the way back down the group
  wheel(o, far = 1e9) { let best = null; for (const x of this.sorted) { if (x === o || x.s - o.s < .7) continue; if (x.state === 'swing' || x.state === 'through' || x === o.past || x.done) continue; best = x; } return best && best.s - o.s < far ? best : null; }
  hold(o, x, g, tight = WHEEL + o.gap) { const d = x.s - o.s, e = o.eager, lead = e || d > 6 ? null : this.groups[o.g].find(y => y.state !== 'swing'), base = lead && lead.s > o.s ? lerp(x.v, lead.v, .4) : x.v, want = clamp(base + clamp((d - tight) * (e ? .32 : .17), -1.0, e ? 3.0 : .95), 0, 25); o.brake = want < o.v - .7 ? want : 0; return wattsFor(o.v, g, o.mass, o.air, clamp((want - o.v) / (e ? 1.2 : 2.2) + (x.acc || 0) * .8, -1.5, e ? 1.6 : .8)); } // smooth on a wheel: closing every little gap at once costs a tank full in a lap

  wish(o, g, dt) {
    o.brake = 0; o.eager = false; if (o.done) { o.state = 'done'; return o.ftp * .42; }
    if (this.phase === 'roll') { const x = this.wheel(o, 30), pace = (this.warm ? .58 : .72) * Math.min(o.ftp, this.ftp); if (x) return Math.min(this.hold(o, x, g), o.ftp * 1.4); o.brake = 0; return this.me.s < o.s - 9 ? pace * clamp(1 - (o.s - this.me.s - 9) / 30, .3, .8) : pace; }
    const uphill = clamp(g * 5, -.45, .24), G = this.groups[o.g], x = this.wheel(o);
    switch (o.state) {
      case 'sprint': return this.able(o) * lerp(1, .82, clamp((this.t - o.since) / 25, 0, 1));
      case 'attack': { const T = this.t - o.since; if (T < o.kick) return Math.min(this.able(o), o.ftp * o.punch); return o.ftp * (o.keen + uphill * .5); }
      case 'follow': { const y = o.goal; if (!y || y.done) { o.state = 'sit'; return o.ftp * .8; } o.eager = true; if (y.s < o.s + .5) { o.state = 'sit'; return o.ftp * .7; } return Math.min(this.hold(o, y, g, WHEEL + .2), o.ftp * o.dig); }
      case 'through': return Math.min(o.ftp * 1.45, this.hold(o, { s: o.s + 6, v: G[0].v + .9 }, g, 1) );
      case 'swing': { const last = G[G.length - 1]; if (last === o || o.at >= G.length - 1 || this.t - o.since > 16 || !G.slice(o.at + 1).some(y => o.s - y.s < 9)) { o.state = 'sit'; o.pace = .7; } const y = G[o.at + 1]; if (!y) return o.ftp * .6; if (Math.abs(o.lat - y.lat) < .5) return Math.min(o.ftp * .8, this.hold(o, { s: o.s + 4, v: o.v }, g, 4)); const w = y.v - 1.0; o.brake = o.v > w + .8 ? w : 0; return clamp(wattsFor(o.v, g, o.mass, o.air, clamp((w - o.v) / 1.5, -1, .3)), 0, o.ftp * .8); }
      case 'pull': return o.ftp * clamp(o.pace + uphill, .25, 1.35);
      case 'flat': return Math.min(o.ftp * (.92 + uphill * .5), this.able(o)); // cooked: home at their own speed
    }
    if (!x) return o.ftp * clamp((o.pace || .85) + uphill, .25, 1.3); // nobody ahead: their own pace
    const d = x.s - o.s; if (d > REACH + 3) return Math.min(o.ftp * clamp((o.pace || .9) + uphill, .3, 1.5), this.able(o));
    if (o.lax > this.t && d > 3) return Math.min(this.hold(o, x, g), o.ftp * clamp(.92 + uphill, .4, 1.12)); // let the wheel go
    return Math.min(this.hold(o, x, g), o.ftp * (d < 4.5 ? 1.3 + clamp(g * 4, 0, .3) : o.f > .3 ? 2.1 : 1 + 4 * o.f)); // they look past the wheel in front, and let small gaps be
  }

  // ---- what they make of it, four times a second
  think(dt) {
    if (this.phase === 'roll') return; const r = this.rnd, all = this.sorted, G = this.groups, day = this.day, gone = this.gone, M = this.me; const go = rate => r() < 1 - Math.exp(-rate * dt);
    // you attack too: seen from the saddle, somebody who comes past or pulls clear faster than the group rides
    const lead = G[M.g], others = lead.filter(o => !o.me), gv = others.length ? others.reduce((a, o) => a + o.v, 0) / others.length : M.v; if (!M.done) { const jump = M.v - (this.mv ?? M.v); this.mv = lerp(this.mv ?? M.v, M.v, .12); if (M.state !== 'attack' && M.at <= 1 && M.v > gv + .75 && jump > .22 && M.p > M.ftp * 1.15 && this.left(M) > 380) { M.state = 'attack'; M.since = this.t; this.surge(M); } else if (M.state === 'attack' && this.t - M.since > 25) M.state = 'sit'; }
    // how hard whoever leads a group is riding, as anybody can see from the speed and the slope
    for (const g of G) { const F = g[0], e = wattsFor(F.v, this.grade(F.s), M.mass, F.air, clamp((F.v - (F.vv ?? F.v)) / dt, -1, 1)); F.eff = lerp(F.eff ?? e, clamp(e, 0, 1200), .09); } for (const o of all) { o.vv = o.v; if (o.at) o.eff = undefined; }
    const D = G[0]; if (this.drives.length && gone > this.drives[0] && this.left(this.top) > 900 && D.length > 5) { const h = this.hill(this.top.s + 40); if (gone > this.drives[0] + .2) this.drives.shift(); else if (h && !this.hill(this.top.s)) { // the foot of a climb
      const o = D.slice(0, 9).filter(o => !o.me && o.f > .55 && ['sit', 'pull'].includes(o.state) && !['sprinter', 'wheelsucker'].includes(o.key)).sort((a, b) => b.ftp * b.f - a.ftp * a.f)[0]; if (o) { this.drives.shift(); o.drive = this.t + lerp(50, 95, r()); o.hard = lerp(1.22, 1.5, r()); if (o.state === 'sit') { o.state = 'through'; o.since = this.t; } if (o.g === M.g) this.say('drive', o); this.driving = o; this.moods = null; } } }
    const drive = this.driving && this.driving.drive > this.t ? this.driving : null;
    for (const o of all) {
      if (o.me || o.done) continue; const S = o.S, grp = G[o.g], f = o.f, x = this.wheel(o), d = x ? x.s - o.s : 1e9, up = this.hill(o.s), left = this.left(o), ahead = o.g > 0 ? G[o.g - 1] : null, hole = o.at === 0 ? ahead ? ahead[ahead.length - 1].s - o.s : 1e9 : 0; if (o.rest > 0) o.rest -= dt;
      const first = o.at === 0 || grp.slice(0, o.at).every(y => y.state === 'swing'), behind = grp[o.at + 1];
      // the finish
      if (o.state !== 'sprint' && left < o.jump * (o.g > 0 && hole > 60 ? .7 : 1) && !o.blown && (o.g === 0 || o.jump < 400)) { if (left < 320 || r() < .25) { o.state = 'sprint'; o.since = this.t; if (o.g === M.g && !this.launched) { this.launched = true; this.say('sprint', o); } continue; } }
      if (o.state === 'sprint') { this.pass(o); if (o.f < .02 && left > 500) o.state = 'sit'; continue; }
      if (o.blown) { if (o.state !== 'flat') { o.state = 'flat'; o.goal = null; } continue; } if (o.state === 'flat') { o.state = 'sit'; o.rest = 40; }
      // on the attack
      if (o.state === 'attack') {
        const T = this.t - o.since, clear = behind ? o.s - behind.s : 1e9; if (T > o.kick + 2) { if (clear < 5 && o.at === 0 && r() < .55 * dt * 2) { o.state = 'pull'; o.turn = 4; o.pace = .7; o.rest = 30 + r() * 60; } else if (f < o.floor || o.at === 0 && !ahead && G[o.g + 1] && T > 70 && clear < 90 && grp.length === 1 && go(.02)) { { o.state = 'sit'; o.pace = .86; o.rest = 60; } } }
        if (ahead && hole < 25 && T > o.kick) o.state = 'sit'; if (o.at > 0) this.pass(o); continue;
      }
      if (o.state === 'follow') { if (this.t > o.until || f < .12 || !o.goal || o.goal.s - o.s < 3.2) { o.state = 'sit'; o.goal = null; } else this.pass(o, o.goal); continue; }
      if (o.state === 'swing') continue;
      if (o.state === 'through') { if (first || this.t - o.since > 15) o.state = 'sit'; else { this.pass(o); continue; } }
      // a climb ridden too hard for them: some look at the hole and leave it to somebody else
      if (x && d > 2.7 && d < 9 && !(o.lax > this.t) && up && (drive && drive !== o && drive.g <= o.g || f < .45) && go(.30 * (1.35 - f) * (.35 + day.split) / o.will)) o.lax = this.t + lerp(18, 70, r());
      // somebody ahead lets the wheel go: come round them, if the legs allow it, or leave it to the next one
      if (x && d < 6 && !first) { const y = this.wheel(x), h = y ? y.s - x.s : 1e9; if (h > 5.5 && h < 70 && y.v > x.v - .4 && y.state !== 'attack' && !(x.S && x.S === S && r() < .5)) { o.wait = (o.wait || 0) + dt; if (o.wait > 1.2 / o.will && f > .28 && !(o.lax > this.t)) { o.state = 'follow'; o.goal = y; o.past = x; o.until = this.t + 14; o.dig = 1.7 + f; o.wait = 0; continue; } } else o.wait = 0; }
      if (o.past && (o.past.s < o.s - 1 || o.past.s > o.s + 20)) o.past = null;

      // at the front: how hard, and for how long
      if (first) {
        if (o.state !== 'pull') { o.state = 'pull'; o.turn = S.turn * lerp(.6, 1.5, r()) * (o.f > .5 ? 1 : .5); o.mood = lerp(.94, 1.06, r()); }
        o.pace = this.pace(o, grp, ahead, hole); if (o.drive > this.t && f > .2) { o.pace = Math.max(o.pace, o.hard - .24 + (up ? 0 : .02)); o.turn = Math.max(o.turn, 2); } if ((o.turn -= dt) < 0 && behind && o.s - behind.s < 7 && !grp.some(y => y.state === 'swing')) { o.state = 'swing'; o.since = this.t; o.line = o.lat > .3 ? MIN_LINE + .3 : MAX_LINE - .3; continue; }
      } else if (o.state === 'pull') o.state = 'sit';
      else if (o.at < 5 && f > (S.sprint > 3.8 ? .7 : .45) && S.pull > .7 && o.state === 'sit') { // the front is slower than they would ride themselves: they come through and take over
        const F = grp[0], hp = ahead ? ahead[ahead.length - 1].s - F.s : 1e9, mine = this.pace(o, grp, ahead, hp); if (F.eff < (mine - .05) * o.ftp && left > 500) { o.fed = (o.fed || 0) + dt * (o.at < 2 ? 1.3 : 1); if (o.fed > 5 / o.will && this.t - (this.lulled || -9) > 3) { this.lulled = this.t; o.fed = 0; o.state = 'through'; o.since = this.t; o.pace = mine; continue; } } else o.fed = 0;
      }

      // an attack: one that was planned, or because the moment is right
      if (left < 700 || o.rest > 0 || o.at > 5 || this.clock < 75) continue; const next = o.plan[0]; let hit = false, why = '';
      if (next && gone > next.at) { if (gone > next.at + .22) o.plan.shift(); else if (f > .45 && (next.where === 'any' || next.where === 'hill' && up || next.where === 'after' && this.after(o.s)) && go(.35)) { hit = true; o.plan.shift(); } }
      if (!hit && f > .6) { let k = S.go * day.lively * .0022 * o.will; if (up) k *= S.hill * 1.3; if (o.g === M.g && grp[0].eff < this.ftp * .72) k *= S === STYLES.gambler ? 7 : 2.5; if (this.t - this.calm < 12 && this.calm) k *= S === STYLES.gambler ? 9 : 2; if (gone > .7) k *= 1.6; if (ahead && hole > 60 && hole < 350) k *= 2.2; if (M.g === o.g && M.at > 3) k *= 1.35; hit = go(k); }
      if (hit) { o.state = 'attack'; o.quiet = false; o.since = this.t; o.kick = lerp(9, 19, r()); o.punch = Math.min(lerp(1.9, 2.9, r()), o.max / o.ftp * .85); o.keen = lerp(.97, 1.10, r()); o.floor = lerp(.12, .5, r()); if (S.go > .25 && f > .6 && r() < .3) { o.keen += lerp(.03, .08, r()); o.floor = .05; o.kick += 4; } /* all or nothing */ o.stat.goes++; if (this.near(o)) this.say('attack', o); this.surge(o); }
      // the bell for a prime
      const pr = this.prime; if (pr && !pr.by && o.state === 'sit' && o.g === 0 && f > .6 && !(o.at > 5) && pr.lap * this.L - o.s < 260 * o.will && pr.want.has(o.i)) { o.state = 'attack'; o.quiet = true; o.since = this.t; o.kick = 16; o.punch = o.max / o.ftp * .8; o.keen = .7; o.floor = .6; }
    }
    // caught again, or a hole that has opened
    const was = this.was || G.length; if (G.length < was) this.calm = this.t; this.was = G.length; this.notice();
  }
  // how hard somebody would ride at the front of this group, as a part of their threshold
  pace(o, grp, ahead, hole) {
    const S = o.S, day = this.day, gone = this.gone, G = this.groups, mate = o.team && ahead?.some(y => y.team === o.team), away = ahead && !mate && hole < 1400, late = clamp((gone - .75) * 4, 0, 1); let pace = S.pull * day.tempo * (o.mood || 1) + .07 * late * (day.nerves - .3);
    const behind = ahead && !mate && hole < 1400 ? G.slice(0, o.g).reduce((a, g) => a + g.length, 0) >= grp.length : false; if (behind && hole < 700) return (o.f < .25 ? .9 : lerp(1.0, 1.28, clamp(1 - hole / 120, 0, 1) * o.f)) * (S === STYLES.wheelsucker && grp.length > 1 ? .8 : 1); // dropped: back on, while there is something left to do it with
    if (away) { const secs = hole / Math.max(4, o.v), will = this.mind(o.g) * lerp(.6, 1, S.chase); pace = Math.max(pace, lerp(pace, 1.18, clamp(will * (.62 + .6 * gone) * (secs < 45 ? 1.2 : 1), 0, 1))); if (hole < 45) pace += .06; }
    else if (o.g === 0 && G.length > 1 && G[1].length > 1 && grp.length < 6 && grp.length > 1) pace = Math.max(pace, lerp(.93, 1.03, S.chase)); // away together: everybody does a turn, more or less
    else if (mate) pace = Math.min(pace, .72);
    if (S === STYLES.wheelsucker) pace = Math.min(pace, away ? .75 : .62); if (this.left(o) < 900 && !away) pace = Math.min(pace, lerp(.95, .66, day.nerves)); // nobody wants to lead the sprint out
    return pace * (o.f < .25 ? .9 : 1);
  }
  // somebody goes: everybody near enough makes up their mind once, and not all at the same moment
  surge(who) {
    const r = this.rnd; this.moves.push({ who, t: this.clock, s: who.s }); this.moods = null; let gone = 0; for (const o of this.sorted) { if (o === who || o.me || o.done || o.blown || o.state === 'attack' || o.state === 'sprint' || who.s - o.s > 45 || o.s - who.s > 25) continue; if (o.team && o.team === who.team) continue;
      const S = o.S, up = this.hill(o.s), p = S.follow * o.will * clamp((o.f - (this.gone > .9 ? .15 : S.sprint > 3.8 ? .5 : .3)) * 2.2, 0, 1) * (up && S.hill < .6 ? .55 : 1) * this.day.company ** gone * lerp(.8, 1.25, this.gone) * (.7 + .5 * this.day.nerves); if (r() < p) { gone++; o.state = 'follow'; o.goal = who; o.until = this.t + lerp(14, 28, r()); o.dig = lerp(1.9, 3.1, r()) * lerp(.8, 1.1, o.f); o.past = null; if (this.near(o) && gone === 1) this.say('goes', o, { with: who }); } }
  }
  // how much a group cares about those up the road, made up anew each time somebody goes: some days nobody will chase
  mind(g) { const m = this.moods ||= {}; if (m[g] === undefined) m[g] = { k: this.day.chase * lerp(.35, 1.4, this.rnd()) * (this.rnd() < this.day.shrug ? .3 : 1), from: this.t + lerp(3, 32, this.rnd() ** 1.6) }; return this.t < m[g].from ? .12 : m[g].k * (.8 + Math.min(1.1, (this.t - m[g].from) / 260)); }
  after(s) { const m = ((s % this.L) + this.L) % this.L; return this.hills.some(h => m > h[1] - 20 && m < h[1] + 120); } // over the top, when everybody wants to breathe

  // where on the road: behind the wheel, out beside it to come past, and back
  pass(o, x) { let y = null; for (const q of this.sorted) { const d = q.s - o.s; if (q !== o && d > -.9 && d < 4.5 && q.state !== 'done') y = q; } if (!y) { o.side = 0; o.line = clamp(o.lat, -.4, 1.2); return; } if (!o.side) { const l = y.lat; o.side = l > .35 ? -1 : 1; } o.line = clamp(y.lat + o.side * 1.0, MIN_LINE, MAX_LINE); if (Math.abs(o.line - y.lat) < .7) { o.side = -o.side; o.line = clamp(y.lat + o.side * 1.0, MIN_LINE, MAX_LINE); } }
  lanes() {
    for (const o of this.sorted) {
      if (o.me) continue; if (['attack', 'follow', 'sprint', 'through'].includes(o.state)) { this.pass(o, o.goal); continue; } o.side = 0; if (o.state === 'swing') { const l = this.sorted.filter(y => y !== o && Math.abs(y.s - o.s) < 2.2); if (l.length) { const s = Math.sign(o.line - .1) || 1; o.line = clamp(l.reduce((a, y) => s > 0 ? Math.max(a, y.lat) : Math.min(a, y.lat), .3) + s * 1.0, MIN_LINE, MAX_LINE); } continue; }
      const x = this.wheel(o, 8), beside = this.sorted.find(y => y !== o && y.state !== 'swing' && Math.abs(y.s - o.s) < 1.7 && Math.abs(y.lat - o.lat) < .85); const wob = .10 * Math.sin(this.t * .31 + o.phase); if (beside) o.line = clamp(beside.lat + (Math.sign(o.lat - beside.lat) || (o.i & 1 ? 1 : -1)) * .95, MIN_LINE, MAX_LINE); else o.line = x ? clamp(x.lat + wob + (o.i & 1 ? .13 : -.13), -.9, 1.4) : .45 + wob * 2;
    }
  }
  // you are steered: onto the wheel in front, and round it when you ride harder than it takes to stay there
  steer(M, dt) {
    let y = null, dy = 1e9; for (const x of this.riders) { if (x.me) continue; let d = x.s - M.s; d -= this.L * Math.round(d / this.L); if (d > .9 && d < dy && (x.state !== 'swing' || Math.abs(x.lat - M.lat) < .6)) { y = x; dy = d; } } this.ahead = y; this.gapUp = dy; const g = this.grade(M.s); M.air0 = M.air;
    // need: the watts to hold the wheel, or to come back to it over the next few seconds. Smoothed, as a slope changes at once and legs do not
    if (y && dy < 40) { const sit = dy < REACH ? M.air : Math.min(M.air, .92), pull = clamp((dy - WHEEL - .5) * .10, 0, .9), want = y.v + pull, raw = clamp(wattsFor(Math.max(2, lerp(M.v, want, .5)), g, M.mass, sit, clamp((want - M.v) / 5 + y.acc, -1.5, .9)), 0, M.ftp * 6); M.need += (raw - M.need) * Math.min(1, dt / 1.3); } else M.need = 0;
    const over = y && dy < 3.4 ? M.p - Math.max(M.need, M.ftp * .3) : 0; this.push = clamp((this.push || 0) + (over > Math.max(35, M.ftp * .22) ? dt : -dt * 1.5), 0, 1.4); if (this.push > .9) this.out = 3.5; else if (this.out > 0) this.out -= dt;
    const alongside = this.riders.find(x => { if (x.me) return false; let d = x.s - M.s; d -= this.L * Math.round(d / this.L); return Math.abs(d) < 1.75 && Math.abs(x.lat - M.lat) < 1.3; });
    if (this.out > 0 && y && dy < 5 || alongside) { const x = alongside || y; if (!M.side) M.side = x.lat > .35 ? -1 : 1; if (alongside && Math.abs(M.lat - x.lat) > .3) M.side = Math.sign(M.lat - x.lat); M.line = clamp(x.lat + M.side * .98, MIN_LINE, MAX_LINE); if (Math.abs(M.line - x.lat) < .7) { M.side = -M.side; M.line = clamp(x.lat + M.side * .98, MIN_LINE, MAX_LINE); } } else { M.side = 0; M.line = y && dy < 11 ? clamp(y.lat, -.9, 1.4) : lerp(M.line, .5, Math.min(1, dt)); }
    this.limit = M.done ? 99 : this.room(M); if (this.racing && !M.done) { const G = this.groups[M.g]; if (M.at === 0 && G.length > 1) M.stat.front += dt; }
  }

  // ---- the line: laps, primes, the last two laps, and who finishes where
  cross(o, over, s = o.s) {
    const n = Math.floor(s / this.L); if (n <= o.laps) return; o.laps = n; const t = this.clock - over, zero = this.warm ? 1 : 0; if (n - zero < 1) return; if (o.lapAt || !this.warm) { const l = t - o.lapAt; if (o.pos === 1 || !this.lapTime) this.lapTime = l; } o.lapAt = t;
    if (this.phase === 'race' && !this.top.done && (!this.led || n > this.led)) { this.led = n; const pr = this.prime; if (pr && pr.lap === n) { pr.by = o; o.stat.prime = (o.stat.prime || 0) + 1; this.say('primewon', o); this.prime = null; }
      if (this.final === null && t >= this.minutes * 60) { this.final = n + this.extra; this.say('togo', o, { n: this.extra }); } else if (this.final !== null && n < this.final) this.say(this.final - n === 1 ? 'bell' : 'togo', o, { n: this.final - n });
      const nx = this.primes.find(p => p.lap === n + 1 && !p.by); if (nx && this.final === null && this.clock < this.minutes * 60 - 60) { this.prime = nx; nx.want = new Set(this.riders.filter(x => !x.me && this.rnd() < (x.S.sprint > 3.8 ? .75 : x.S.go > 1 ? .5 : .15)).map(x => x.i)); this.say('prime', o); } }
    if (this.final !== null && (n >= this.final || this.phase === 'end')) { o.done = { t, laps: n, down: this.final - n }; o.state = 'done'; if (this.phase !== 'end') { this.phase = 'end'; this.say('won', o); } if (o.me) this.say('finish', o); }
  }
  // The others have moved in this step already and you have not yet (ride.js does that next): without that bit you would be timed
  // a step late, which is enough to lose a close sprint you won. Whoever crossed first in it goes first
  over(dt) { const l = []; for (const o of this.sorted) { const s = o.me ? o.s + o.v * dt : o.s; if (!o.done && Math.floor(s / this.L) > o.laps) l.push([(s % this.L) / Math.max(1, o.v), o, s]); } for (const [late, o, s] of l.sort((a, b) => b[0] - a[0])) this.cross(o, late, s); }

  // ---- what is worth telling you
  notice() {
    const M = this.me, G = this.groups; if (M.done) return; const key = G[0].map(o => o.i).sort().join(), away = M.g > 0 && G[0].length < this.riders.length - 1; this.stay = key === this.lastKey ? (this.stay || 0) + .25 : 0; this.lastKey = key;
    if (this.stay > 6 && this.told !== key && this.racing) { const d = M.g > 0 ? G[0][G[0].length - 1].s - M.s : G[1] ? M.s - G[1][0].s : 0; if (d > 30) { this.told = key; if (away) this.say('away', G[0][0], { who2: G[0], secs: d / Math.max(4, M.v) }); else if (M.g === 0 && G.length > 1) this.say('clear', M, { who2: G[0], secs: d / Math.max(4, M.v) }); } }
    if (this.told && G.length === 1) { this.told = null; this.say('together'); }
  }
  // the standings as they are, or as they will be: whoever still rides is put where they are heading
  standings() { const now = this.clock, N = this.final, all = this.riders.map(o => { if (o.done) return { o, laps: o.done.laps, t: o.done.t }; const togo = N ? Math.max(0, N * this.L - o.s) : 0, end = N && this.phase === 'end' ? this.L - (o.s % this.L) : togo; return { o, laps: N ? Math.min(N, Math.floor((o.s + end) / this.L + 1e-6)) : 0, t: now + end / Math.max(4, o.v), open: true, s: o.s }; }); all.sort((a, b) => N && this.phase === 'end' ? b.laps - a.laps || a.t - b.t : b.o.s - a.o.s); return all; }

  // where it was won: the last time the winner and you, or you and the next one, were together
  story() {
    const st = this.standings(), won = st[0].o, M = this.me, rival = won.me ? st[1].o : won, a = M.i + 1, b = rival.i + 1; let last = null; for (const row of this.log) if (Math.abs(row[a] - row[b]) < 14) last = row; const place = st.findIndex(x => x.o.me) + 1, end = this.log[this.log.length - 1]; if (!last || !end) return { place, st, won, rival, when: null };
    const s = Math.max(last[a], last[b]), lap = Math.floor(s / this.L) + 1 - (this.warm ? 1 : 0), left = this.final * this.L - s; return { place, st, won, rival, when: last[0], lap, m: ((s % this.L) + this.L) % this.L, left };
  }
}
