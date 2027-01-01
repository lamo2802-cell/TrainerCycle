// Motion for the app pages (Today, Calendar, Workouts, Your plan, Progress, TrainerRun, TrainerStrength's front
// page, Settings). Started once by app-nav.js. It watches what the pages draw, so they need no code of their own:
//   cards     rise in, one after another, when they first appear on screen
//   charts    lines draw left to right and bars grow, when they scroll into view
//   bars      progress and zone bars fill
//   numbers   count up
//   switches  the highlight slides to the option you tap
// Each thing moves once per page visit. Pages redraw whole panels as more data arrives, so what has played is
// remembered by the card it's in and its place there, and a redraw halfway carries on from where it was.
// Only transform, opacity and clip-path move, through the Web Animations API, so nothing is left behind in the
// page's styles: if this file fails to load the pages look the same, just still.
// Riders who ask their device for less motion get none of it.

export const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || !Element.prototype.animate || !window.IntersectionObserver;

const OUT = 'cubic-bezier(.2,.8,.2,1)', POP = 'cubic-bezier(.3,1.5,.5,1)';
const CARDS = '.t-panel, .status-row, .panel, .pf-tile, .pp-tiles, .fit-tile, .sum-tile, .fit-card, .lib-item, .plan-card, .following-banner, .run-plan-banner, .ride-row, .side-panel > .block, .sc-card';
const BARS = '.gp-bar, .wk-progress .bar, .gs-bar, .mf-sport .t, .zt-bar, .pf-mix .track, .lvl-row .track, .prog-bar';
const CHARTS = '.hero-profile, .trend-svg, .mf-spark svg, .pf-svg, .gp-plot svg, .ef-plot svg, .sp-spark, svg.vol, .lift-chart, .ac-plot svg, .ra-chart svg, .preview-chart-svg, .fit-chart, .lib-chart';
const NUMBERS = '.mf-trend .v, .mf-nums b, .pf-tile .val, .fit-tile .val, .sum-tile .val';
const EXTRAS = '.week-strip, .mf-scale, .streak, .wcp';
const SWITCHES = '.seg, .sg-seg, .p-tabs, .sport-switch';
const PICKED = '.on, [aria-selected="true"]';

const played = new Map();      // key -> when it started (null: waiting to be scrolled to)
const waiting = new Map();     // element -> { key, anims, at }; at: what has to come on screen
const risen = new Set();       // cards that have already appeared
let io = null, tapped = null;  // tapped: the card whose switch was just used, so its charts play again

const HEAD = ['.mf-q', '.hero-name', '.t-label', '.panel-title', '.lbl', '.block-title', 'h2, h3', 'b'];
function cardKey(card){
  if (!card) return 'page';
  if (card.matches('.status-row')) return 'status';
  let head = null;
  for (const s of HEAD) if ((head = card.querySelector(s))) break;
  return card.classList[0] + ':' + (head || card).textContent.trim().slice(0, 60);
}
function keyOf(el, set){
  const card = el.closest(CARDS);
  return cardKey(card) + '|' + set[1] + '|' + [...(card || document).querySelectorAll(set)].indexOf(el);
}

// ---- playing ----
// make(): the paused animations for el. They hold their first frame until el is on screen.
function play(el, set, make){
  const key = keyOf(el, set), again = el.matches('.preview-chart-svg') || (tapped && performance.now() - tapped.at < 700 && key.startsWith(tapped.card + '|'));
  let began = again ? undefined : played.get(key);
  if (typeof began === 'number' && performance.now() - began > 1600) return;
  const anims = make();
  if (!anims || !anims.length) return;
  anims.forEach(a => a.pause());
  if (typeof began === 'number'){ anims.forEach(a => { a.currentTime = performance.now() - began; a.play(); }); return; }
  played.set(key, null);
  // A chart that is wiped in counts as off screen while it's clipped away, so its frame is watched instead.
  const at = el instanceof SVGElement ? el.parentElement : el;
  waiting.set(el, { key, anims, at });
  io.observe(at);
}
function seen(entries){
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    waiting.forEach((w, el) => {
      if (w.at !== e.target) return;
      waiting.delete(el);
      played.set(w.key, performance.now());
      w.anims.forEach(a => a.play());
    });
  });
}
const anim = (el, frames, duration, delay = 0, easing = OUT) => el.animate(frames, { duration, delay, easing, fill:'backwards' });
const wipe = (el, ms, delay) => anim(el, [{ clipPath:'inset(-20px 100% -20px -20px)' }, { clipPath:'inset(-20px -20px -20px -20px)' }], ms, delay, 'cubic-bezier(.45,.05,.3,1)');
const fade = (el, delay) => anim(el, [{ opacity:0 }, {}], 260, delay, 'ease');

// ---- what moves, and how ----
function chart(svg){
  if (svg.tagName.toLowerCase() === 'canvas') return null;                 // fitness.js draws its own
  const vb = svg.viewBox && svg.viewBox.baseVal, W = (vb && vb.width) || svg.clientWidth;
  if (!W) return null;
  const lines = [...svg.querySelectorAll('path, polyline')], rects = [...svg.querySelectorAll('rect')].filter(r => r.getAttribute('fill') !== 'transparent' && !r.matches('.hit'));
  const beside = [...svg.parentElement.children].filter(x => x !== svg && /^(I|SPAN)$/.test(x.tagName) && svg.parentElement.matches('.mf-spark, .gp-plot, .ef-plot'));
  // A stretched line chart has no lettering inside, so the whole picture can be drawn in one go.
  if (lines.length && svg.getAttribute('preserveAspectRatio') === 'none') return [wipe(svg, 900, 0), ...beside.map(x => fade(x, 650))];
  const out = [], bars = [];
  lines.forEach(p => {
    const box = p.getBBox();
    if (p.getAttribute('fill') !== 'none' && box.width < W * .14) bars.push([p, box.x, box.y + box.height]);
    else out.push(wipe(p, 900, 0));
  });
  const n = k => x => Number(x.getAttribute(k)) || 0;
  rects.forEach(r => bars.push([r, n('x')(r), n('y')(r) + n('height')(r)]));
  if (bars.length > 90) return [anim(svg, [{ transform:'scaleY(0)', transformOrigin:'50% 100%' }, { transform:'none', transformOrigin:'50% 100%' }], 600), ...out];
  // Bars grow from the line they stand on, stacked ones together.
  const feet = {}; let base = 0, most = 0;
  bars.forEach(b => { const k = Math.round(b[2]); feet[k] = (feet[k] || 0) + 1; if (feet[k] > most){ most = feet[k]; base = b[2]; } });
  bars.forEach(([el, x, foot]) => {
    if (foot > base + 1) return;
    el.style.transformBox = 'view-box'; el.style.transformOrigin = '0 ' + base + 'px';
    out.push(anim(el, [{ transform:'scaleY(0)' }, { transform:'none' }], 520, x / W * 420));
  });
  svg.querySelectorAll('circle').forEach(c => out.push(fade(c, n('cx')(c) / W * 700)));
  return out;
}
function bar(el){
  const out = [], weeks = el.matches('.prog-bar');
  [...el.children].forEach((c, i) => {
    if (c.tagName === 'U') return out.push(fade(c, 500));
    if (weeks) return out.push(anim(c, [{ transform:'scaleY(0)' }, { transform:'none' }], 320, i * 35, POP));
    c.style.transformOrigin = -(c.offsetLeft - (c.offsetParent === el ? 0 : el.offsetLeft)) + 'px 50%';   // pieces of one bar stretch out together
    out.push(anim(c, [{ transform:'scaleX(0)' }, { transform:'none' }], 800, 80));
  });
  return out;
}
function extra(el){
  if (el.matches('.week-strip')) return [...el.querySelectorAll('.tick, .dot')].map((t, i) => anim(t, [{ transform:'scale(0)' }, { transform:'none' }], 420, 250 + i * 60, POP));
  if (el.matches('.mf-scale')){
    const m = el.querySelector(':scope > b');
    return m ? [anim(m, [{ transform:'translateX(' + (el.clientWidth / 2 - m.offsetLeft) + 'px)' }, { transform:'none' }], 900, 150, 'cubic-bezier(.3,1.25,.4,1)')] : null;
  }
  if (el.matches('.streak')){
    const f = el.querySelector('svg');
    return f ? [f.animate([{ transform:'none' }, { transform:'scale(1.06,1.22) rotate(-4deg)' }, { transform:'scale(.96,.94) rotate(3deg)' }, { transform:'scale(1.05,1.16) rotate(2deg)' }, { transform:'none' }], { duration:900, iterations:2, easing:'ease-in-out', delay:300 })] : null;
  }
  const img = el.querySelector('img');                                     // the World card: a slow push in
  return img ? [anim(img, [{ transform:'scale(1.1)' }, { transform:'none' }], 5000, 0, 'cubic-bezier(.2,.5,.3,1)')] : null;
}
// A number with an animation's shape, so it waits and carries on like the rest. Only the digits change.
function count(el){
  const node = [...el.childNodes].find(c => c.nodeType === 3 && c.data.trim());
  const m = node && /^(\s*[+-]?)(\d{2,5})((?: km)?\s*)$/.exec(node.data);
  if (!m) return null;
  const text = node.data, to = Number(m[2]);
  const show = t => { node.data = t < 1 ? m[1] + Math.round(to * (1 - Math.pow(1 - t, 3))) + m[3] : text; };
  return [{ currentTime:0, pause(){ show(0); }, play(){
    const from = performance.now() - this.currentTime;
    const step = () => { const t = Math.min(1, (performance.now() - from) / 750); show(t); if (t < 1 && node.isConnected) requestAnimationFrame(step); else show(1); };
    step();
  } }];
}

// ---- cards ----
function rise(cards){
  let i = 0; const same = new Map();
  cards.forEach(c => {
    if (c.parentElement.closest(CARDS) || c.closest('.tc-sheet, .navmenu')) return;
    const r = c.getBoundingClientRect();
    if (!r.height || r.top > innerHeight || r.bottom < 0) return;
    let key = cardKey(c); const n = same.get(key) || 0; same.set(key, n + 1); key += '#' + n;
    if (risen.has(key)) return;
    risen.add(key);
    anim(c, [{ opacity:0, transform:'translateY(16px)' }, {}], 420, Math.min(i++, 8) * 45);
  });
}

// ---- watching the page ----
function look(roots){
  const find = sel => { const out = new Set(); roots.forEach(r => { if (!r.isConnected) return; if (r.matches(sel)) out.add(r); r.querySelectorAll(sel).forEach(x => out.add(x)); }); return [...out]; };
  waiting.forEach((w, el) => { if (!el.isConnected){ if (!w.at.isConnected) io.unobserve(w.at); waiting.delete(el); } });
  const guard = (el, set, make) => { try { play(el, set, () => make(el)); } catch (e){ console.error('motion', e); } };
  find(CHARTS).forEach(el => {
    if (el.matches('.lib-chart')){ const r = el.getBoundingClientRect(); if (!r.height || r.top > innerHeight) return; }   // the library is long: only the ones in view
    guard(el, CHARTS, chart);
  });
  find(BARS).forEach(el => guard(el, BARS, bar));
  find(EXTRAS).forEach(el => guard(el, EXTRAS, extra));
  find(NUMBERS).forEach(el => guard(el, NUMBERS, count));
  rise(find(CARDS));
}

// ---- switches: a copy of the highlight slides from the old option to the new one ----
function spot(box, el){
  const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x: r.left - b.left - box.clientLeft + box.scrollLeft, y: r.top - b.top - box.clientTop + box.scrollTop, w: r.width, h: r.height, n: [...box.children].indexOf(el) };
}
function onTap(e){
  const box = e.target.closest && e.target.closest(SWITCHES);
  if (e.target.closest && e.target.closest('.p-tabs, #filterSeg, .sport-switch, a[data-view], [data-back], .plan-tabs')) risen.clear();   // new content: let it rise in
  if (!box || !e.target.closest('button, a')) return;
  tapped = { card: cardKey(box.closest(CARDS)), at: performance.now() };
  const was = box.querySelector(PICKED); if (!was) return;
  const from = spot(box, was), nth = [...document.querySelectorAll(SWITCHES)].indexOf(box);
  requestAnimationFrame(() => {
    const to = box.isConnected ? box : document.querySelectorAll(SWITCHES)[nth], on = to && to.querySelector(PICKED);
    if (on && !to.querySelector('.pm-ghost')) slide(to, from, on);
  });
}
function slide(box, from, on){
  const to = spot(box, on), other = [...box.children].find(x => x !== on);
  if (to.n === from.n || !to.w || !other || on.parentElement !== box || parseFloat(getComputedStyle(other).borderLeftWidth)) return;   // separate buttons just change colour
  box.classList.add('pm-read');   // their settled colours, not wherever a fade has got to
  const look = getComputedStyle(on), rest = getComputedStyle(other).backgroundColor, ghost = document.createElement('span');
  ghost.className = 'pm-ghost'; ghost.setAttribute('aria-hidden', 'true');
  ghost.style.cssText = 'left:0; top:0; width:' + to.w + 'px; height:' + to.h + 'px; border-radius:' + look.borderRadius + '; box-shadow:' + look.boxShadow + '; background:' + look.backgroundColor;
  if (rest !== 'rgba(0, 0, 0, 0)') box.style.backgroundColor = rest;
  box.classList.add('pm-host', 'pm-slide');
  box.classList.remove('pm-read');
  box.appendChild(ghost);
  const at = s => 'translate(' + s.x + 'px,' + s.y + 'px) scale(' + s.w / to.w + ',' + s.h / to.h + ')';
  ghost.style.transform = at(to);
  const end = () => { box.classList.remove('pm-slide'); setTimeout(() => { ghost.remove(); box.classList.remove('pm-host'); box.style.backgroundColor = ''; }, 200); };
  ghost.animate([{ transform: at(from) }, { transform: at(to) }], { duration:260, easing:OUT }).finished.then(end, end);
}

// A page of the calendar (or anything like it) coming in from the side it was asked for. dir: 1 next, -1 previous.
export function slideIn(el, dir){
  if (still()) return;
  el.animate([{ opacity:0, transform: dir ? 'translateX(' + dir * 36 + 'px)' : 'scale(.985)' }, { opacity:1, transform:'none' }], { duration:260, easing:OUT });
}

let started = false;
export function startMotion(){
  if (started || still()) return;
  started = true;
  io = new IntersectionObserver(seen, { threshold:.15, rootMargin:'0px 0px -5% 0px' });
  document.addEventListener('click', onTap, true);
  window.addEventListener('popstate', () => risen.clear());
  const body = document.body;
  look([body]);
  new MutationObserver(list => {
    const roots = new Set();
    list.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1 || n.matches('.pm-ghost')) return;
      roots.add(m.target.matches('.preview-chart-svg') ? m.target : n);
    }));
    if (roots.size) look([...roots]);
  }).observe(body, { childList:true, subtree:true });
  // Back to this page from the browser's memory: nothing should be stuck halfway.
  window.addEventListener('pageshow', e => { if (e.persisted) waiting.forEach(w => w.anims.forEach(a => a.play())); });
}
