// Cars that drive on the road of the ride, both ways. They keep to the speed limit, slow down for bends, queue behind
// whoever is in front, and overtake cyclists only where the road ahead is straight and nobody is coming. cars.js draws them.
import { PAINT, TYPES, DELIVERY, GREY } from './cars.js';

const COMFORT = 2.3, BRAKE = 3.2, PULL = 1.5, KEEP = { me: 14, bike: 6, car: 3 }; // m/s²; and how many metres they stay behind: more behind you, where the camera is
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pick = a => a[Math.floor(Math.random() * a.length)];

export class Traffic {
  constructor(ride) {
    this.r = ride; this.all = []; this.wait = 2; this.a = {}; this.b = {}; this.c = {}; this.far = ride.w.q.level ? 400 : 210;
    this.max = (ride.w.q.life || [[4], [6], [10], [14]][ride.w.q.level])[0];
  }
  // how much goes on here: more in the towns than in the hills
  busy(R, s) { return R.town?.[Math.round(clamp(s, 0, R.length) / R.step)] ? 1 : .3; }
  limit(R, s) { let v = 0; for (const [a, b, k] of R.speeds || []) if (s >= Math.min(a, b) && s <= Math.max(a, b)) v = k; if (R.town?.[Math.round(s / R.step)]) v = Math.min(v || 50, 50); return (v || 70) / 3.6 * .92; }
  shut(R, s) { const c = R.closed; if (!c) return false; const [a, b] = c.gates; return a !== null && b !== null && s > Math.min(a, b) - 160 && s < Math.max(a, b) + 160 || a !== null && (s - a) * c.d > -160 && (b === null || (s - b) * c.d < 160); }
  bend(R, s, d) { const a = R.lane(clamp(s, 0, R.length), d, this.a), x = a.fx, z = a.fz, b = R.lane(clamp(s + 5 * d, 0, R.length), d, this.b); return Math.abs(x * b.fz - z * b.fx) / 5; }
  send(first) {
    const r = this.r, R = r.w.route, mine = Math.random() < .35, d = mine ? r.dir : -r.dir; let s = first ? r.s + (Math.random() * 1.6 - .5) * this.far : mine ? r.s - r.dir * (70 + Math.random() * 40) : r.s + r.dir * (this.far + Math.random() * 50);
    if (first && Math.abs(s - r.s) < 45 || s < 30 || s > R.length - 30 || mine && Math.abs((r.dir > 0 ? R.length : 0) - r.s) < 450 || this.shut(R, s) || R.round(s, 12)) return;
    if (this.all.some(c => !c.way && Math.abs(c.s - s) < 25)) return;
    const shown = r.w.cars.shown().filter(t => t !== DELIVERY), parcels = R.place.left && Math.random() < .07 && !this.all.some(c => c.t === DELIVERY), t = parcels ? DELIVERY : r.w.q.level ? pick([0, 1, 1, 2, 2, 2, 4, 5, 5, 6, 6, 7]) : shown.length ? pick(shown) : 1, v = Math.min(this.limit(R, s), Math.sqrt(COMFORT / Math.max(this.bend(R, s, d), .002)));
    this.all.push({ s, d, v, t, L: TYPES[t].L, lat: 1.5, pass: 0, brisk: .9 + Math.random() * .2, r: Math.random(), c: parcels ? GREY : t === 7 && Math.random() < .7 ? [.62, .62, .60] : pick(PAINT), roll: 0, x: 0, y: 0, z: 0, fx: 1, fz: 0, slope: 0, way: null });
  }
  // the rider has taken another road: cars before the junction are on it too, the others stay on theirs
  follow(was, to, dir) { for (const c of this.all) if (!c.way) { const s = to(c.s); if (s === null) c.way = was; else { c.s = s; c.d *= dir; } } }
  // everyone on the road, as [metres along it, direction, speed, half a length, 'me' | 'bike' | 'car', the car]
  crowd() {
    const r = this.r, out = [[r.s, r.back ? 0 : r.dir, r.back ? 0 : r.v, 1, 'me']], add = m => { if (m.on !== false && !m.way && m.root?.visible) out.push([m.s, m.d ?? r.dir, m.v || 0, 1, 'bike']); };
    for (const m of r.others?.all || []) if (m.on) add(m); for (const m of r.group?.all || []) add(m); for (const m of r.tandem?.all || []) if (m.on) add(m); for (const m of r.solo?.field || []) if (m.on) add(m); for (const c of this.all) if (!c.way) out.push([c.s, c.d, c.v, c.L / 2, 'car', c]); return out;
  }
  update(dt) {
    const r = this.r, R = r.w.route, T = this.all; if (!this.begun) { this.begun = true; for (let k = 0; k < 40 && T.length < this.max * this.busy(R, r.s) * .8; k++) this.send(true); }
    if ((this.wait -= dt) < 0) { const k = this.busy(R, r.s + r.dir * 150); this.wait = (3 + Math.random() * 9) / k; if (T.length < Math.ceil(this.max * Math.min(1, k * 1.5))) this.send(false); }
    const all = this.crowd();
    for (const c of T) {
      const way = c.way || R, bend = Math.max(this.bend(way, c.s + 4 * c.d, c.d), this.bend(way, c.s + (8 + c.v) * c.d, c.d) * .8), top = Math.min(this.limit(way, c.s) * c.brisk, Math.sqrt(COMFORT / Math.max(bend, .002)));
      let acc = PULL * (1 - (c.v / Math.max(top, 1.5)) ** 4), near = 1e9, slow = null, hurry = 0;
      if (!c.way) {
        for (const [s, d, v, h, kind, o] of all) {
          if (o === c) continue; const gap = (s - c.s) * c.d - h - c.L / 2; if (d && d !== c.d) { if (kind === 'car' && o.lat < .8 && gap > 0 && gap < 110) acc = Math.min(acc, PULL * (1 - ((4 + c.v * 1.1 + c.v * (c.v + o.v) / (2 * Math.sqrt(PULL * BRAKE))) / gap) ** 2)); continue; } /* one of them is on our side: wait */ if (gap < -c.L || gap > 90) { if (gap <= -c.L) { if (kind === 'me' && gap > -40) hurry = Math.max(hurry, r.v + 1.2); else if (kind === 'bike' && gap > -18) hurry = Math.max(hurry, v + 1); else if (o?.hurry && gap > -22) hurry = Math.max(hurry, o.hurry + .2); } continue; } // coming down behind a car: it keeps ahead of you
          if (kind === 'bike' && gap < 2 && !c.pass && Math.abs(c.s - r.s) > 180) c.gone = true; /* a cyclist who has only just set out, far up the road */ if (kind !== 'car' && c.pass) continue; if (gap < near) { near = gap; slow = kind; }
          const want = KEEP[kind] + Math.max(0, c.v * 1.1 + c.v * (c.v - v) / (2 * Math.sqrt(PULL * BRAKE))); if (gap > -1) acc = Math.min(acc, PULL * (1 - (c.v / Math.max(top, 1.5)) ** 4 - (want / Math.max(gap, .5)) ** 2)); }
        // room to go past?
        if (!c.pass && slow && slow !== 'car' && near < 26 && !r.back && top > r.v + 3) { const vp = Math.max(top, 7), room = near + c.L + 24 + (slow === 'me' ? (r.group?.lead || 0) + (r.group?.tail || 0) : 0), need = room / Math.max(1.5, vp - Math.max(...all.filter(q => q[4] !== 'car' && q[1] === c.d && (q[0] - c.s) * c.d > 0 && (q[0] - c.s) * c.d < 60).map(q => q[2]))) * vp; let ok = !way.round(c.s + need * .5 * c.d, need * .6) && c.s + need * c.d > 40 && c.s + need * c.d < way.length - 40; for (let m = 0; ok && m < Math.min(need, 130); m += 12) if (this.bend(way, c.s + m * c.d, c.d) > .012) ok = false;
          if (ok) for (const [s, d, v, , kind, o] of all) if (o !== c && d === -c.d) { const e = (s - c.s) * c.d; if (kind === 'me' && e > -12 && e < 480) { ok = false; break; } if (e > -12 && e < need * (1 + Math.max(v, 6) / vp) * 1.15 + 45) { ok = false; break; } } for (const t of way.tunnels || []) if (c.s + need * c.d > t.a - 20 && c.s < t.b + 20) ok = false; if (ok) c.pass = 1; }
        if (c.pass) { let by = true, late = 0; for (const [s, d, v, , kind, o] of all) if (o !== c && d === -c.d) { const e = (s - c.s) * c.d; if (e > 0 && e < (v + c.v) * 3.5 + 8) late = Math.max(late, kind === 'me' ? 2 : 1); } // somebody comes after all: back in, unless already level
          if (late > 1 || late && !all.some(([s, d, , h, kind]) => kind !== 'car' && d === c.d && Math.abs((s - c.s) * c.d) < c.L / 2 + h + 1.5)) by = true, c.pass = 0;
          for (const [s, d, , h, kind] of all) if (kind !== 'car' && d === c.d) { const g = (s - c.s) * c.d; if (g > -(c.L / 2 + h + 5) && g < 24) by = false; } if (by) c.pass = 0; acc = Math.max(acc, PULL * (1 - c.v / Math.max(top, r.v + 5))); }
      }
      c.hurry = hurry; if (hurry) c.v = Math.max(c.v, Math.min(hurry, 24)); c.v = Math.max(0, c.v + clamp(acc, -7, PULL) * dt); const level = !c.way && !c.pass && c.lat < 1.2 && all.some(([s, d, , h, kind]) => kind !== 'car' && d === c.d && Math.abs((s - c.s) * c.d) < c.L / 2 + h + 1.2); // no room to come back in just here
      if (level && !c.hurry) c.v = Math.max(0, c.v - 4 * dt); else if (!c.pass && c.lat < 1.1) c.v = Math.max(c.v, 2.5); const want = c.pass || level ? -1.45 : 1.5; c.lat += clamp((want - c.lat) * 1.1, -1.5, 1.5) * dt * Math.min(1, c.v / 4);
      const k = way.lane(c.s, c.d, this.a).k; c.s += c.v * dt * c.d / k; c.roll += c.v * dt / TYPES[c.t].r;
      if (c.s < 4 || c.s > way.length - 4) { c.gone = true; continue; }
      // the car stands on its two axles
      const f = way.lane(clamp(c.s + 1.3 * c.d, 0, way.length), c.d, this.a), h = way.hand, X = f.x - f.fz * c.lat * c.d * h, Y = f.y, Z = f.z + f.fx * c.lat * c.d * h, b = way.lane(clamp(c.s - 1.3 * c.d, 0, way.length), c.d, this.b), x = b.x - b.fz * c.lat * c.d * h, z = b.z + b.fx * c.lat * c.d * h, l = Math.hypot(X - x, Z - z) || 1;
      c.fx = (X - x) / l; c.fz = (Z - z) / l; c.slope = (Y - b.y) / l; c.x = (X + x) / 2; c.z = (Z + z) / 2; c.y = (Y + b.y) / 2 + .055;
      const p = r.w.focus, away = Math.hypot(c.x - p.x, c.z - p.z), behind = !c.way && (r.s - c.s) * r.dir > 0; if (away > this.far + 90 || behind && c.d !== r.dir && away > 60 || c.way && away > 300) c.gone = true;
    }
    for (let i = T.length; i--;) if (T[i].gone) T.splice(i, 1); r.w.cars.movers = T;
  }
}
