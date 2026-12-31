// The time trial on the page: the panel over the ride, what is called out, the result sheet, and your own bests.
// The ride against the clock itself is world3d/tt.js.
import { clock } from './world-hud.js?v=7';
import { nth } from './world-race.js?v=4';
import { showSheet } from './sheet.js?v=3';
import { MILE, TTS, withLead, startOf } from './world3d/tt-courses.js';
import { WARM, warmStart } from './world3d/tt.js';

export const BIKE = { tt:'TT bike', road:'road bike' };
const css = c => 'rgb('+c.map(v => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2) * .96)).join(' ')+')';
const secs = s => { s = Math.abs(s); return s < 59.5 ? Math.round(s)+' s' : clock(Math.round(s)); };
const updown = g => Math.abs(g) < .5 ? 'level' : secs(g)+(g < 0 ? ' up' : ' down');
const miles = m => (m / MILE).toFixed(m < 9.95 * MILE ? 1 : 0);

// ---- your bests. Every time trial is in the ride it belongs to (first line of its samples); this device keeps a copy,
// so that there is something to ride against without a connection
export class Bests {
  constructor(key){ this.key = key; this.list = []; try { this.list = JSON.parse(localStorage.getItem(key) || '[]') || []; } catch(_){} }
  keep(){ this.list.sort((a, b) => a.d - b.d); try { localStorage.setItem(this.key, JSON.stringify(this.list.slice(-200))); } catch(_){} }
  add(x){ this.list = this.list.filter(o => o.d !== x.d); this.list.push({ ...x, mine:1 }); this.keep(); }
  of(course, bike){ return this.list.filter(x => x.course === course && x.bike === bike && x.t); }
  // the fastest that counts: not one that was stopped with the pause button
  best(course, bike){ return this.of(course, bike).filter(x => !x.paused).reduce((b, x) => !b || x.t < b.t ? x : b, null); }
  async read(supabase, user){
    const { data, error } = await supabase.from('completed_rides').select('started_at,tt:samples->0->tt').eq('user_id', user).like('workout_name', '%time trial, %').order('started_at', { ascending:false }).limit(200); if (error || !data) return;
    const all = data.filter(r => r.tt?.t).map(r => ({ ...r.tt, d:Date.parse(r.started_at) })), has = new Set(all.map(x => x.d)); // what is only here has yet to be sent, or was thrown away
    this.list = [...all, ...this.list.filter(x => x.mine && !has.has(x.d) && Date.now() - x.d < 2 * 864e5)]; this.keep();
  }
}

// ---- over the ride
const HTML = `<div class="rc-t"><div><b data-k="time"></b></div><div><b data-k="left"></b><span>miles to go</span></div></div>
<div class="rc-w" data-k="box"><b><u data-k="gap"></u></b><span data-k="how"></span></div>
<div class="tt-2"><div><b data-k="avg"></b><span>average W</span></div><div><b data-k="est"></b><span data-k="estn"></span></div></div>
<ol class="tt-l" data-k="list"></ol>`;
export class TTPanel {
  constructor(hud, tt){
    this.T = tt; const el = this.el = document.createElement('section'); el.className = 'hd-rc hd-tt'; el.setAttribute('aria-label', 'Time trial'); el.innerHTML = HTML; hud.querySelector('.hd-top').append(el); this.k = Object.fromEntries([...el.querySelectorAll('[data-k]')].map(e => [e.dataset.k, e])); this.last = {}; this.next = 0; this.queue = []; this.free = 0; document.body.classList.add('rc-on', 'tt-on');
  }
  text(k, v){ if (this.last[k] !== v){ this.last[k] = v; this.k[k].textContent = v; } }
  update(ride, now, say, beep){
    this.call(now, say, beep); if (now < this.next) return; this.next = now + 100; const T = this.T, d = T.done, box = this.k.box;
    this.text('time', T.held ? '0:00' : clock(d ? d.t : T.t)); this.text('left', miles(Math.max(0, T.m - (d ? T.m : Math.max(0, T.d || 0))))); this.text('avg', String(Math.round(d ? d.w : T.avg))); this.text('est', d ? (d.v * 3.6).toFixed(1) : T.est ? clock(T.est) : '–'); this.text('estn', d ? 'average km/h' : 'est. finish');
    let gap = '', how, mood = ''; const g = d ? d.t - (T.best?.t ?? d.t) : T.d > T.m / 100 ? T.gap() : null;
    if (T.best){ how = 'on your best, '+clock(T.best.t); if (g != null){ gap = updown(g); mood = Math.abs(g) < .5 ? 'warn' : g < 0 ? 'good' : 'bad'; } else gap = clock(T.best.t); if (g == null) how = 'is your best here'; } else how = d ? 'Your first time here is on the board' : 'Your first one here: a steady effort beats a fast start';
    this.text('gap', gap); this.text('how', how); if (this.mood !== mood){ this.mood = mood; box.className = 'rc-w '+mood; }
    this.rows(ride);
  }
  // the splits so far, the last three, and whoever you are chasing or holding off
  rows(ride){
    const T = this.T, k = T.sp.length, step = 4, out = []; for (let n = 1; n * step <= k && n * step < 20; n++) out.push({ a:miles(T.m * n / 5).replace('.0', '')+' mi', b:clock(T.sp[n * step - 1]), c:T.best ? sign(T.sp[n * step - 1] - T.best.sp[n * step - 1]) : '', good:T.best && T.sp[n * step - 1] <= T.best.sp[n * step - 1] });
    const list = out.slice(-3), d = T.d || 0; if (T.live && d > 100){ const by = o => o.t && d < T.m ? (T.slot - o.slot) * 60 + T.t - T.timeAt(o, d) : null; // seconds since they were where you are now; less than nothing: they have yet to get here
      let front = null, back = null; for (const o of T.rivals){ const s = by(o); if (s == null) continue; if (s > 0 && (!front || s < front[1]) && T.where(o, this.q ||= {}).d !== null && this.q.d < T.m) front = [o, s]; if (s < 0 && (!back || s > back[1]) && T.clock > o.slot * 60) back = [o, s]; }
      if (front) list.push({ dot:css(front[0].jersey), a:front[0].name, b:secs(front[1])+' ahead', c:'' }); if (back) list.push({ dot:css(back[0].jersey), a:back[0].name, b:secs(back[1])+' behind', c:'' }); }
    const html = JSON.stringify(list); if (html === this.html) return; this.html = html; const ol = this.k.list; ol.textContent = ''; for (const r of list){ const li = document.createElement('li'); for (const [t, v] of [['b', r.a], ['span', r.b], ['em', r.c]]){ const e = document.createElement(t); e.textContent = v; li.append(e); } if (r.dot){ const i = document.createElement('i'); i.style.background = r.dot; li.firstChild.prepend(i); li.className = 'who'; } else if (r.c) li.className = r.good ? 'good' : 'bad'; ol.append(li); }
  }
  // one thing at a time; the splits go before the others on the road
  call(now, say, beep){
    for (const e of this.T.events.splice(0)){ if (e.kind === 'count'){ if (e.n <= 5) beep(880, 110); this.onCount?.(e.n); continue; } if (e.kind === 'go'){ beep(1320, 600); this.onCount?.(0); } const c = this.words(e); if (c) this.queue.push({ ...c, at:now }); } this.queue = this.queue.filter(c => c.big || now - c.at < 5000);
    if (!this.queue.length) return; const i = Math.max(0, this.queue.findIndex(c => c.big)), c = this.queue[i]; if (now < this.free - (c.big ? 3500 : 0)) return; this.queue.splice(i, 1); this.free = now + 6000; say(c);
  }
  words({ kind, who, n, t, gap, by }){
    const T = this.T, min = by === 1 ? 'a minute' : by+' minutes'; switch (kind){
      case 'go': return { t:'Go!', n:T.tilt > .17 ? 'Find a rhythm you can hold to the top' : 'Build up to it. The first mile always feels easy', big:1 };
      case 'split': return { t:(m => m === '1' ? '1 mile' : m+' miles')(miles(T.m * n / 5).replace('.0', ''))+' in '+clock(t), n:gap == null ? Math.round(T.avg)+' W so far' : (Math.abs(gap) < .5 ? 'Level with' : secs(gap)+(gap < 0 ? ' up on' : ' down on'))+' your best', big:1 };
      case 'catch': return { t:'You catch '+who.name, n:who.slot < T.slot ? 'Started '+min+' before you' : 'Past you earlier, and now behind you again' };
      case 'caught': return { t:who.name+' comes past', n:who.slot > T.slot ? 'Started '+min+' after you. Let them go and ride your own ride' : 'Back in front of you' };
      default: return null;
    }
  }
  close(){ this.el.remove(); document.body.classList.remove('rc-on', 'tt-on'); }
}
const sign = g => (g <= 0 ? '−' : '+')+(Math.abs(g) < 59.5 ? Math.abs(g).toFixed(Math.abs(g) < 10 ? 1 : 0) : clock(Math.round(Math.abs(g))));

// ---- afterwards
// how evenly the power was shared out, over the five parts of the course
export function pacing(T){
  const f = T.fifths(), avg = T.done.w || 1, part = (a, b) => { let w = 0, t = 0; for (const x of f.slice(a, b)){ w += x.w * x.t; t += x.t; } return w / t; }, first = part(0, 2) / avg - 1, last = part(3, 5) / avg - 1, off = Math.max(...f.map(x => Math.abs(x.w / avg - 1))), p = x => Math.round(Math.abs(x) * 100)+'%'; let text;
  if (first > .03 && last < -.02) text = 'You started too hard: '+p(first)+' over your average for the first two fifths, and '+p(last)+' under it at the end. Hold back a little more early on and the same legs go faster.';
  else if (last > .04 && first < -.02) text = 'You had plenty left: '+p(last)+' over your average at the end. You can start a little harder next time.';
  else if (off < .035) text = 'Very evenly paced. No part of it was more than '+Math.max(1, Math.round(off * 100))+'% off your average.'; else text = 'Fairly even, with your power within '+p(off)+' of the average in every part.';
  return { f, avg, text };
}
export function summary(T){ const st = T.rivals.length ? T.standings() : null, place = st ? st.findIndex(x => x.me) + 1 : null, was = T.best, pb = !T.paused && (!was || T.done.t < was.t); return { st, place, of:st?.length || null, pb, was }; }
export const title = T => T.miles+' mile time trial, '+(T.done ? clock(T.done.t) : 'not finished');
export const facts = T => ({ course:T.course, bike:T.bike, ...(T.done ? { t:Math.round(T.done.t * 10) / 10, w:T.done.w, sp:T.sp.map(x => Math.round(x * 10) / 10), ...(T.rivals.length ? { place:summary(T).place, of:T.rivals.length + 1 } : {}) } : {}), ...(T.paused ? { paused:1 } : {}) });
export function ttResults(T, { real, onSave, onAgain }){
  const s = summary(T), P = pacing(T), d = T.done, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }, box = el('div', 'rc-res tt-res'), t = clock(d.t)+'.'+Math.floor(d.t * 10) % 10;
  box.append(el('p', 'rc-how', (s.place ? nth(s.place)+' of '+s.of+'. ' : '')+(T.paused ? 'You stopped the clock on the way, so this one doesn\'t count as a best.' : !s.was ? 'Your first time here on the '+BIKE[T.bike]+', so that is the one to beat.' : s.pb ? secs(Math.max(1, s.was.t - d.t))+' faster than your best before, '+clock(s.was.t)+'.' : secs(d.t - s.was.t)+' off your best, '+clock(s.was.t)+'.')));
  const n = el('div', 'tt-n'); for (const [v, l] of [[t, 'time'], [d.w+' W', 'average power'], [(d.v * 3.6).toFixed(1), 'km/h']]){ const x = el('div'); x.append(el('b', '', v), el('span', '', l)); n.append(x); } box.append(n);
  // the pacing: one bar for each fifth, against the average
  box.append(el('h3', '', 'Your pacing')); const g = el('div', 'tt-p'), top = Math.max(...P.f.map(x => x.w), 1); P.f.forEach((x, i) => { const c = el('div'), bar = el('i'), gone = s.was?.sp ? x.t - (s.was.sp[i * 4 + 3] - (i ? s.was.sp[i * 4 - 1] : 0)) : null; bar.style.height = Math.max(6, (x.w / top - .5) * 2 * 100)+'%'; const h = el('div', 'tt-b'); h.append(bar); c.append(h, el('b', '', x.w+' W'), el('span', '', clock(x.t)), el('span', gone == null ? '' : gone <= 0 ? 'up' : 'down', gone == null ? miles(T.m * (i + 1) / 5)+' mi' : sign(gone))); g.append(c); }); box.append(g, el('p', 'rc-tip', P.text));
  if (s.st){ box.append(el('h3', '', 'Result sheet')); const table = el('table'), body = el('tbody'); table.innerHTML = '<thead><tr><th>Place</th><th>Rider</th><th>Time</th></tr></thead>'; s.st.forEach((x, i) => { const tr = el('tr', x.me ? 'me' : ''), b = el('td'), dot = el('i'); dot.style.background = x.me ? 'var(--accent)' : css(x.o.jersey); b.append(dot, el('b', '', x.me ? 'You · '+T.no : x.o.name+' · '+x.o.no), el('span', '', x.w+' W'+(x.me ? '' : ' · '+x.o.club))); tr.append(el('td', '', String(i + 1)), b, el('td', '', clock(x.t))); body.append(tr); }); table.append(body); box.append(table); }
  const v = showSheet({ title:s.pb && s.was ? 'New best: '+clock(d.t) : clock(d.t)+' for '+T.miles+' miles', content:box, buttons:real ? [{ label:'Save ride', value:'save', kind:'primary' }, { label:'Keep riding', value:'on' }] : [{ label:'Ride it again', value:'again', kind:'primary' }, { label:'Keep riding', value:'on' }], dismissValue:'on' }); v.then(x => { if (x === 'save') onSave(); else if (x === 'again') onAgain(); });
}
// ---- before it: the course with ten minutes of road in front of the start line
// loading: the function that makes a route of a ride. Gives that route and where on it to begin
export async function warmRoute(short, load, rider){ const route = await load(withLead(short.ride)); startOf(route, short); return { route, start:warmStart(route, rider) }; }
export { TTS, WARM };
