// Your times on the climbs of TrainerCycle World: reads them out of saved rides, times the climb you are on, and
// compares it with your best. Nothing extra is stored in the account: every attempt is in the ride it belongs to.
// An attempt is { c: climb id, at: when it started (ms), t: seconds, w: average watts, sp: seconds at each 40th of the climb }

import { SAME } from './world-climb-list.js?v=1';
export const PARTS = 40;
const metres = (a, b) => Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 85300);

// Times one climb from the foot. done: metres past the foot, t: ride clock in seconds
class Run {
  constructor(id, length){ this.id = id; this.L = length; this.sp = []; this.w = 0; this.n = 0; }
  // the first point is a little past the foot, so work back to the moment the line was crossed
  begin(done, t, v){ this.t0 = t - (v > .5 ? Math.min(1.5, done / v) : 0); this.d = 0; this.t = this.t0; this.to(done, t); return this; }
  to(done, t, watts){ if (watts != null){ this.w += watts; this.n++; } if (done <= this.d) return; while (this.sp.length < PARTS && done >= (this.sp.length + 1) / PARTS * this.L){ const x = (this.sp.length + 1) / PARTS * this.L; this.sp.push(Math.round((this.t + (t - this.t) * (x - this.d) / (done - this.d) - this.t0) * 10) / 10); } this.d = done; this.t = t; }
  result(at){ return this.sp.length < PARTS ? null : { c:this.id, at, t:this.sp[PARTS - 1], w:this.n ? Math.round(this.w / this.n) : null, sp:this.sp }; }
}

// every climb ridden from foot to top in a saved ride; climbs: [{ id, name, a: [lat, lng], b: [lat, lng], length }]
export function findClimbs(rows, began, climbs){
  const out = []; for (let i = 0; i < rows.length;){
    const name = rows[i].lap; let j = i; while (j < rows.length && rows[j].lap === name) j++; const first = rows[i], last = rows[j - 1], from = i; i = j; if (!name || j - from < 20) continue;
    const c = climbs.find(c => c.name === name && metres(c.a, [first.lat, first.lng]) < 40 && metres(c.b, [last.lat, last.lng]) < 40); if (!c) continue;
    const over = metres(c.a, [first.lat, first.lng]), k = (c.length - over - metres(c.b, [last.lat, last.lng])) / Math.max(1, last.dist - first.dist), v = r => rows[r + 1] ? Math.max(0, rows[r + 1].dist - rows[r].dist) : 0; // k: the logged distance and the road's own differ by a hair
    const run = new Run(c.id, c.length).begin(over, first.elapsed, v(from)); for (let r = from; r < j; r++) run.to(over + (rows[r].dist - first.dist) * k, rows[r].elapsed, +rows[r].power || 0);
    const speed = Math.max(.5, v(j - 2)); run.to(c.length + .01, last.elapsed + metres(c.b, [last.lat, last.lng]) / speed); const o = run.result(began + first.elapsed * 1000); if (o) out.push(o);
  }
  return out;
}

export class Climbs {
  // key: where this device keeps what it has already read, so each saved ride is downloaded once
  constructor(key){ this.key = key; this.rides = {}; try { this.rides = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch(_){} }
  keep(){ try { localStorage.setItem(this.key, JSON.stringify(this.rides)); } catch(_){} }
  add(ride, list){ (this.rides[ride] ||= []).push(...list); this.keep(); }
  // reads the rides this device has not seen yet, newest first, and says whether it could read them all. Their names start with the place they were ridden in
  async read(supabase, user, climbs, places, changed){
    const { data, error } = await supabase.from('completed_rides').select('id,started_at,workout_name').eq('user_id', user).or(places.map(n => 'workout_name.ilike."'+n+':%"').join(',')).order('started_at', { ascending:false }).limit(1000); if (error || !data) return false;
    const has = new Set(data.map(r => r.id)); let gone = false; for (const k of Object.keys(this.rides)) if (!has.has(k)){ delete this.rides[k]; gone = true; } if (gone){ this.keep(); changed(); } // deleted from history
    for (const r of data){ if (this.rides[r.id]) continue; const { data:d, error:e } = await supabase.from('completed_rides').select('samples').eq('id', r.id).eq('user_id', user).maybeSingle(); if (e) return false; const list = d ? findClimbs(d.samples || [], Date.parse(r.started_at), climbs) : []; this.rides[r.id] = list; this.keep(); if (list.length) changed(); }
    return true;
  }
  // attempts on one climb, oldest first, each with the id of its ride
  of(id){ const one = c => SAME[c] || c; return Object.entries(this.rides).flatMap(([ride, l]) => l.filter(a => one(a.c) === one(id)).map(a => ({ ...a, ride }))).sort((a, b) => a.at - b.at); }
  best(id){ return this.of(id).reduce((m, a) => !m || a.t < m.t ? a : m, null); }
}

// the climb being ridden now
export class Attempt {
  constructor(climbs, ride, count){ this.all = climbs; this.ride = ride; this.count = count; } // count: false when just looking around
  // the rider turned onto another road, which may go on up the same climb: the metres are counted anew, the time runs on
  onto(route, s, dir){ this.s = s; if (!this.c) return; const c = route.climbsFor(dir).find(c => c.id === this.c.id); if (c) this.c = { ...this.c, a:c.a, b:c.b }; else this.c = this.run = null; }
  update(ride, t, watts, now){
    const c = ride.climb, id = c && c.id, jump = this.s != null && Math.abs(ride.s - this.s) > 200, was = this.s; this.s = ride.s; let done = null;
    if (this.c && (id !== this.c.id || jump)){ // over the top, or turned round
      const past = (ride.s - this.c.b) * Math.sign(this.c.b - this.c.a); if (this.run && !jump && past >= 0 && past < 60){ this.run.to(this.c.length + .01, t - Math.min(1.5, past / Math.max(.5, ride.v))); const a = this.run.result(now - (t - this.run.t0) * 1000); if (a){ done = { climb:this.c, attempt:a, before:this.all.of(this.c.id) }; if (this.count) this.all.add(this.ride, [a]); } }
      this.c = this.run = null;
    }
    if (c && !this.c){ this.c = c; this.pb = this.all.best(c.id); this.run = !jump && c.done < 30 && (was == null || (c.a - was) * ride.dir >= -30) ? new Run(c.id, c.length).begin(c.done, t, ride.v) : null; }
    else if (c && this.run) this.run.to(c.done, t, watts);
    return done;
  }
  // seconds behind the best at this point (minus: ahead), or null
  get gap(){ if (!this.run || !this.pb) return null; const x = this.run.d / this.run.L * PARTS, i = Math.min(PARTS - 1, Math.floor(x)), a = i ? this.pb.sp[i - 1] : 0, b = this.pb.sp[i]; return this.run.t - this.run.t0 - (a + (b - a) * Math.min(1, x - i)); }
  // how far up the best ride was after the same time, 0 to 1
  get ghost(){ if (!this.run || !this.pb) return null; const t = this.run.t - this.run.t0, i = this.pb.sp.findIndex(v => v > t); if (i < 0) return 1; const a = i ? this.pb.sp[i - 1] : 0; return (i + (t - a) / (this.pb.sp[i] - a)) / PARTS; }
}
