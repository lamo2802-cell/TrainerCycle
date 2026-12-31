// The finish of a crit race once more, seen from the roadside. Film keeps where everybody was over the last metres while the
// race is on; Replay puts them back there and points the cameras. The ride itself goes on underneath: nothing of it stops,
// it is only not shown. No 3D library here, so tools can check the film without a picture. What is written over it: world-replay.js
export const LAST = 200; // metres before the line where it begins
const RUN = 12, EVERY = .05, KEYS = ['s', 'v', 'lat', 'p', 'f', 'air', 'go'], OWN = ['stand', 'cadS', 'phase', 'dist', 'roll', 'watts', 'sprint'], N = KEYS.length; // a run-in before the 200 metres; seconds between two pictures; what is kept of everybody, and of you besides
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);

export class Film {
  constructor(race) { this.q = race; this.rows = []; this.n = race.riders.length; }
  // one picture, if it is one of those that matter: the front of the race from the last metres on, and you on yours
  take(ride) {
    const q = this.q, M = q.me, t = q.clock, last = this.rows[this.rows.length - 1]; if (!q.final || last && t - last.t < EVERY - 1e-6) return;
    const s = ride.s - (q.off ?? 0), first = q.phase === 'end' ? (this.won ??= t, t - this.won < 16) : q.final * q.L - Math.max(q.top.s, s) < LAST + RUN + 5;
    const mine = M.done ? t - M.done.t < 9 : q.phase === 'end' && q.L - s % q.L < LAST + RUN + 5; if (!first && !mine) return;
    const a = new Float32Array(this.n * N + OWN.length); q.riders.forEach((o, i) => { for (let k = 0; k < N; k++) a[i * N + k] = KEYS[k] === 'go' ? (o.state === 'sprint' ? 2 : o.state === 'attack' ? 1 : 0) : o[KEYS[k]]; }); a[M.i * N] = s; a[M.i * N + 1] = ride.v; OWN.forEach((k, i) => { a[this.n * N + i] = +(ride[k] || 0); }); this.rows.push({ t, a });
  }
  // where everybody was at a moment: a[] like a row's
  at(t, out) {
    const R = this.rows; let lo = 0, hi = R.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (R[m].t <= t) lo = m; else hi = m; } const A = R[lo], B = R[hi], k = clamp((t - A.t) / Math.max(1e-6, B.t - A.t), 0, 1); for (let i = 0; i < out.length; i++) out[i] = mix(A.a[i], B.a[i], k); return out;
  }
  // when a rider was this far from their finish: along the film backwards from the moment they crossed the line
  when(o, m) { const L = this.q.L, end = o.done.laps * L - m; let i = this.rows.findIndex(r => r.t >= o.done.t); if (i < 0) i = this.rows.length - 1; for (; i > 0; i--) { const a = this.rows[i - 1], b = this.rows[i], u = a.a[o.i * N], v = b.a[o.i * N]; if (b.t - a.t > 1) return b.t; if (u <= end) return mix(a.t, b.t, clamp((end - u) / Math.max(1e-6, v - u), 0, 1)); } return this.rows[0].t; }
  // everybody who is in, in the order of the results
  get finish() { return this.q.riders.filter(o => o.done).sort((a, b) => b.done.laps - a.done.laps || a.done.t - b.done.t); }
  // What to show: the sprint for the win and those who come in right behind, one after the other. If you are not one of them,
  // your own last metres are a second part. Each part: from, to, whom it is about, and how long after the first it was
  parts() {
    const q = this.q, M = q.me, all = this.finish, end = this.rows[this.rows.length - 1]?.t; if (!M.done || !all.length || this.rows.length < 20) return []; const W = all[0], t0 = W.done.t, own = M.done.t;
    const until = (t, span) => { let e = t; for (const o of [...all].sort((a, b) => a.done.t - b.done.t)) if (o.done.t >= e && o.done.t - e < 5 && o.done.t - t < span) e = o.done.t; return e; }; // and those right behind
    const part = (o, e) => ({ a: this.when(o, LAST + RUN), b: Math.min(end, e + 2.2), who: o, late: o.done.t - t0 }), front = until(t0, 14); return own <= front ? [part(W, front)] : [part(W, front), part(M, until(own, 6))];
  }
}

// ---- the cameras, on the right of the road, away from the kerb they ride along: metres from the line, metres in from the edge, height
const CAMS = { road: [-104, .5, 1.55], line: [4.6, .5, 1.75] };
const KEEP = ['s', 'v', 'lat', 'dt', 'moving', 'waves', 'sip', 'spin', 'view', ...OWN];
export class Replay {
  constructor(ride) { this.r = ride; this.film = ride.film; this.parts = this.film.parts(); this.L = this.film.q.L; this.off = this.film.q.off ?? 0; this.a = new Float32Array(this.film.n * N + OWN.length); this.now = this.film.q.riders.map(o => ({ ftp: o.ftp })); this.begin(); }
  begin() { this.k = -1; this.over = false; this.hold = true; this.part(0); }
  part(k) { this.k = k; const p = this.parts[k]; this.t = p.a; this.shot = null; this.rate = 1; this.lead = null; this.read(); this.onPart?.(p, k); }
  get p() { return this.parts[this.k]; }
  read() { this.film.at(this.t, this.a); this.now.forEach((o, i) => { for (let k = 0; k < N; k++) o[KEYS[k]] = this.a[i * N + k]; o.state = o.go > 1.5 ? 'sprint' : o.go > .5 ? 'attack' : 'sit'; }); }
  of(o) { return this.now[o.i]; }
  left(o) { return o.done ? o.done.laps * this.L - this.now[o.i].s : 1e9; } // metres to their finish
  get togo() { return Math.max(0, this.left(this.p.who)); }
  // who is over the line by now
  get in() { return this.film.finish.filter(o => o.done.t <= this.t); }
  // slowly while those it is about cross the line, and whoever crosses it next to them
  pace(dt) {
    let want = 1; const M = this.film.q.me; for (const o of [this.p.who, M]) { if (!o.done) continue; const d = this.left(o), v = Math.max(4, this.now[o.i].v); if (d < v * .75 && d > -v * .45) want = .25; } this.rate += (want - this.rate) * Math.min(1, dt * 9); return this.rate;
  }
  step(dt) {
    if (this.hold || this.over) return 0; const d = Math.min(dt * this.pace(dt), Math.max(0, this.p.b - this.t)); this.t += d; if (this.t >= this.p.b - 1e-4) { if (this.k + 1 < this.parts.length) this.part(this.k + 1); else { this.over = true; this.onOver?.(); } } return d;
  }
  // one picture. The ride's own numbers are put aside for it and put back afterwards
  frame(dt) {
    const r = this.r, kept = KEEP.map(k => r[k]), d = this.step(dt), me = this.film.q.me, base = this.film.n * N; this.read(); const m = this.now[me.i];
    OWN.forEach((k, i) => { r[k] = this.a[base + i]; }); r.sprint = r.sprint > .5; r.s = m.s + this.off; r.v = m.v; r.lat = m.lat; r.dt = d; r.moving = true; r.waves = false; r.sip = -1; r.spin = 0; r.view = 'front';
    this.aim(dt); if (r.crit.crowd && (this.hold || this.fresh)) r.crit.crowd.scan = 0; r.crit.again(d, this); r.place(); r.s = this.here; r.v = r.cadS = r.watts = 0; r.w.route.lane(r.s, 1, r.at); r.crit.applaud(d, this.now.map(o => ({ rel: o.s + this.off - r.s, v: o.v }))); if (r.snd) r.hear(dt); KEEP.forEach((k, i) => { r[k] = kept[i]; });
  }
  // From the roadside a hundred metres out as they come and go by, then at the line. A long lens, which follows the first who
  // is not over the line yet; once nobody near is left, it looks at the line
  aim(dt) {
    const r = this.r, c = r.w.camera, R = r.w.route, who = this.p.who, d = this.left(who), shot = d > -CAMS.road[0] - 26 ? 'road' : 'line', [ds, edge, up] = CAMS[shot], line = who.done.laps * this.L, cut = this.fresh = shot !== this.shot; this.shot = shot; this.here = line + ds + this.off;
    let s = this.now[who.i].s, x = this.now[who.i].lat; if (d < 0) { const next = this.film.finish.filter(o => this.left(o) > 0 && this.left(o) < 45 && o.done.t < this.p.b).sort((a, b) => this.left(a) - this.left(b))[0]; s = next ? this.now[next.i].s : line - 1.5; x = next ? this.now[next.i].lat : 0; s = Math.max(s, line - 45); }
    const L = this.lead; if (!L || cut) this.lead = { s, x, v: 0 }; else if (d >= 0) { L.s = s; L.x += (x - L.x) * Math.min(1, dt * 3); } else { const k = 1 - Math.exp(-dt * 3.2); L.s += (Math.min(s, line - .8) - L.s) * k; L.x += (x - L.x) * k; }
    const h = R.hand, q = R.lane(this.here, 1, this.q ||= {}), side = (R.hw?.[Math.min(R.n - 1, Math.round(R.lap(this.here) / R.step))] ?? 3.2) - edge, px = q.x - q.fz * side, pz = q.z + q.fx * side, py = Math.max(q.y, r.w.terrain.height(px, pz)) + up, a = R.lane(this.lead.s + this.off, 1, this.g ||= {}), tx = a.x - a.fz * this.lead.x * h, tz = a.z + a.fx * this.lead.x * h, ty = a.y + .95, far = Math.hypot(tx - px, tz - pz);
    const tall = c.aspect < 1 ? 1.5 : 1; c.position.set(px, py, pz); c.up.set(0, 1, 0); c.lookAt(tx, ty, tz); c.fov = clamp(2 * Math.atan(2.3 * tall / far) * 180 / Math.PI, 7, 52 * (tall > 1 ? 1.25 : 1)); c.updateProjectionMatrix(); r.w.focus.set(tx, ty, tz); if (cut) r.w.fresh(); this.zoom = c.fov / 50;
  }
  close() { this.r.show = null; this.r.cam.init = false; this.r.w.camera.updateProjectionMatrix(); this.r.w.fresh(); }
}
