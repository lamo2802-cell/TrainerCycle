// The on-screen display for TrainerCycle World: the numbers, the climb card and the route profile.
// Text changes a few times a second and the profiles are drawn once, with only a marker moving over them, so the
// display costs the 3D picture next to nothing.

export const ZONES = [{ max:60, c:'#7A8798', n:'Recovery' }, { max:76, c:'#4C8BF5', n:'Endurance' }, { max:91, c:'#3DBE7A', n:'Tempo' }, { max:106, c:'#E8B93D', n:'Threshold' }, { max:121, c:'#F08A3C', n:'VO2 max' }, { max:151, c:'#E5484D', n:'Anaerobic' }, { max:Infinity, c:'#B14AED', n:'Sprint' }];
export const zoneOf = pct => ZONES.findIndex(z => pct < z.max);
// colour of a slope, in percent
export const slopeColour = g => g < -1.5 ? '#5B7FB8' : g < 1.5 ? '#7F8C9B' : g < 4 ? '#3DBE7A' : g < 6.5 ? '#E8B93D' : g < 9 ? '#F08A3C' : '#E5484D';
export const km = (m, d = 1) => (m / 1000).toFixed(d);
export const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? h+':'+String(m).padStart(2, '0')+':'+x : m+':'+x; };
// a gap in time, and how long ago a ride was
export const span = s => { s = Math.round(Math.abs(s)); return s < 60 ? s+' s' : clock(s); };
export const ago = (at, now = Date.now()) => { const d = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : new Date(at).toLocaleDateString('en-GB', { day:'numeric', month:'short', ...(new Date(at).getFullYear() !== new Date(now).getFullYear() ? { year:'numeric' } : {}) }); };

// Heights and slopes between two points of the route, in the direction of travel
export function section(route, from, to, n){
  const o = {}, out = []; for (let i = 0; i <= n; i++) out.push(route.at(from + (to - from) * i / n, o).y);
  const step = Math.abs(to - from) / n; return { y:out, slope:out.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n, i + 1); return (out[b] - out[a]) / ((b - a) * step) * 100; }) };
}
// A filled profile, each piece in the colour of its slope
export function drawProfile(canvas, s, { pad = 6, lo = null, hi = null, base = .18 } = {}){
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(1, Math.round(canvas.clientWidth * dpr)), H = Math.max(1, Math.round(canvas.clientHeight * dpr)); canvas.width = W; canvas.height = H;
  const x = canvas.getContext('2d'), n = s.y.length - 1, min = lo ?? Math.min(...s.y), max = Math.max(hi ?? -1e9, ...s.y, min + 1), p = pad * dpr, y = v => H - (base * H + (v - min) / (max - min) * (H * (1 - base) - p));
  for (let i = 0; i < n; i++){ x.fillStyle = slopeColour((s.slope[i] + s.slope[i + 1]) / 2); x.beginPath(); const a = i / n * W, b = (i + 1) / n * W + .6; x.moveTo(a, H); x.lineTo(a, y(s.y[i])); x.lineTo(b, y(s.y[i + 1])); x.lineTo(b, H); x.fill(); }
  x.lineWidth = 2 * dpr; x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,.92)'; x.beginPath(); s.y.forEach((v, i) => i ? x.lineTo(i / n * W, y(v)) : x.moveTo(0, y(v))); x.stroke();
  return v => y(v) / H; // where a height sits, 0 at the top
}

const HTML = `
<div class="hd-top">
  <div class="hd-pw" data-k="power"><div class="hd-w"><b id="hW">0</b><i>W</i><span id="hK"></span></div>
    <div class="hd-z" id="hZ" aria-hidden="true">${ZONES.map(z => `<i style="--c:${z.c}"></i>`).join('')}</div>
    <div class="hd-3"><div><b id="hC">–</b><span>rpm</span></div><div><b id="hH">–</b><span>bpm</span></div><div><b id="hS">0.0</b><span>km/h</span></div></div></div>
  <div class="hd-sum"><div><b id="hT">0:00</b><span>time</span></div><div><b id="hD">0.0</b><span>km</span></div><div><b id="hU">0</b><span>m climbed</span></div></div>
  <div class="hd-gr"><b id="hG">0%</b><span>gradient</span></div>
</div>
<div class="hd-toast" id="hToast" role="status"></div>
<div class="hd-bot">
  <div class="hd-cl" id="hCl"><div class="hd-ct"><b id="hCn"></b><span id="hCi"></span></div><div class="hd-cp"><canvas id="hCc"></canvas><i class="hd-dot hd-gh" id="hCg"></i><i class="hd-dot" id="hCd"></i></div><div class="hd-pb" id="hCp"><b id="hPt"></b><i id="hPg"></i><span id="hPn"></span></div><div class="hd-cf" id="hCf"></div></div>
  <div class="hd-rt"><div class="hd-ct"><b id="hRn"></b><span id="hRi"></span></div><div class="hd-cp"><canvas id="hRc"></canvas><i class="hd-dot" id="hRd"></i></div></div>
</div>`;

export class Hud {
  constructor(el, { route, ftp, weight }){ this.el = el; el.innerHTML = HTML; this.r = route; this.ftp = ftp; this.kg = weight; this.$ = id => el.querySelector('#'+id); this.last = {}; this.said = new Set(); this.zone = -1; this.shown = null; this.next = 0; }
  text(id, v){ if (this.last[id] !== v){ this.last[id] = v; this.$(id).textContent = v; } }
  // the whole route, left to right in the direction of travel
  layout(dir, from = null){ this.dir = dir; if (from !== null) this.from = from; const L = this.r.length, a = dir > 0 ? this.from || 0 : L, b = dir > 0 ? L : 0; this.ry = drawProfile(this.$('hRc'), section(this.r, a, b, 240), { lo:0 }); this.shown = null; this.next = 0; }
  // the rider turned onto another road: from here on, that one. The profile starts just before the junction
  onto(route, way, ride){ this.r = route; this.layout(ride.dir, ride.first); this.was = null; this.laps = ride.laps; this.toast('To '+way.name, way.end !== way.name ? 'This road goes on to '+way.end : km(way.far)+' km'); }
  climb(c){ // draws a climb once, when it begins
    if (this.shown === c.id) return; this.shown = c.id; const len = Math.abs(c.b - c.a), n = Math.max(12, Math.min(60, Math.round(len / 100))); this.cy = drawProfile(this.$('hCc'), section(this.r, c.a, c.b, n), { base:.12 });
    this.avg = (this.r.at(c.b, {}).y - this.r.at(c.a, {}).y) / len * 100;
  }
  toast(title, note = ''){ const t = this.$('hToast'); t.innerHTML = '<b></b><span></span>'; t.firstChild.textContent = title; t.lastChild.textContent = note; t.classList.add('on'); clearTimeout(this._t); this._t = setTimeout(() => t.classList.remove('on'), 6500); }
  // d: { watts, cadence, hr, elapsed, paused }
  update(ride, d, now){
    if (now < this.next) return; this.next = now + 180; const ring = this.r.circuit; if (!ring && ride.laps && ride.laps !== this.laps){ this.laps = ride.laps; this.toast('Once round', 'Carry on for another lap, or end the ride from the menu'); }
    if (ride.dir !== this.dir){ this.layout(ride.dir); this.was = null; const end = ride.dir > 0 ? ride.s < 400 : ride.s > this.r.length - 400; this.toast(end ? 'You made it to '+this.r.ends[ride.dir > 0 ? 0 : 1] : 'Turned round', end ? 'The end of the road. Ride back, or end the ride from the menu' : this.r.ride.loop ? 'Going round the other way' : 'Now riding to '+this.r.ends[ride.dir > 0 ? 1 : 0]); }
    const w = Math.round(d.watts), g = ride.grade * 100;
    this.text('hW', w); this.text('hK', this.kg ? (w / this.kg).toFixed(1)+' W/kg' : ''); this.text('hC', d.cadence == null ? '–' : Math.round(d.cadence)); this.text('hH', d.hr || '–'); this.text('hS', (ride.v * 3.6).toFixed(1));
    this.text('hT', clock(d.elapsed)); this.text('hD', km(ride.dist)); this.text('hU', Math.round(ride.climbed)); this.g = this.g == null ? g : this.g + (g - this.g) * .4; const r = this.g.toFixed(1); this.text('hG', (r === '-0.0' ? '0.0' : r.replace('-', '−'))+'%');
    const gc = slopeColour(this.g); if (gc !== this.gc){ this.gc = gc; this.$('hG').parentElement.style.setProperty('--c', gc); }
    const z = w > 0 && this.ftp ? zoneOf(w / this.ftp * 100) : -1; if (z !== this.zone){ this.zone = z; [...this.$('hZ').children].forEach((e, i) => e.classList.toggle('on', i === z)); this.$('hW').style.color = z < 0 ? '' : ZONES[z].c === '#7A8798' ? '' : `color-mix(in srgb, ${ZONES[z].c} 72%, #fff)`; }
    // where we are on the whole route
    const L = this.r.length, y = this.r.at(ride.s, {}).y; this.dot('hRd', ride.progress, this.ry(y)); this.text('hRn', ring ? 'Lap '+((ride.laps || 0) + 1)+' · '+clock(ride.lapT) : 'To '+this.r.ends[ride.dir > 0 ? 1 : 0]); this.text('hRi', ring ? (ride.toGo < 995 ? Math.max(0, Math.round(ride.toGo / 10) * 10)+' m' : km(ride.toGo)+' km')+' to the line' : km(Math.max(0, ride.toGo))+' km to go');
    const c = this.r.climbAt(ride.s, ride.dir), n = !c && this.r.nextClimb(ride.s, ride.dir), show = c || n && Math.abs(n.a - ride.s) < 1500 && n; this.$('hCl').classList.toggle('on', !!show);
    if (show){
      this.climb(show); const len = Math.abs(show.b - show.a), done = c ? Math.abs(ride.s - c.a) : 0, top = this.r.at(show.b, {}).y; this.text('hCn', show.name); this.$('hCd').style.display = c ? '' : 'none';
      if (c){ this.dot('hCd', done / len, this.cy(y)); const left = len - done; this.text('hCi', (left < 1000 ? Math.round(left / 10) * 10+' m' : km(left)+' km')+' to the top'); this.text('hCf', Math.max(0, Math.round(top - y))+' m still to climb · average '+this.avg.toFixed(1)+'%'); }
      else { this.text('hCi', 'starts in '+Math.round(Math.abs(show.a - ride.s) / 50) * 50+' m'); this.text('hCf', km(len)+' km · '+Math.round(top - this.r.at(show.a, {}).y)+' m up · average '+this.avg.toFixed(1)+'%'); }
    }
    if (show) this.times(show, c, d.attempt); this.announce(ride);
  }
  // your best on this climb: the numbers before it starts, then how far ahead or behind you are
  times(show, on, a){
    const all = a ? a.all.of(show.id) : [], pb = on && a.pb || a && a.all.best(show.id), gap = on ? a.gap : null; this.$('hCp').classList.toggle('on', !!pb || !!(on && a.run)); const gh = this.$('hCg'); gh.style.display = 'none'; if (!pb && !(on && a.run)) return;
    if (on && a.run) this.text('hPt', clock(a.run.t - a.run.t0)); else this.text('hPt', 'PB '+clock(pb.t));
    const g = gap == null || a.run.d < 60 ? '' : Math.abs(gap) < .5 ? 'level' : span(gap)+(gap < 0 ? ' ahead' : ' behind'); this.text('hPg', g); this.$('hPg').className = gap < 0 ? 'up' : 'down';
    const last = all.slice(-3).reverse().map(x => clock(x.t)).join(', '); this.text('hPn', on && a.run ? (pb ? 'PB '+clock(pb.t) : 'First time up') : on ? 'Timed from the foot' : all.length > 1 ? 'Last: '+last : 'Ridden once, '+ago(pb.at));
    const x = on ? a.ghost : null; if (x != null && x < 1){ gh.style.display = ''; this.dot('hCg', x, this.cy(this.r.at(show.a + (show.b - show.a) * x, {}).y)); }
  }
  // over the top: how it went against the attempts before
  finished({ climb, attempt, before }){
    const t = clock(attempt.t), best = before.reduce((m, a) => Math.min(m, a.t), Infinity), w = attempt.w ? ' · '+attempt.w+' W' : ''; this.top = climb.id; this.shown = null;
    if (!before.length) return this.toast(climb.name+' in '+t, 'Your first time up'+w); if (attempt.t < best) return this.toast('New PB: '+t, climb.name+', '+span(Math.max(1, best - attempt.t))+' faster'+w);
    const place = before.filter(a => a.t < attempt.t).length + 1; this.toast(climb.name+' in '+t, span(attempt.t - best)+' off your PB · '+['', 'best', '2nd', '3rd'][place]+(place > 3 ? place+'th' : '')+' of '+(before.length + 1)+w);
  }
  // over the line on a circuit. best: your best before this lap, null the first time
  lap({ n, t, best }){ const f = s => { const q = Math.round(s * 10); return clock(Math.floor(q / 10))+'.'+q % 10; }, d = best == null ? 0 : t - best; this.toast('Lap '+n+' in '+f(t), best == null ? 'Your first time round. That is the one to beat' : d < 0 ? 'Your best lap, '+Math.max(.1, -d).toFixed(1)+' s faster' : d.toFixed(1)+' s off your best, '+f(best)); }
  dot(id, x, y){ const e = this.$(id), p = e.parentElement; e.style.transform = `translate(${(x * p.clientWidth).toFixed(1)}px,${(y * p.clientHeight).toFixed(1)}px)`; }
  announce(ride){
    const s = ride.s, was = this.was; this.was = s; if (was == null || Math.abs(s - was) > 400 || s === was) return; const past = x => (x - was) * ride.dir > 0 && (s - x) * ride.dir >= 0;
    for (const c of this.r.climbsFor(ride.dir)){ if (past(c.a)) return this.toast(c.name, km(Math.abs(c.b - c.a))+' km climb, '+Math.round(this.r.at(c.b, {}).y - this.r.at(c.a, {}).y)+' m up'); if (past(c.b)){ if (this.top === c.id){ this.top = null; return; } return this.toast('Top of '+c.name, 'Climb done'); } }
    if (!ride.race) for (const p of this.r.places) if (p.s > 200 && past(p.s - 90 * ride.dir) && !this.r.climbsFor(ride.dir).some(c => c.name === p.name && Math.abs(c.b - p.s) < 200)) return this.toast(p.name, p.note || '');
  }
}
