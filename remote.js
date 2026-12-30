// The phone remote: the numbers of the ride on your other device, and its buttons. What goes over the line is in ride-remote.js.
import { createSupabaseClient, requireAuth } from './auth.js?v=24';
import { followRide } from './ride-remote.js?v=1';
import { showSheet } from './sheet.js?v=3';

const $ = id => document.getElementById(id), text = (id, v) => { const e = $(id); v = String(v ?? ''); if (e.textContent !== v) e.textContent = v; }, show = (id, on) => { $(id).hidden = !on; };
const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? h+':'+String(m).padStart(2, '0')+':'+x : m+':'+x; };
const colour = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '';
const ICON = { ahead:'<path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/>', back:'<path d="M7 20V10a5 5 0 0 1 10 0v6M13 12.5l4 4 4-4"/>', lap:'<path d="M19 12a7 7 0 1 1-2.2-5.1M17.5 2.5v4.6h-4.6"/>', pause:'<path d="M8 5v14M16 5v14"/>', play:'<path d="M8 5l11 7-11 7z"/>', on:'<path d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>', off:'<path d="M4 9v6h4l5 4V5L8 9H4zM17 9l5 6M22 9l-5 6"/>' };
const svg = p => '<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
let link = null, S = null, up = false, asking = false, ended = false, last = {}, lock = null;

function say(t){ const e = $('say'); e.textContent = t; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 2600); }
async function press(btn, act, arg){
  btn?.classList.add('sent'); navigator.vibrate?.(12); const ok = await link.act(act, arg); btn?.classList.remove('sent'); if (!ok && !ended) say('That didn\'t reach your ride. Try again'); return ok;
}
// the screen stays on while there is a ride to show
async function awake(on){ try { if (on && !lock && !document.hidden){ lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } else if (!on){ lock?.release(); lock = null; } } catch(_){} }

const STATUS = { ready:'Start pedalling', riding:'Riding', auto:'Paused, pedal to carry on', paused:'Paused' };
function wait(title, line, href){ S = null; for (const id of ['ride', 'foot', 'cam', 'snd']) show(id, false); show('wait', true); text('title', 'Remote'); text('wT', title); text('wP', line); show('wA', !!href); if (href) $('wA').href = href; awake(false); }
function draw(s){
  S = s; ended = false; show('wait', false); show('ride', true); show('foot', true); awake(true);
  text('title', s.title || 'Your ride'); text('link', s.note || STATUS[s.status] || ''); show('cam', !!s.can?.camera); show('snd', s.sound != null); if (s.sound !== last.sound){ last.sound = s.sound; $('snd').innerHTML = svg(s.sound ? ICON.on : ICON.off); $('snd').setAttribute('aria-label', s.sound ? 'Sound on. Turn it off' : 'Sound off. Turn it on'); }
  text('w', Math.round(s.w || 0)); $('w').style.color = colour(s.zone) ? 'color-mix(in srgb, '+s.zone+' 72%, #fff)' : ''; text('wk2', [s.kg > 0 && ((s.w || 0) / s.kg).toFixed(1)+' W/kg', s.grade != null && (s.grade < 0 ? '−' : '')+Math.abs(s.grade).toFixed(1)+'% gradient'].filter(Boolean).join(' · '));
  text('cad', s.cad ?? '–'); text('hr', s.hr || '–'); text('v', s.v == null ? '–' : s.v.toFixed(1)); text('t', clock(s.t)); text('d', ((s.dist || 0) / 1000).toFixed(1)); show('upB', s.up != null); text('up', s.up ?? '');
  show('road', !!s.road); if (s.road){ text('rT', s.road.name); text('rG', s.road.left); } show('cl', !!s.climb); if (s.climb){ text('cN', s.climb.name); text('cL', s.climb.left); }
  junction(s.turn); step(s.step); show('rc', !!s.race); if (s.race){ text('rP', s.race.pos); text('rO', s.race.of); text('rL', s.race.left); text('rM', s.race.more); }
  show('turn', !!s.can?.turn); $('turn').classList.toggle('on', !!s.turning); $('turn').lastElementChild.textContent = s.turning ? 'Turning' : 'Turn round';
  const go = s.status === 'paused' || s.status === 'auto' && s.can?.go; if (go !== last.go){ last.go = go; $('pause').innerHTML = svg(go ? ICON.play : ICON.pause)+'<span></span>'; $('pause').lastChild.textContent = go ? 'Resume' : 'Pause'; }
}
function step(k){
  show('st', !!k); if (!k) return; $('st').style.setProperty('--c', colour(k.colour) || '#45D6C4'); text('sN', k.name); text('sI', k.of); text('sW', k.target); text('sH', k.how || 'target'); text('sL', clock(k.left)); $('sB').style.transform = 'scaleX('+Math.max(0, Math.min(1, 1 - k.left / (k.long || 1))).toFixed(4)+')';
  text('nT', k.next ? 'Next'+(k.next.name ? ' · '+k.next.name : '') : 'Next'); text('nX', k.next ? k.next.ask : k.last || 'Nothing more, last one'); $('nC').style.background = k.next && colour(k.next.colour) || ''; text('sG', k.total == null ? '' : clock(k.total)+' to go'); $('st').classList.toggle('soon', !!k.next && k.left <= 10);
  show('sC', k.pct != null || k.skip); for (const b of $('sC').children) b.hidden = b.id === 'skip' ? !k.skip : k.pct == null; text('pct', k.pct == null ? '' : k.pct+'%'); $('pct').classList.toggle('on', k.pct !== 100);
}
function junction(j){
  show('jn', !!j); if (!j){ last.j = ''; return; } text('jT', 'Junction in '+j.away+' m'); const key = j.key+JSON.stringify(j.ways); if (key === last.j) return; if (!last.j){ navigator.vibrate?.([60, 60, 60]); scrollTo({ top:0 }); } last.j = key; $('jW').innerHTML = '';
  j.ways.forEach((w, i) => { const b = document.createElement('button'), t = document.createElement('b'), n = document.createElement('span'); b.type = 'button'; b.innerHTML = svg(ICON[w.icon] || ICON.ahead); if (!w.icon) b.firstChild.style.transform = 'rotate('+(+w.angle || 0)+'deg)'; t.textContent = w.name; n.textContent = w.note; b.append(t, n); b.setAttribute('aria-pressed', String(!!w.on)); b.disabled = !!w.failed; b.addEventListener('click', () => press(b, 'way', { key:j.key, i })); $('jW').append(b); });
}

$('turn').addEventListener('click', () => { if (S && !S.turning) press($('turn'), 'turn'); });
$('pause').addEventListener('click', () => S && press($('pause'), last.go ? 'resume' : 'pause'));
$('cam').addEventListener('click', () => S && press($('cam'), 'camera'));
$('snd').addEventListener('click', () => S && press($('snd'), 'sound'));
$('sC').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && S) press(b, b.dataset.do); });
$('end').addEventListener('click', async () => {
  if (!S || asking) return; asking = true; const keeps = S.can?.save, c = await showSheet({ title:'End your ride?', text:keeps ? 'It is saved on the device you\'re riding on. To discard it, use that screen.' : 'There is too little to save, so it isn\'t kept.', buttons:[{ label:keeps ? 'Save and end' : 'End ride', value:'end', kind:'primary' }, { label:'Keep riding', value:'' }], dismissValue:'' });
  asking = false; if (c === 'end' && S) press($('end'), 'end');
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) awake(true); });

(async () => {
  const supabase = createSupabaseClient(), user = await requireAuth(supabase);
  const lines = () => { if (!S) text('link', up ? 'Connected, no ride yet' : navigator.onLine === false ? 'No internet' : 'Connecting…'); };
  link = followRide(supabase, user.id, {
    onLink(v){ up = v === 'on'; lines(); },
    onState(s){ if (s) return draw(s); wait('Lost touch with your ride', 'Your ride carries on by itself. This picks it up again as soon as both devices are online.'); lines(); },
    onBye(b){ ended = true; wait(b.saved ? 'Ride saved' : b.kept ? 'Ride kept on your other device' : 'Ride ended', b.saved ? 'Nice work. It\'s in your history.' : b.kept ? 'It couldn\'t be saved yet. Your other device says what happens next.' : 'Start another one and it appears here by itself.', b.saved && b.ride ? 'rides.html?summary='+encodeURIComponent(b.ride) : ''); lines(); },
  });
  lines(); addEventListener('offline', lines); addEventListener('online', lines);
})();
