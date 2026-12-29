// A structured workout ridden in TrainerCycle World: the steps and their clock, and the panel that shows them over the
// ride. The trainer holds each step's target power (ERG); the hills then change your speed and gears, not your effort.
// The targets are worked out as in Live Ride (live.html): the middle of the step's range, times the intensity.
import { ZONES, zoneOf, clock } from './world-hud.js?v=6';

export const flatten = steps => (steps || []).flatMap(s => s.type === 'repeat' ? Array.from({ length:s.repetitions || 0 }, () => flatten(s.steps)).flat() : +s.duration > 0 ? [s] : []);
// what a step asks for as a percentage of FTP, or null when it goes by heart rate
export const pctOf = (s, ftp) => s.targetType === 'ftp_pct' ? (+s.low + +s.high) / 2 : s.targetType === 'watts' && ftp > 0 ? (+s.low + +s.high) / 2 / ftp * 100 : null;
export const zoneColour = pct => pct == null ? '#7A8798' : ZONES[zoneOf(pct)].c;
export const total = steps => steps.reduce((a, s) => a + s.duration, 0);
const LOW = 50, HIGH = 150, SOON = 10;

export class Workout {
  constructor(w, ftp, link = null){ this.id = w.id; this.name = w.name; this.category = w.category || null; this.link = link; this.ftp = ftp; this.steps = flatten(w.steps); this.i = -1; this.t = 0; this.ridden = 0; this.pct = 100; this.erg = true; this.state = 'ready'; this.waiting = false; }
  get active(){ return this.state === 'ready' || this.state === 'on'; }
  get step(){ return this.steps[Math.max(0, this.i)]; }
  get next(){ return this.steps[Math.max(0, this.i) + 1] || null; }
  watts(s){ const p = s && pctOf(s, this.ftp); return p == null ? null : Math.round(p * this.ftp / 100 * this.pct / 100); }
  get target(){ return this.active ? this.watts(this.step) : null; }
  // what the trainer should hold right now, or null to follow the road. Easy while nobody is pedalling, so starting again isn't a wall
  hold(riding){ const w = this.erg ? this.target : null; return w == null ? null : riding && !this.waiting ? w : Math.min(w, Math.max(50, Math.round(this.ftp * .4))); }
  get left(){ return this.step.duration - this.t; }
  get gone(){ return total(this.steps.slice(0, Math.max(0, this.i))) + this.t; }
  begin(){ this.state = 'on'; this.i = 0; this.t = 0; return 'step'; }
  // one second of pedalling. Says what happened: 'step', 'done', 'soon' (the change is near), 'count' (3, 2, 1) or nothing
  second(){
    if (!this.active || this.waiting) return null; if (this.state === 'ready') return this.begin();
    this.t++; this.ridden++; const left = this.left; if (left <= 0) return this.skip(); return left <= 3 ? 'count' : left === SOON && this.step.duration > SOON + 5 ? 'soon' : null;
  }
  skip(){ if (this.i + 1 >= this.steps.length){ this.state = 'done'; return 'done'; } if (this.state === 'ready') this.begin(); this.i++; this.t = 0; return 'step'; }
  nudge(d){ this.pct = Math.max(LOW, Math.min(HIGH, this.pct + d)); }
  end(){ this.state = 'ended'; }
}

// what a step is called and asks for, in words
export const stepName = (s, ftp) => s.note || (pctOf(s, ftp) != null ? ZONES[zoneOf(pctOf(s, ftp))].n : 'By heart rate');
const asks = (wk, s) => { const w = wk.watts(s); return w != null ? w+' W' : s.targetType === 'hr_pct' ? s.low+'–'+s.high+'% of max heart rate' : s.targetType === 'hr_bpm' ? s.low+'–'+s.high+' bpm' : 'no target'; };
export const stepLine = (wk, s) => clock(s.duration)+' at '+asks(wk, s);

// the workout as coloured blocks, as an SVG for the start page and the list
export function blocks(steps, ftp){
  const T = total(steps) || 1, top = Math.max(120, ...steps.map(s => pctOf(s, ftp) || 0)); let x = 0;
  return '<svg class="wk-svg" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">'+steps.map(s => { const p = pctOf(s, ftp), w = s.duration / T * 200, h = Math.max(4, (p ?? 50) / top * 40), r = '<rect x="'+x.toFixed(2)+'" y="'+(40 - h).toFixed(1)+'" width="'+Math.max(.3, w - .4).toFixed(2)+'" height="'+h.toFixed(1)+'" fill="'+zoneColour(p)+'"/>'; x += w; return r; }).join('')+'</svg>';
}

const SKIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5l9 7-9 7zM19 5v14"/></svg>', LESS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>', MORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg>';
const HTML = `<div class="wk-h"><b data-k="name"></b><span data-k="of"></span></div>
<div class="wk-b"><div><b><u data-k="target"></u><i data-k="unit"></i></b><span data-k="how"></span></div><div><b data-k="left"></b><span>left</span></div></div>
<div class="wk-p"><canvas></canvas><i></i></div>
<div class="wk-n"><i></i><span data-k="next"></span><em data-k="togo"></em></div>
<div class="wk-c"><button type="button" data-w="less" aria-label="Easier">${LESS}</button><button type="button" data-w="reset" aria-label="Intensity, tap for 100%" data-k="pct"></button><button type="button" data-w="more" aria-label="Harder">${MORE}</button><button type="button" data-w="skip" aria-label="Skip to the next step">${SKIP}</button></div>`;

export class WorkoutPanel {
  // hud: the display's element; the panel goes under the power numbers. onDo('less' | 'reset' | 'more' | 'skip')
  constructor(hud, wk, onDo){
    this.wk = wk; const el = this.el = document.createElement('section'); el.className = 'hd-wk'; el.setAttribute('aria-label', 'Workout'); el.innerHTML = HTML; hud.querySelector('.hd-top').append(el);
    this.k = Object.fromEntries([...el.querySelectorAll('[data-k]')].map(e => [e.dataset.k, e])); this.last = {}; this.canvas = el.querySelector('canvas'); this.mark = el.querySelector('.wk-p i'); this.off = 0; this.offAt = 0;
    el.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b){ onDo(b.dataset.w); b.blur(); } });
    document.body.classList.add('wk-on'); this.size = new ResizeObserver(() => { document.body.style.setProperty('--wkh', el.offsetHeight+'px'); this.draw(); }); this.size.observe(el);
  }
  text(k, v){ if (this.last[k] !== v){ this.last[k] = v; this.k[k].textContent = v; } }
  draw(){
    const c = this.canvas, dpr = Math.min(2, devicePixelRatio || 1), W = c.width = Math.max(1, Math.round(c.clientWidth * dpr)), H = c.height = Math.max(1, Math.round(c.clientHeight * dpr)), x = c.getContext('2d'), wk = this.wk, T = total(wk.steps), top = Math.max(120, ...wk.steps.map(s => (pctOf(s, wk.ftp) || 0) * wk.pct / 100)); let at = 0;
    wk.steps.forEach((s, i) => { const p = pctOf(s, wk.ftp), q = p == null ? null : p * wk.pct / 100, w = s.duration / T * W, h = Math.max(H * .1, (q ?? 50) / top * H); x.globalAlpha = i < wk.i ? .35 : i === Math.max(0, wk.i) ? 1 : .8; x.fillStyle = zoneColour(q); x.fillRect(at, H - h, Math.max(1, w - (w > 4 ? dpr : 0)), h); at += w; });
  }
  // watts: smoothed power now; riding: false while the ride is paused
  update(watts, riding, now){
    const wk = this.wk, s = wk.step, w = wk.target, n = wk.next, key = wk.i+'/'+wk.pct; if (key !== this.key){ this.key = key; this.draw(); this.changed = now; const z = zoneColour(w == null ? null : w / wk.ftp * 100); this.el.style.setProperty('--c', z); this.k.pct.classList.toggle('on', wk.pct !== 100); }
    const stopped = wk.waiting || !riding; this.text('name', wk.state === 'ready' ? wk.name : stopped ? 'Workout paused' : stepName(s, wk.ftp)); this.text('of', Math.max(0, wk.i) + 1+' of '+wk.steps.length);
    this.text('target', w != null ? String(w) : s.low != null && /^hr/.test(s.targetType) ? s.low+'–'+s.high : '–'); this.text('unit', w != null ? 'W' : s.targetType === 'hr_pct' ? '%' : s.targetType === 'hr_bpm' ? 'bpm' : '');
    // off target only counts once the trainer has had time to get there and it has lasted a few seconds
    const gap = w == null ? 0 : Math.round(watts - w), far = Math.abs(gap) > Math.max(10, w * .08); if (!far || stopped || now - this.changed < 8000) this.offAt = now; const off = now - this.offAt > 4000;
    this.text('how', w == null ? (s.targetType === 'hr_pct' ? 'of max heart rate' : 'by feel') : wk.state === 'ready' ? 'first target' : stopped ? 'pedal to go on' : off ? Math.abs(gap)+' W '+(gap < 0 ? 'under' : 'over') : 'target'); this.k.how.classList.toggle('off', off);
    this.text('left', clock(wk.left)); this.text('pct', wk.pct+'%'); this.text('next', n ? 'Next '+clock(n.duration)+', '+asks(wk, n) : 'Last one'); this.text('togo', clock(total(wk.steps) - wk.gone)+' to go');
    this.el.classList.toggle('soon', wk.state === 'on' && wk.left <= SOON && !!n); this.el.querySelector('.wk-n i').style.background = n ? zoneColour(wk.watts(n) == null ? null : wk.watts(n) / wk.ftp * 100) : 'none'; if (n) this.el.style.setProperty('--n', zoneColour(wk.watts(n) == null ? null : wk.watts(n) / wk.ftp * 100));
    this.mark.style.transform = 'translateX('+(wk.gone / total(wk.steps) * this.canvas.clientWidth).toFixed(1)+'px)';
  }
  close(){ this.size.disconnect(); this.el.remove(); document.body.classList.remove('wk-on'); document.body.style.removeProperty('--wkh'); }
}

// ---- sounds: beeps at each change, and what comes next said out loud (the same switch as Live Ride's spoken cues) ----
let ctx = null;
export function wakeSound(){ try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch(_){} }
export function beep(hz, ms){
  if (!ctx) return; try { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.frequency.value = hz; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.3, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + ms / 1000); o.connect(g); g.connect(ctx.destination); o.start(); o.stop(t + ms / 1000 + .02); } catch(_){}
}
const spoken = s => { const m = Math.floor(s / 60), r = s % 60; return [m && m+(m === 1 ? ' minute' : ' minutes'), r && r+' seconds'].filter(Boolean).join(' '); };
export function sayNext(wk){
  try { if (!window.speechSynthesis || localStorage.getItem('tc_voice_cues') === '0') return; const n = wk.next, w = n && wk.watts(n), u = new SpeechSynthesisUtterance(!n ? 'Last '+SOON+' seconds. Nearly done.' : 'In '+SOON+' seconds, '+(n.note ? n.note+', ' : '')+spoken(n.duration)+(w != null ? ' at '+w+' watts.' : '.')); u.lang = 'en-GB'; u.rate = 1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch(_){}
}
