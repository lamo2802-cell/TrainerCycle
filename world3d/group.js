// Club riders who go along with you: two abreast in the club jersey, a couple of wheels ahead, one beside you and the rest
// tucked in behind. They match your speed, string out on hills and in fast bends, move into single file when somebody
// comes the other way, change places now and then, and wait when you stop.
import { KITS, DRINK } from './rider.js';
import { person, ways } from './riders.js';
import { Matrix4 } from './lib/three.module.min.js';

const FRAMES = [[.02, .02, .022], [.50, .03, .03], [.03, .10, .30], [.70, .71, .70], [.02, .22, .24], [.42, .30, .04]], HELMETS = [[.8, .81, .8], [.03, .03, .035], [.02, .30, .36], [.60, .05, .04]], SOCKS = [[.8, .81, .81], [.02, .02, .02], [.0, .33, .44]], SHORTS = [.012, .013, .015];
// places in the group: metres ahead of you, metres from the middle of the road towards the kerb. Nobody sits right behind
// you, where the camera is.
const SLOTS = [[3.4, 1.95], [3.7, .75], [.35, .70], [7.1, 1.85], [7.5, .8], [-9.2, .8], [-12.4, 1.7]];
const ROWS = [[0, 1], [3, 4], [6, 5]], FILE = [[4, 1], [1, 2], [2, 5]]; // places side by side, and one behind the other in the outer row
const FILED = 2.5, ROT = new Matrix4(); // metres from wheel to wheel while turning round
const level = ph => { const q = (ph - Math.PI / 2) / Math.PI, f = Math.round(q) - q; return f * Math.PI; }; // how far to the cranks lying level, as feet rest when nobody pedals
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Group {
  // n: how many ride with you
  static async load(ride, { n = 4, sex = 'male' } = {}) {
    const g = new Group(); g.r = ride; g.all = []; n = Math.min(n, SLOTS.length, [2, 4, 6, 7][ride.w.q.level]); g.turn = 22; g.t = 0; ride.lat = 1.9; const nos = ride.w.route.circuit ? [3, 7, 9, 4, 8, 2, 6, 5].filter(k => k !== ride.no) : [];
    for (let i = 0; i < n; i++) {
      const him = ride.w.q.level && i % 3 === 1 ? (sex === 'male' ? 'female' : 'male') : i % 3 === 2 && ride.w.q.level ? sex : 'male', m = await ride.w.addRider(him, { ...KITS.club, no: nos[i], plain: 1, bibs: SHORTS, frame: FRAMES[i % FRAMES.length], helmet: HELMETS[(i * 3 + 1) % HELMETS.length], sock: SOCKS[i % SOCKS.length], shoe: i % 2 ? [.03, .03, .03] : [.8, .8, .79], frame2: [[.02, .02, .022], FRAMES[i % FRAMES.length], [.70, .71, .70]][i % 3], who: person(i * 31 + 7, him) }); /* the same club mates every time */
      Object.assign(m, { slot: i, off: SLOTS[i][0], lat: SLOTS[i][1], ph: i * 1.7, dist: 0, roll: 0, v: 0, cad: 80 + i * 3 % 11, k: i, stand: 0, look: 0, sip: -1, dry: 60 + i * 47 }); m.detail(i < 3 && ride.w.q.level > 1 ? 0 : 1); g.all.push(m);
    }
    g.update(0, { s: ride.s, dir: ride.dir, v: 0 }); return g;
  }
  // how far the first is ahead of you and the last behind you while turning round
  get lead() { return FILED * this.all.filter(m => m.off > 0).length; }
  get tail() { const n = this.all.filter(m => m.off <= 0).length; return n ? 9.4 + FILED * (n - 1) + 1 : 0; }
  update(dt, me) {
    const r = this.r, R = r.w.route, a = this.a ||= {}, b = this.b ||= {}; this.t += dt; const g = R.at(me.s, a).grade * me.dir, L = R.length;
    // someone is coming, or it's fast: single file
    const near = r.tandem?.beside || r.others?.all.some(m => m.on && (m.s - me.s) * me.dir > -12 && (m.s - me.s) * me.dir < 85), fast = me.v > 12.5, wide = near || fast || r.back ? 0 : 1; this.wide = mix(this.wide ?? 1, wide, Math.min(1, dt * .8));
    const gap = 1 + clamp(g - .015, 0, .08) * 9 + clamp(me.v - 10, 0, 8) * .10;
    this.change(dt, me.v > 4 && Math.abs(g) < .045 && this.wide > .8 && !near && !r.turn);
    const B = r.back; if (!B && (this.dir !== me.dir || Math.abs((this.s ?? me.s) - me.s) > 60)) { for (const m of this.all) m.off = SLOTS[m.slot][0]; } this.dir = me.dir; this.s = me.s;
    // time to turn round: line up one behind the other, and everybody rides the same half circle
    if (B) { if (this.act) { for (const m of this.all) m.goal = null; this.act = null; } const by = this.all.slice().sort((p, q) => p.off - q.off); let up = 0, down = -9.4; for (const m of by) if (m.off > 0) m.file = up += FILED; for (const m of by.reverse()) if (m.off <= 0) { m.file = down; down -= FILED; } }
    for (const m of this.all) {
      const [want, side] = SLOTS[m.slot], file = m.slot % 2 === 1 || m.slot === 2 || m.slot === 5; // the outer column
      const inline = file ? want + (want > 0 ? 1.7 : -1.6) + (m.slot === 2 ? 8.5 : 0) : want, to = mix(inline, want, this.wide) * gap + Math.sin(this.t * .13 + m.k * 2.1) * .30 + Math.sin(this.t * .37 + m.k) * .12;
      const go = this.act && m.goal, e = (B ? m.file : go?.off ?? to) - m.off, rate = clamp(e * (B ? 1.1 : .35), -1.1, 1.1) * Math.min(1, me.v / 3); m.off += rate * dt;
      const pass = !go && Math.abs(e) > 1.6 && this.wide > .5 ? .25 : 0, lat = mix(1.55 + (m.k % 3) * .12, side, this.wide) - pass + Math.sin(this.t * .5 + m.k * 1.9) * .06; m.lat += clamp(((go?.lat ?? lat) - m.lat) * (go ? 1.3 : .7), -.55, .55) * dt;
      const p = B?.place(B.u + m.off, m.lat, m.spot ||= {}), dir = p ? p.dir : me.dir, turn = p ? p.turn * R.hand : 0; let s = p ? p.s : me.s + m.off * me.dir; const gone = !R.circuit && (s < 2 || s > L - 2); m.root.visible = !gone; m.root.userData.vis = undefined; if (gone) continue; m.s = s; m.v = me.v + rate; m.dist += Math.max(0, m.v) * dt;
      const q = R.lane(s, dir, a), gr = q.grade * dir, x = q.fx, z = q.fz; const f = R.lane(s + 6 * dir, dir, b), k = (x * f.fz - z * f.fx) / 6, lean = clamp(turn ? Math.atan(m.v * m.v / B.r / 9.81) * R.hand : -Math.atan(m.v * m.v * k / 9.81), -.65, .65) * .9;
      const easy = gr < -.025 && m.v > 7 || m.v < 1.2 || r.cadS < 25 && gr < .01, cad = easy ? 0 : clamp(m.v * 11, 52, m.cad + (r.cadS ? (r.cadS - 80) * .25 : 0)); m.spin = mix(m.spin ?? cad, cad, Math.min(1, dt * 2)); m.ph += m.spin / 60 * 6.283 * dt; if (easy && m.spin < 12) m.ph += level(m.ph) * Math.min(1, dt * 3);
      const up = gr > .045 && m.v > 1.5 && Math.sin(this.t * .19 + m.k * 2.7) > .55 ? 1 : 0; m.stand += (up - m.stand) * Math.min(1, dt * 1.6); m.roll += (lean - m.roll) * Math.min(1, dt * 4);
      // a word with whoever is alongside, a drink when it's easy
      const talk = Math.sin(this.t * .11 + m.k * 1.3) > .35 && m.v > 1 && Math.abs(lean) < .12 ? (file ? .55 : -.55) * (.6 + .4 * Math.sin(this.t * .9 + m.k)) * -R.hand : 0; m.look += (talk - m.look) * Math.min(1, dt * 1.5);
      if (m.sip >= 0) m.sip = m.sip > DRINK ? -1 : m.sip + dt; else if ((m.dry -= dt) < 0) { m.dry = 170 + m.k * 31; if (gr < .03 && m.v > 2 && m.v < 10.5 && Math.abs(lean) < .1) m.sip = 0; }
      r.w.seat(m, s, dir, p ? p.lat : m.lat, m.roll); if (turn) { m.root.matrix.multiply(ROT.makeRotationY(turn)); m.root.matrixWorldNeedsUpdate = true; } m.root.userData.cast = Math.abs(m.off) < 14; const es = m.stand * m.stand * (3 - 2 * m.stand); const w = ways(m, dt, this.t, { hard: clamp((r.watts || 0) / (r.ftp || 200), .4, 1.2) - .12, v: m.v, tow: m.off < 3 ? .5 : 0, bend: lean, busy: m.sip >= 0 || m.dry < 1.2, still: Math.abs(talk) > .05 || m.stand > .3 }); m.pose(m.ph, m.dist, es, m.roll, [clamp(m.look + w.head, -.9, .9), -.05 * w.low, .003 * Math.sin(this.t * 2.6 + m.k * 1.9)], -1, m.sip, { low: w.low, rock: .014 + .07 * es, knee: easy && Math.abs(lean) > .25 ? lean * -.16 : 0, v: m.v });
    }
  }
  // Changing places: now and then two riders side by side swap over, or one in the outer row swings out, drifts back past
  // the rider behind and lets them through, so that somebody else comes to ride beside you. One change at a time.
  change(dt, ok) {
    const at = k => this.all.find(m => m.slot === k), stop = () => { for (const m of this.all) m.goal = null; this.act = null; }, A = this.act;
    if (!ok) { if (A) { stop(); this.turn = Math.max(this.turn, 12); } return; }
    if (!A) {
      if ((this.turn -= dt) > 0) return; this.turn = 28 + Math.random() * 34; const n = this.all.length, list = []; for (const [i, k] of ROWS) if (at(i) || at(k)) list.push([0, i, k]); for (const [i, k] of FILE) if (k < n + 1 && (at(i) || at(k))) list.push([1, i, k]);
      const fresh = list.filter(l => String(l) !== this.last), c = fresh[Math.floor(Math.random() * fresh.length)]; if (!c) return; this.last = String(c); this.act = { way: c[0], i: c[1], k: c[2], a: at(c[1]), b: at(c[2]), t: 0, part: 0 }; return;
    }
    A.t += dt; const { a, b, i, k } = A, end = () => { if (a) a.slot = k; if (b) b.slot = i; stop(); }; if (A.t > 40) return stop();
    if (!a || !b) return end(); // the other place is free, so it is only a matter of moving over
    if (!A.way) { // side by side: one eases ahead, the other back, and they cross over
      const y = SLOTS[i], z = SLOTS[k], m = (y[0] + z[0]) / 2; a.goal = { off: m + 1.25, lat: A.part ? z[1] : y[1] }; b.goal = { off: m - 1.25, lat: A.part ? y[1] : z[1] }; if (!A.part && a.off - b.off > 2.1) A.part = 1; if (A.part && Math.abs(a.lat - z[1]) < .16 && Math.abs(b.lat - y[1]) < .16) end(); return;
    }
    const y = SLOTS[i], z = SLOTS[k]; // one behind the other: a swings out to the middle of the road and drifts back
    if (!A.part) { a.goal = { off: y[0], lat: -.02 }; if (a.lat < .14) A.part = 1; } else if (A.part === 1) { a.goal = { off: z[0] - .4, lat: -.02 }; b.goal = { off: a.off < b.off + .4 ? y[0] : z[0], lat: z[1] }; if (a.off < b.off - 2) A.part = 2; } else end();
  }
  dispose() { for (const m of this.all) m.root.removeFromParent(); this.all = []; this.r.lat = 1.25; }
}
