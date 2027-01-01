// Full-screen "you did it" moment shown when a session is saved, before the summary page.
// A drawn tick, the session's headline numbers, any new power bests and the training streak.
// First the whole ride plays again in about two seconds (finish-film.js, or the page's own scene), then the numbers come.
// The rest is CSS transforms and opacity only (cheap on old tablets), and all of it is skipped for reduced motion.
import { countUp, newBests, pbLabel, weekStreak } from './motion.js?v=1';
import { powerFilm } from './finish-film.js?v=2';

const CSS = `
.fin{ position:fixed; inset:0; z-index:500; display:flex; align-items:center; justify-content:center; overflow-y:auto;
  padding:max(24px, env(safe-area-inset-top, 0px)) 20px max(24px, env(safe-area-inset-bottom, 0px));
  background:radial-gradient(ellipse 70% 55% at 50% 32%, rgba(69,214,196,.11), transparent 70%), var(--bg, #10141A);
  color:var(--text, #E7ECF2); animation:finFade .35s ease-out both; }
.fin-scene{ position:fixed; inset:0; z-index:0; pointer-events:none; transition:transform 1s cubic-bezier(.3,0,.2,1), opacity .8s ease; }
.fin-scene canvas{ position:absolute; inset:0; width:100%; height:100%; display:block; }
.fin.fin-in .fin-scene{ opacity:.22; } .fin.fin-in .fin-scene.drop{ transform:translateY(30vh); }
.fin-clock{ position:fixed; left:0; right:0; top:14vh; z-index:1; text-align:center; pointer-events:none; transition:opacity .3s, transform .3s; text-shadow:0 2px 24px rgba(8,12,18,.8); }
.fin-clock b{ display:block; font-size:clamp(56px, 15vmin, 190px); font-weight:800; letter-spacing:-.03em; line-height:1.05; font-variant-numeric:tabular-nums; }
.fin-clock small{ font-size:.42em; font-weight:700; letter-spacing:0; margin-left:.18em; color:var(--text-dim, #8C97A6); }
.fin-clock span{ display:block; margin-top:6px; font-size:clamp(15px, 2.4vmin, 30px); color:var(--text, #E7ECF2); }
.fin.fin-in .fin-clock{ opacity:0; transform:translateY(-14px) scale(.94); }
.fin:not(.fin-in) .fin-card, .fin:not(.fin-in) .fin-confetti{ display:none; }
.fin-card{ position:relative; z-index:1; width:100%; max-width:600px; text-align:center; margin:auto; }
.fin-mark{ display:block; overflow:visible; width:76px; height:76px; margin:0 auto 20px; }
.fin-mark{ animation:finPop .7s .72s cubic-bezier(.3,1.7,.5,1) backwards; }
.fin-ring, .fin-tick{ fill:none; stroke:var(--accent, #45D6C4); stroke-linecap:round; stroke-linejoin:round; }
.fin-ring{ stroke-width:2.5; stroke-dasharray:183; stroke-dashoffset:183; transform:rotate(-90deg); transform-origin:32px 32px; animation:finDraw .75s .1s cubic-bezier(.65,0,.35,1) forwards; }
.fin-tick{ stroke-width:3.5; stroke-dasharray:36; stroke-dashoffset:36; animation:finDraw .35s .75s ease-out forwards; }
.fin-halo{ fill:var(--accent, #45D6C4); opacity:0; transform-origin:32px 32px; animation:finHalo 1.1s .85s ease-out; }
.fin-halo + .fin-halo{ animation-delay:1.1s; }
.fin-spark{ stroke:var(--accent, #45D6C4); stroke-width:2.5; stroke-linecap:round; opacity:0; animation:finSpark .6s .85s ease-out; }
.fin-best .fin-spark, .fin-best .fin-ring, .fin-best .fin-tick{ stroke:#F1CF74; } .fin-best .fin-halo{ fill:#F1CF74; }
.fin-rise{ opacity:0; animation:finRise .5s ease-out forwards; }
.fin-kicker{ font-size:12px; font-weight:700; letter-spacing:.1em; text-transform:uppercase; color:var(--accent, #45D6C4); animation-delay:.55s; }
.fin-title{ font-size:clamp(26px, 6vw, 40px); font-weight:700; letter-spacing:-.02em; line-height:1.15; margin:8px 0 6px; animation-delay:.65s; overflow-wrap:anywhere; }
.fin-line{ font-size:14.5px; color:var(--text-dim, #8C97A6); margin:0 0 26px; animation-delay:.75s; }
.fin-stats{ display:grid; border-top:1px solid var(--line, #2A323D); border-bottom:1px solid var(--line, #2A323D); padding:18px 0; margin-bottom:22px; animation-delay:.8s; }
.fin-stat{ animation:finRise .5s calc(.85s + var(--i)*.11s) cubic-bezier(.2,.9,.3,1.2) backwards; }
.fin-stat + .fin-stat{ border-left:1px solid var(--line, #2A323D); }
.fin-stat b{ display:block; font-family:var(--mono, ui-monospace, monospace); font-size:clamp(26px, 5.5vw, 38px); font-weight:700; line-height:1.1; font-variant-numeric:tabular-nums; }
.fin-stat span{ display:block; margin-top:4px; font-size:11px; color:var(--text-dim, #8C97A6); text-transform:uppercase; letter-spacing:.07em; }
.fin-pbs{ display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-bottom:16px; animation-delay:1.15s; }
.fin-pb{ position:relative; overflow:hidden; animation:finPop .6s calc(1.25s + var(--i)*.14s) cubic-bezier(.3,1.6,.5,1) backwards; display:inline-flex; align-items:center; gap:7px; padding:7px 13px; border-radius:999px; font-size:13.5px;
  border:1px solid rgba(232,185,61,.42); background:rgba(232,185,61,.08); color:#F1CF74; }
.fin-pb::after{ content:''; position:absolute; inset:0; background:linear-gradient(100deg, transparent 35%, rgba(255,240,200,.38) 50%, transparent 65%); transform:translateX(-100%); animation:finShine 1s calc(1.8s + var(--i)*.14s) ease-in-out; }
.fin-flame{ transform-origin:50% 90%; animation:finFlame .7s 1.5s ease-in-out 4 alternate; }
.fin-pb svg{ width:14px; height:14px; fill:currentColor; flex-shrink:0; }
.fin-pb s{ color:var(--text-dim, #8C97A6); text-decoration:none; font-size:12px; }
.fin-notes{ display:flex; flex-wrap:wrap; justify-content:center; gap:6px 18px; font-size:13.5px; color:var(--text-dim, #8C97A6); margin-bottom:28px; animation-delay:1.15s; }
.fin-notes span{ display:inline-flex; align-items:center; gap:6px; }
.fin-notes b{ color:var(--text, #E7ECF2); font-weight:600; }
.fin-notes svg{ width:16px; height:16px; flex-shrink:0; }
.fin-feel{ margin:0 0 24px; animation-delay:1.2s; }
.fin-feel p{ margin:0 0 10px; color:var(--text, #E7ECF2); font-size:15px; font-weight:600; }
.fin-feel div{ display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:6px; }
.fin-feel button{ width:auto; min-height:52px; margin:0; padding:6px 2px; border-radius:10px; border:1px solid var(--line, #2A323D); background:var(--panel-2, #1D242D);
  color:var(--text, #E7ECF2); font:inherit; font-size:13px; font-weight:600; line-height:1.2; cursor:pointer; }
.fin-feel button.on{ border-color:var(--accent, #45D6C4); background:rgba(69,214,196,.16); color:var(--accent, #45D6C4); }
.fin-extra{ margin:0 0 24px; animation-delay:1.2s; }
.fin-go{ width:auto !important; min-width:240px; margin:0 auto !important; padding:14px 34px !important; font-size:16px !important; font-weight:600; animation-delay:1.25s; }
.fin-confetti{ position:fixed; inset:0; overflow:hidden; pointer-events:none; z-index:0; }
.fin-confetti i{ position:absolute; bottom:-16px; left:var(--l); opacity:0; will-change:transform; animation:finAcross var(--t) var(--dl) cubic-bezier(.1,.6,.4,1) both; }
.fin-confetti i::before{ content:''; display:block; width:var(--w); height:var(--h); border-radius:1.5px; background:var(--c); will-change:transform; animation:finUp var(--t) var(--dl) both; }
@keyframes finFade{ from{ opacity:0; } to{ opacity:1; } }
@keyframes finDraw{ to{ stroke-dashoffset:0; } }
@keyframes finHalo{ 0%{ opacity:.22; transform:scale(.7); } 100%{ opacity:0; transform:scale(1.5); } }
@keyframes finRise{ from{ opacity:0; transform:translateY(10px); } to{ opacity:1; transform:none; } }
@keyframes finAcross{ 0%{ opacity:0; transform:translateX(0); } 4%{ opacity:1; } 75%{ opacity:.85; } 100%{ opacity:0; transform:translateX(var(--dx)); } }
@keyframes finUp{ 0%{ transform:translateY(0) rotate(0deg); animation-timing-function:cubic-bezier(.1,.7,.4,1); } 32%{ transform:translateY(var(--up)) rotate(calc(var(--r)*.5)); animation-timing-function:cubic-bezier(.5,0,.8,.7); } 100%{ transform:translateY(20px) rotate(var(--r)); } }
@keyframes finPop{ 0%{ opacity:0; transform:scale(.6); } 40%{ opacity:1; } }
@keyframes finSpark{ 0%{ opacity:1; stroke-dasharray:0 30; } 50%{ opacity:1; stroke-dasharray:8 30; stroke-dashoffset:-3; } 100%{ opacity:0; stroke-dasharray:1 30; stroke-dashoffset:-13; } }
@keyframes finShine{ to{ transform:translateX(100%); } }
@keyframes finFlame{ to{ transform:scale(1.18, 1.3) rotate(4deg); } }
@media (max-width:520px){
  .fin-stats{ grid-template-columns:repeat(2, minmax(0, 1fr)) !important; row-gap:16px; }
  .fin-stat:nth-child(odd){ border-left:0; }
  .fin-stats[style*="--n:3"] .fin-stat:last-child{ grid-column:1 / -1; border-left:0; }
}
@media (max-height:560px) and (orientation:landscape){
  .fin-mark{ width:46px; height:46px; margin-bottom:10px; }
  .fin-title{ font-size:26px; margin:4px 0; }
  .fin-stat b{ font-size:28px; }
  .fin-line{ margin-bottom:14px; }
  .fin-stats{ padding:12px 0; margin-bottom:14px; }
  .fin-notes{ margin-bottom:16px; }
  .fin-feel{ margin-bottom:14px; }
  .fin-feel button{ min-height:42px; }
}
/* Big screens and TVs: scale with the height so it reads from the bike. */
@media (min-width:1500px) and (min-height:901px){
  .fin-card{ max-width:min(1100px, 70vw); }
  .fin-mark{ width:11vh; height:11vh; margin-bottom:3vh; }
  .fin-kicker{ font-size:1.7vh; }
  .fin-title{ font-size:5.2vh; }
  .fin-line{ font-size:2.1vh; margin-bottom:4vh; }
  .fin-stats{ padding:3vh 0; margin-bottom:3.4vh; }
  .fin-stat b{ font-size:6.4vh; }
  .fin-stat span{ font-size:1.6vh; }
  .fin-pb, .fin-notes{ font-size:2vh; }
  .fin-pb svg, .fin-notes svg{ width:2.2vh; height:2.2vh; }
  .fin-notes{ margin-bottom:4.5vh; }
  .fin-feel p{ font-size:2.2vh; }
  .fin-feel button{ font-size:1.9vh; min-height:7vh; }
  .fin-go{ font-size:2.2vh !important; padding:1.8vh 5vh !important; }
}
@media (prefers-reduced-motion:reduce){
  .fin, .fin-mark, .fin-rise, .fin-ring, .fin-tick, .fin-halo, .fin-spark, .fin-stat, .fin-pb, .fin-pb::after, .fin-flame{ animation:none !important; opacity:1; stroke-dashoffset:0; }
  .fin-halo, .fin-spark{ opacity:0; }
  .fin-confetti{ display:none; }
}`;

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';
const FLAME = '<svg class="fin-flame" viewBox="0 0 24 24" aria-hidden="true" style="fill:#F08A3C"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.8.3 1.6 1.2 2.6 2.3 2.8C11 8.6 11.2 5.6 12 3z"/></svg>';
const WEEK = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
const PLAN = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--accent, #45D6C4)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CONFETTI = ['#45D6C4', '#4C8BF5', '#E8B93D', '#E7ECF2', '#3DBE7A'];

function fmtTime(sec){
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') : m + ':' + String(s).padStart(2, '0');
}
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function mondayOf(d){ const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; }

// What goes on the screen, worked out from the saved session and the rider's earlier ones.
// ride: the completed_rides record just saved. history: earlier completed_rides rows (all sports).
export function finishFacts(ride, history = [], now = new Date()){
  const all = history.filter(r => r.id !== ride.id).concat([ride]);
  const kj = ride.avg_power != null ? Math.round(ride.avg_power * ride.duration_sec / 1000) : null;
  const stats = [{ v: fmtTime(ride.duration_sec), l: 'Time' }];
  if (ride.tss != null) stats.push({ v: ride.tss, l: 'TSS', count: true });
  if (ride.np != null) stats.push({ v: ride.np, l: 'NP (W)', count: true });
  else if (ride.avg_power != null) stats.push({ v: ride.avg_power, l: 'Avg W', count: true });
  if (kj) stats.push({ v: kj, l: 'kJ', count: true });
  const week = mondayOf(now).getTime();
  const thisWeek = all.filter(r => new Date(r.started_at).getTime() >= week);
  return {
    stats,
    pbs: newBests(ride, all),
    streak: weekStreak(all, now).weeks,
    weekCount: thisWeek.length,
    weekTss: Math.round(thisWeek.reduce((a, r) => a + (Number(r.tss) || 0), 0)),
    plan: !!ride.plan_id
  };
}

// Shows the screen and resolves when the rider moves on.
// opts: { kicker, title, line, button, confetti, keep, feel, onFeel, extra, ftp, scene, clock, stats, bests }
// ftp: for the colours of the replay. scene: a promise of the page's own replay (see finish-film.js). clock: [number, unit, words] that
// count up over the replay instead of the time. stats ([{ v, l, count }]) and bests (words) are for a session without power.
// extra: an element of the page's own, shown above the button (the photos of a World ride).
// feel: the answers to "How did that feel?" ([{ v, label }]). onFeel(v) saves one; if that fails the ride page asks again.
export function showFinish(ride, history, opts = {}){
  if (!document.getElementById('finCss')){ const st = document.createElement('style'); st.id = 'finCss'; st.textContent = CSS; document.head.appendChild(st); }
  const f = finishFacts(ride, history), best = f.pbs.length || (opts.bests || []).length;
  if (opts.stats) f.stats = opts.stats;
  const pbs = f.pbs.map(b => 'New ' + pbLabel(b.d) + ' best · <b>' + b.w + ' W</b> <s>was ' + b.prev + '</s>').concat((opts.bests || []).map(esc));
  const notes = [];
  if (f.plan) notes.push('<span>' + PLAN + 'Plan session done</span>');
  if (f.streak >= 2) notes.push('<span>' + FLAME + '<b>' + f.streak + '-week streak</b></span>');
  if (f.weekCount >= 2) notes.push('<span>' + WEEK + '<span><b>' + ordinal(f.weekCount) + '</b> session this week' + (f.weekTss ? ' · ' + f.weekTss + ' TSS' : '') + '</span></span>');

  const el = document.createElement('div');
  el.className = 'fin';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'finTitle');
  el.innerHTML = (opts.confetti ? '<div class="fin-confetti" aria-hidden="true">' + confetti(best ? 64 : 44, best) + '</div>' : '')
    + '<div class="fin-card">'
    + '<svg class="fin-mark' + (best && opts.confetti ? ' fin-best' : '') + '" viewBox="0 0 64 64" aria-hidden="true"><circle class="fin-halo" cx="32" cy="32" r="29"/><circle class="fin-halo" cx="32" cy="32" r="29"/>' + (opts.confetti ? SPARKS : '') + '<circle class="fin-ring" cx="32" cy="32" r="29"/><path class="fin-tick" d="M20 33.5l8 8 16-17"/></svg>'
    + '<div class="fin-kicker fin-rise">' + esc(opts.kicker || 'Workout complete') + '</div>'
    + '<h2 class="fin-title fin-rise" id="finTitle">' + esc(opts.title || ride.workout_name || 'Free Ride') + '</h2>'
    + '<p class="fin-line fin-rise">' + esc(opts.line || (f.pbs.length ? 'New personal best. Great ride.' : 'Nice work. That one\'s in the bank.')) + '</p>'
    + '<div class="fin-stats fin-rise" style="--n:' + f.stats.length + ';grid-template-columns:' + (f.stats.length > 2 ? 'minmax(0, 1.4fr) ' : '') + 'repeat(' + (f.stats.length > 2 ? f.stats.length - 1 : f.stats.length) + ', minmax(0, 1fr))">' + f.stats.map((s, i) => '<div class="fin-stat" style="--i:' + i + '"><b' + (s.count ? ' data-count="' + s.v + '"' : '') + '>' + esc(s.v) + '</b><span>' + s.l + '</span></div>').join('') + '</div>'
    + (pbs.length ? '<div class="fin-pbs fin-rise">' + pbs.map((t, i) => '<span class="fin-pb" style="--i:' + i + '">' + STAR + '<span>' + t + '</span></span>').join('') + '</div>' : '')
    + (notes.length ? '<div class="fin-notes fin-rise">' + notes.join('') + '</div>' : '')
    + (opts.feel ? '<div class="fin-feel fin-rise"><p id="finFeel">How did that feel?</p><div role="group" aria-labelledby="finFeel">' + opts.feel.map(o => '<button type="button" data-feel="' + o.v + '" aria-pressed="false">' + esc(o.label) + '</button>').join('') + '</div></div>' : '')
    + '<button class="primary fin-go fin-rise" type="button">' + esc(opts.button || 'See your summary') + '</button>'
    + '</div>';
  if (opts.extra){ const x = document.createElement('div'); x.className = 'fin-extra fin-rise'; x.append(opts.extra); el.querySelector('.fin-go').before(x); }
  document.body.appendChild(el);
  const btn = el.querySelector('.fin-go');
  const conf = el.querySelector('.fin-confetti');
  // Count the numbers up once the stats row has risen into view.
  let shown = false;
  function show(){
    if (shown) return;
    shown = true; el.classList.add('fin-in');
    setTimeout(() => countUp(el, 900), 850);
    if (conf) setTimeout(() => conf.remove(), 6500);
  }
  const film = replay(el, ride, f, opts, show);

  let felt = Promise.resolve();
  el.querySelectorAll('[data-feel]').forEach(b => b.addEventListener('click', () => {
    el.querySelectorAll('[data-feel]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    const v = Number(b.dataset.feel);
    felt = felt.then(() => opts.onFeel(v)).catch(() => {});   // in order, so the last tap wins
  }));

  return new Promise(resolve => {
    let leaving = false;
    async function done(){
      if (leaving) return;
      leaving = true;
      // The summary is a new page: let the answer land first, but don't hang on a bad connection.
      await Promise.race([felt, new Promise(r => setTimeout(r, 3000))]);
      document.removeEventListener('keydown', onKey);
      if (!opts.stats) try { sessionStorage.setItem('tc_just_finished', ride.id); } catch (e) {}   // the summary page then opens without a second show
      resolve();
      // Leave it up while the next page loads, so the ride screen doesn't flash back.
      if (opts.keep) return;
      film.stop();
      el.remove();
    }
    el.addEventListener('click', show);   // a tap or a key during the replay goes on to the numbers
    function onKey(e){
      if (!shown) { if (!e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); show(); } return; }
      if (e.key !== 'Escape' && e.target.closest && e.target.closest('[data-feel], .fin-extra')) return;   // that button's own press
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') { e.preventDefault(); done(); }
    }
    btn.addEventListener('click', done);
    document.addEventListener('keydown', onKey);
  });
}

// The ride again, full screen, before the numbers. Calls show() when it is over, or at once when there is nothing to play.
const PLAY = 2.3;
function replay(el, ride, f, opts, show){
  let id = 0, scene = null, off = false;
  const stop = () => { off = true; cancelAnimationFrame(id); scene?.close(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show(); return { stop }; }
  (async () => {
    try { scene = await Promise.race([opts.scene, new Promise(r => setTimeout(r, 2500))]); } catch (e) { console.warn('replay', e); }
    const own = !!scene;
    try { scene ||= powerFilm(ride.samples, { ftp: opts.ftp, bests: f.pbs.map(b => ({ d: b.d, name: pbLabel(b.d) + ' best' })) }); } catch (e) { console.warn('replay', e); }
    if (!scene || off) return show();
    const box = document.createElement('div'), clock = document.createElement('div'), [to, unit, words] = opts.clock || [ride.duration_sec, '', 'Your ride'];
    box.className = own ? 'fin-scene' : 'fin-scene drop'; box.setAttribute('aria-hidden', 'true'); box.append(scene.el);
    clock.className = 'fin-clock'; clock.setAttribute('aria-hidden', 'true'); clock.innerHTML = '<b></b><span></span>'; clock.lastChild.textContent = words;
    const num = clock.firstChild, say = p => { num.textContent = unit ? (to * p).toFixed(1) : fmtTime(to * p); if (unit) { const u = document.createElement('small'); u.textContent = unit; num.append(u); } };
    say(0); el.prepend(box, clock);
    let was = 0, t = 0, fast = 1;
    const go = now => {
      if (off) return;
      t += was ? Math.min(.1, (now - was) / 1000) : 0; was = now;
      if (el.classList.contains('fin-in') && t < PLAY) t = PLAY;
      const k = Math.min(1, t / PLAY), p = k * k * (3 - 2 * k);
      scene.frame(p, t); if (k < 1 || fast) say(p); if (k >= 1) fast = 0;
      if (t > PLAY + .35) show();
      if (t < PLAY + 9) id = requestAnimationFrame(go);   // then the picture behind the numbers stands still
    };
    id = requestAnimationFrame(go);
  })();
  return { stop };
}

const SPARKS = Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a), at = r => (32 + c * r).toFixed(1) + '" y#="' + (32 + s * r).toFixed(1); return '<line class="fin-spark" x1="' + at(35).replace('#', '1') + '" x2="' + at(56).replace('#', '2') + '"/>'; }).join('');

// Two bursts of paper from the bottom corners: a fixed handful of elements, each thrown once. More gold in it for a new best.
function confetti(n, best){
  let out = '';
  for (let i = 0; i < n; i++){
    const right = i % 2, far = Math.random(), c = best && Math.random() < .55 ? '#E8B93D' : CONFETTI[(i >> 1) % CONFETTI.length], small = Math.random() < .4;
    out += '<i style="--l:' + (right ? 101 : -2) + '%;--c:' + c + ';--dx:' + ((right ? -1 : 1) * (8 + far * 62)).toFixed(0) + 'vw;--up:' + (-35 - Math.random() * 60).toFixed(0) + 'vh;--r:' + Math.round(400 + Math.random() * 900) * (Math.random() < .5 ? -1 : 1) + 'deg;'
      + '--t:' + (2.6 + Math.random() * 1.8).toFixed(2) + 's;--dl:' + (.75 + Math.random() * .35 + (i % 4 > 1 ? .45 : 0)).toFixed(2) + 's;--w:max(' + (small ? '5px,.55vmin);--h:max(9px,1vmin)' : '8px,.9vmin);--h:max(13px,1.5vmin)') + '"></i>';
  }
  return out;
}
