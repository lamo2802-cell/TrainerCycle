// The crit race on the page: how it is set up, the panel over the ride, what is called out, and the results.
// The race itself is world3d/race.js.
import { clock } from './world-hud.js?v=6';
import { showSheet } from './sheet.js?v=3';

export const nth = n => n+(n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const LEVELS = { easy:'Easier', club:'Even', hard:'Tough' };
const css = c => 'rgb('+c.map(v => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2) * .96)).join(' ')+')';
const names = l => l.length < 3 ? l.join(' and ') : l.length === 3 ? l[0]+', '+l[1]+' and '+l[2] : l.length+' riders';
const who = o => o.me ? 'You' : o.name, secs = s => s < 60 ? Math.max(1, Math.round(s))+' s' : clock(s);
// the streets of the circuit, in metres from the line
const where = m => m < 620 || m >= 2260 ? 'on the High Street' : m < 800 ? 'on the way down Town Hill' : m < 1060 ? 'on the climb of Town Hill' : m < 1220 ? 'at the top of Town Hill' : m < 1720 ? 'on South View' : m < 1880 ? 'on the rise at the end of South View' : 'on Appleby Lane';

// ---- over the ride
const HTML = `<div class="rc-t"><div><b data-k="pos"></b><span data-k="of"></span></div><div><b data-k="left"></b><span data-k="more"></span></div></div>
<div class="rc-w" data-k="box"><b><u data-k="need"></u><i data-k="unit"></i></b><span data-k="how"></span></div>
<div class="rc-k"><span>Your tank</span><i><u data-k="tank"></u></i><em data-k="pct"></em></div>
<ol class="rc-l" data-k="list"></ol>`;
export class RacePanel {
  constructor(hud, race, hudObj){
    this.r = race; this.hud = hudObj; const el = this.el = document.createElement('section'); el.className = 'hd-rc'; el.setAttribute('aria-label', 'Race'); el.innerHTML = HTML; hud.querySelector('.hd-top').append(el); this.k = Object.fromEntries([...el.querySelectorAll('[data-k]')].map(e => [e.dataset.k, e])); this.last = {}; this.queue = []; this.next = 0; this.listAt = 0; this.free = 0;
    this.rows = race.riders.map(o => { const li = document.createElement('li'); li.innerHTML = '<i></i><em></em><b></b><span></span>'; li.children[0].style.background = o.me ? 'var(--accent)' : css(o.jersey); li.children[1].textContent = o.no; li.children[2].textContent = who(o); if (o.me) li.className = 'me'; this.k.list.append(li); return li; });
    const own = hud.querySelector('#hRd'), road = own.parentElement; this.dots = race.riders.map(o => { if (o.me) return null; const i = document.createElement('i'); i.className = 'hd-dot rc-dot'; i.style.background = css(o.jersey); road.insertBefore(i, own); return i; });
    document.body.classList.add('rc-on');
  }
  text(k, v){ if (this.last[k] !== v){ this.last[k] = v; this.k[k].textContent = v; } }
  update(ride, now, say){
    this.call(now, say); if (now < this.next) return; this.next = now + 200; const r = this.r, M = r.me, N = r.riders.length, st = r.phase === 'end' ? r.standings() : null, pos = st ? st.findIndex(x => x.o.me) + 1 : M.pos;
    this.text('pos', nth(pos)); this.text('of', 'of '+N);
    if (M.done){ this.text('left', clock(M.done.t)); this.text('more', 'finished'); } else if (r.final){ const n = Math.max(1, r.final - Math.floor(M.s / r.L)), m = Math.max(0, r.final * r.L - M.s); this.text('left', n > 1 ? n+' laps' : m > 995 ? 'Last lap' : Math.round(m / 10) * 10+' m'); this.text('more', 'to go'); }
    else if (r.phase === 'roll' || r.phase === 'line'){ this.text('left', r.warm ? 'Neutral' : 'Rolling'); this.text('more', r.warm ? 'lap to warm up' : 'start'); } else { this.text('left', clock(Math.max(0, r.minutes * 60 - r.clock))); this.text('more', '+ '+r.extra+' laps'); }
    // the one number to ride by
    const y = r.ahead, d = r.gapUp, box = this.k.box; let need = '', how, mood = ''; const G = r.groups[M.g], tail = G[M.at + 1];
    if (M.done){ how = 'Race over. Spin the legs out'; }
    else if (y && d < 40 && y.s > M.s && !(d > 14 && M.at === 0 && G.length > 3)){ need = Math.round(M.need / 5) * 5; const save = Math.round((1 - M.air) * 80 / 5) * 5; if (d < 4.5) how = 'holds '+y.name+'’s wheel'+(save >= 10 ? ' · saving '+save+'%' : ''); else { how = 'to close '+Math.round(d - 2)+' m to '+y.name; mood = d > 9 ? 'bad' : 'warn'; } if (d < 4.5) mood = 'good'; }
    else if (M.at === 0 && tail){ how = tail.name+' is on your wheel. You do the work here'; mood = 'warn'; }
    else if (M.g > 0){ const a = r.groups[M.g - 1], z = a[a.length - 1]; how = secs((z.s - M.s) / Math.max(4, M.v))+' behind '+(a.length > 1 ? 'a group of '+a.length : z.name); mood = 'bad'; }
    else { const b = r.groups[1]; how = b ? 'Alone in front, '+secs((M.s - b[0].s) / Math.max(4, b[0].v))+' clear' : 'Out in front'; mood = 'good'; }
    this.text('need', String(need)); this.text('unit', need === '' ? '' : 'W'); this.text('how', how); if (this.mood !== mood){ this.mood = mood; box.className = 'rc-w '+mood; }
    const f = M.w / M.W; this.k.tank.style.transform = 'scaleX('+f.toFixed(3)+')'; this.k.tank.className = f < .2 ? 'low' : f < .45 ? 'mid' : ''; this.text('pct', Math.round(f * 100)+'%');
    this.dots.forEach((e, i) => { if (!e) return; const o = r.riders[i], u = ((o.s % r.L) + r.L) % r.L; e.style.transform = `translate(${(u / r.L * e.parentElement.clientWidth).toFixed(1)}px,${(this.hud.ry(ride.w.route.at(u, this.q ||= {}).y) * e.parentElement.clientHeight).toFixed(1)}px)`; });
    if (now > this.listAt){ this.listAt = now + 600; this.list(st, pos); }
  }
  // everybody in order; a line between groups says how far apart they are. The leader and the eight around you, on small screens only the nearest
  list(st, pos){
    const r = this.r, order = st ? st.map(x => x.o) : r.sorted, from = Math.max(0, Math.min(pos - 5, order.length - 8)); order.forEach((o, i) => { const li = this.rows[o.i], up = order[i - 1], gap = up && !st ? up.s - o.s : 0, v = Math.max(4, o.v); li.style.order = i; const out = i && (i < from || i > from + 7), skip = i && i === from && i > 1; li.classList.toggle('out', out); li.classList.toggle('near', Math.abs(i + 1 - pos) < 2 || (pos === 1 && i === 2) || (pos === order.length && i === order.length - 3));
      const lap = !st && i ? Math.floor((order[0].s - o.s) / r.L) : 0, t = st ? (i ? st[i].laps < st[0].laps ? '+'+(st[0].laps - st[i].laps)+' lap'+(st[0].laps - st[i].laps > 1 ? 's' : '') : '+'+(st[i].t - st[0].t).toFixed(1) : clock(st[0].t)) : lap ? '+'+lap+' lap'+(lap > 1 ? 's' : '') : skip && o.g > 0 ? '+'+secs((order[0].s - o.s) / v) : gap > 14 ? '+'+secs(gap / v) : ''; if (li.lastChild.textContent !== t) li.lastChild.textContent = t; li.classList.toggle('gap', gap > 14 || skip); });
  }
  // what happens in the race, one thing at a time; what matters most does not wait
  call(now, say){
    for (const e of this.r.events.splice(0)){ const c = this.words(e); if (c) this.queue.push({ ...c, at:now }); } this.queue = this.queue.filter(c => c.big || now - c.at < 5000); if (!this.queue.length) return; const i = Math.max(0, this.queue.findIndex(c => c.big)), c = this.queue[i]; if (!c.big && now < this.free) return; if (c.big && now < this.free - 3500) return; this.queue.splice(i, 1); this.free = now + 6000; say(c);
  }
  words({ kind, who:o, ...e }){
    const n = o && who(o), M = this.r.me, tag = o && !o.me ? 'Number '+o.no+', '+o.club : '', here = o && Math.abs(o.s - M.s) < 60;
    switch (kind){
      case 'neutral': return { t:'Neutral lap', n:'Ride along and warm up. Racing starts at the line', big:1 };
      case 'roll': return { t:'Rolling out', n:'Find a wheel. The race is on in a moment', big:1 };
      case 'on': return { t:'Race on!', n:this.r.minutes+' minutes, then '+this.r.extra+' laps. Good luck', big:1, sound:'on' };
      case 'attack': return { t:n+' attacks!', n:tag };
      case 'drive': return { t:n+' drives it up the climb', n:'Stay near the front. This is where it can split' };
      case 'goes': return o.me ? null : { t:n+' goes '+(e.with.me ? 'with you' : 'after '+e.with.name), n:tag };
      case 'away': return M.g > 0 ? { t:names(e.who2.map(who))+' '+(e.who2.length > 1 ? 'are' : 'is')+' away', n:secs(e.secs)+' ahead. Chase, or let the others do it?' } : null;
      case 'clear': return { t:e.who2.length > 1 ? 'You are away with '+names(e.who2.filter(x => !x.me).map(who)) : 'You have a gap', n:secs(e.secs)+' on the rest' };
      case 'together': return { t:'All together again', n:'Somebody will try now' };
      case 'blown': return here || o.g === M.g ? { t:n+' is cooked', n:'Nothing left for now' } : null;
      case 'prime': return { t:'Prime next time round', n:'A prize for whoever is first over the line. It costs energy', big:1, sound:'bell' };
      case 'primewon': return { t:o.me ? 'You take the prime!' : n+' takes the prime', n:o.me ? 'Now get your breath back' : tag };
      case 'togo': return { t:e.n+' laps to go', n:'Think about where you want to be', big:1 };
      case 'bell': return { t:'Last lap!', n:'Last time up Town Hill', big:1, sound:'bell' };
      case 'sprint': return { t:n+' goes for the line!', n:'', big:1 };
      case 'won': return o.me ? null : { t:n+' wins', n:tag+(M.done ? '' : '. You finish next time over the line'), big:1 };
      default: return null; // finish: the results say it
    }
  }
  close(){ this.el.remove(); this.dots.forEach(d => d?.remove()); document.body.classList.remove('rc-on'); }
}
// the bell for the last lap, and a short horn for the start
export function ring(A, kind){
  if (!A) return; try { const t = A.currentTime, one = (hz, at, len, vol, type = 'sine') => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = hz; g.gain.setValueAtTime(.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + .008); g.gain.exponentialRampToValueAtTime(.0001, t + at + len); o.connect(g); g.connect(A.destination); o.start(t + at); o.stop(t + at + len + .05); };
    if (kind === 'bell') for (let i = 0; i < 6; i++) for (const [k, v, l] of [[1, .05, 1.1], [2.01, .035, .8], [2.76, .03, .6], [5.4, .012, .3]]) one(640 * k, i * .34, l, v); else for (const hz of [392, 494]) one(hz, 0, .7, .03, 'triangle'); } catch(_){}
}

// ---- afterwards
export function raceSummary(race){
  const s = race.story(), M = race.me, st = s.st, N = st.length, t = M.stat, total = race.clock || 1, mine = st[s.place - 1], won = s.won, gap = mine.t - st[0].t, down = st[0].laps - mine.laps, second = st[1]; let how;
  const togo = s.left > race.L * 1.05 ? Math.round(s.left / race.L)+' laps to go' : Math.round(s.left / 100) * 100+' m to go';
  if (s.place === 1) how = s.when == null || s.left < 420 ? 'You beat '+second.o.name+' in the sprint, by '+(second.t - mine.t).toFixed(1)+' seconds.' : 'You got away from '+s.rival.name+' '+where(s.m)+' with '+togo+', and nobody saw you again.';
  else if (s.when == null) how = won.name+' was gone from the start.'; else if (s.left < 420 && !down) how = won.name+' beat you in the sprint, by '+gap.toFixed(1)+' seconds.'; else how = 'The race was lost to '+won.name+' on lap '+Math.max(1, s.lap)+', '+where(s.m)+', with '+togo+'. That was the last time you were together.';
  const most = race.riders.every(o => o.me || o.stat.front <= t.front), end = M.w / M.W; let tip;
  if (s.place === 1) tip = 'Now try it a level up, or win it another way.';
  else if (most && t.front > 150) tip = 'You were on the front for '+clock(t.front)+', longer than anybody. Ease off there and make the others come through.';
  else if (t.low < .06) tip = 'You ran your tank dry. Pick one or two efforts, and sit in between them.';
  else if (end > .4) tip = 'You finished with '+Math.round(end * 100)+'% of your tank left. Go earlier, or go harder at the end.';
  else if (t.sit / total < .45) tip = 'You had shelter for only '+Math.round(t.sit / total * 100)+'% of the race. Closer to the wheels, the same speed costs far less.';
  else tip = { sprinter:won.name+' is a sprinter. Next time, make it hard on Town Hill before the finish.', wheelsucker:won.name+' is a wheelsucker. Go early, when nobody wants to lead.', attacker:won.name+' is an attacker. When one like that goes, go along.', climber:won.name+' is a climber. Be near the front at the foot of Town Hill.', diesel:won.name+' is a diesel. Riders like that make the best wheels to sit on.', gambler:won.name+' is a gambler, who goes when it slows down. That is when to watch the others.' }[won.key];
  return { place:s.place, of:N, how, tip, st, title:'Crit race, '+nth(s.place)+' of '+N, winner:won.me ? 'me' : won.key };
}
export function results(race, { real, onSave, onAgain }){
  const s = raceSummary(race), M = race.me, box = document.createElement('div'), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }; box.className = 'rc-res'; box.append(el('p', 'rc-how', s.how));
  const table = el('table'), body = el('tbody'); table.innerHTML = '<thead><tr><th>Place</th><th>Rider</th><th>Time</th></tr></thead>';
  s.st.forEach((x, i) => { const o = x.o, tr = el('tr', o.me ? 'me' : ''), a = el('td', '', String(i + 1)), b = el('td'), c = el('td', '', !i ? clock(x.t) : x.laps < s.st[0].laps ? '+'+(s.st[0].laps - x.laps)+' lap'+(s.st[0].laps - x.laps > 1 ? 's' : '') : '+'+(x.t - s.st[0].t).toFixed(1)+' s'), dot = el('i'); dot.style.background = o.me ? 'var(--accent)' : css(o.jersey);
    b.append(dot, el('b', '', (o.me ? 'You' : o.name)+' · '+o.no), el('span', '', o.me ? 'On the front '+clock(o.stat.front)+', in shelter '+clock(o.stat.sit) : o.S.name+'. '+[o.stat.goes ? 'Attacked '+(o.stat.goes > 2 ? o.stat.goes+' times' : o.stat.goes > 1 ? 'twice' : 'once') : 'Never attacked', o.stat.front > 20 ? clock(o.stat.front)+' on the front' : 'never on the front'].join(', ')+(o.stat.prime ? '. Took '+(o.stat.prime > 1 ? o.stat.prime+' primes' : 'the prime') : ''))); tr.append(a, b, c); body.append(tr); }); table.append(body); box.append(table, el('p', 'rc-tip', s.tip));
  const v = showSheet({ title:s.place === 1 ? 'You won the race!' : 'You finished '+nth(s.place)+' of '+s.of, content:box, buttons:real ? [{ label:'Save ride', value:'save', kind:'primary' }, { label:'Keep riding', value:'on' }] : [{ label:'Race again', value:'again', kind:'primary' }, { label:'Keep riding', value:'on' }], dismissValue:'on' }); v.then(x => { if (x === 'save') onSave(); else if (x === 'again') onAgain(); }); return s;
}
