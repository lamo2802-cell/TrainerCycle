// The finish of a crit race once more: what is written over the picture, and the buttons. The cameras are world3d/replay.js.
import { clock } from './world-hud.js?v=7';

const css = c => 'rgb('+c.map(v => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2) * .96)).join(' ')+')';
const secs = s => s < 60 ? Math.round(s)+' seconds' : clock(s);
export const gap = (t, laps) => laps > 0 ? '+'+laps+' lap'+(laps > 1 ? 's' : '') : '+'+(t < 1 ? t.toFixed(2) : t.toFixed(1))+' s'; // hundredths when it was that close
const HTML = `<div class="rp-top"><p class="rp-tag"><i></i>Replay</p><h2 data-k="title"></h2><p class="rp-go"><b data-k="left"></b> <span data-k="more"></span></p></div>
<ol class="rp-l" data-k="list" aria-label="Over the line"></ol>
<div class="rp-b"><button type="button" data-k="again">Watch again</button><button type="button" class="main" data-k="done">Back to results</button></div><div class="rp-dark"></div>`;
const wait = ms => new Promise(r => setTimeout(r, ms));

// Plays it, and is done when the rider goes back. False when there was nothing to show
export async function watchFinish(ride){
  const show = ride.replay(); if (!show) return false; const race = ride.race, el = document.createElement('section'); el.className = 'rp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Replay of the finish'); el.innerHTML = HTML; document.body.append(el); document.body.classList.add('rp-on');
  const k = Object.fromEntries([...el.querySelectorAll('[data-k]')].map(e => [e.dataset.k, e])), last = {}, text = (n, v) => { if (last[n] !== v){ last[n] = v; k[n].textContent = v; } }; let out = false, run = 0, shown = -1;
  const dark = on => el.classList.toggle('dark', on);
  // black until what stands round the line is there: the ride may be at the other end of the lap by now
  const play = async () => { const me = ++run; dark(true); show.begin(); const hurry = ride.w.hurry, from = performance.now(); ride.w.hurry = true; const p = ride.w.route.at(0, {}); await wait(450); while (!out && me === run && performance.now() - from < 6000 && !ride.w.built(p.x, p.z, 130)) await wait(100); ride.w.hurry = hurry; if (out || me !== run) return; dark(false); show.hold = false; };
  show.onPart = (p, i) => { if (!i) return; dark(true); show.hold = true; const me = run; setTimeout(() => { if (!out && me === run){ dark(false); show.hold = false; } }, 700); };
  const row = (o, i, first) => { const li = document.createElement('li'); li.innerHTML = '<em></em><i></i><b></b><span></span>'; li.children[0].textContent = i + 1; li.children[1].style.background = o.me ? 'var(--accent)' : css(o.jersey); li.children[2].textContent = (o.me ? 'You' : o.name)+' · '+o.no; li.children[3].textContent = i ? gap(o.done.t - first.done.t, first.done.laps - o.done.laps) : clock(o.done.t); if (o.me) li.className = 'me'; return li; };
  const tick = setInterval(() => {
    const p = show.p, w = p.who, m = show.togo - .05, l = show.over ? show.film.finish : show.in; /* at the end also those who came in after the last picture */ text('title', show.k ? 'Your last 200 metres' : 'The last 200 metres'); text('left', m > 0 ? Math.min(200, Math.ceil(m / 5) * 5)+' m' : 'Finish'); text('more', m > 0 ? 'to go' : show.k ? secs(p.late)+' after '+(l[0] ? l[0].name : 'the winner') : w.me ? 'You win' : w.name+' wins');
    el.classList.toggle('slow', show.rate < .6 && !show.over && !show.hold); el.classList.toggle('over', show.over);
    if (l.length !== shown){ shown = l.length; const mine = l.findIndex(o => o.me), from = Math.max(1, Math.min(l.length - 6, mine < 0 ? 1e9 : mine - 2)); k.list.replaceChildren(...l.map((o, i) => i && (i < from || i > from + 5) ? null : row(o, i, l[0])).filter(Boolean)); }
  }, 80);
  play(); k.done.focus();
  return new Promise(done => {
    const close = () => { if (out) return; out = true; clearInterval(tick); document.removeEventListener('keydown', key, true); show.close(); document.body.classList.remove('rp-on'); el.remove(); done(true); };
    // the keys of the ride do nothing here
    const key = e => { if (e.key === 'Escape'){ e.preventDefault(); close(); } if (e.key !== 'Tab') e.stopPropagation(); }; document.addEventListener('keydown', key, true);
    k.done.addEventListener('click', close); k.again.addEventListener('click', play); ride.closeReplay = close;
  });
}
