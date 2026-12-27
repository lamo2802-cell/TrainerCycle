// Optional 3D scenery for Live Ride. The workout, trainer control and recording all stay in live.html; this only
// reads the rider's power and cadence and draws. If the 3D fails for any reason the normal screen comes back and the
// ride carries on.
const store = { get(k, d = ''){ try { return localStorage.getItem('tc_world_' + k) ?? d; } catch (_) { return d; } }, set(k, v){ try { localStorage.setItem('tc_world_' + k, v); } catch (_) {} } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const opts = (list, v) => list.map(([a, t]) => `<option value="${a}"${a === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
const PLACES = [[12250, 'Port de Sa Calobra'], [10300, 'The pine valley'], [6200, 'The gorge road'], [3400, 'The hairpins'], [3000, 'Nus de Sa Corbata'], [2350, 'Coll dels Reis'], [-1, 'Road to Escorca']];

export function liveWorld({ panel, main, mass, isFreeRide, sendGrade, distanceShown }){
  let ride = null, stage = null, loading = false, on = false, taken = 0, hud = 0, lastGrade = null, gradeAt = 0, last = { watts:0, cadence:0 }, moving = false, run = 0;
  const box = document.createElement('div'); box.className = 'block w3-setup';
  box.innerHTML = `<div class="block-title">Scenery <span class="need">optional</span></div>
    <select id="w3Where" aria-label="Scenery">${opts([['', 'Numbers only'], ['port', '3D: climb Sa Calobra'], ['top', '3D: descend Sa Calobra']], store.get('where'))}</select>
    <div class="w3-more" ${store.get('where') ? '' : 'hidden'}>
      <label>Rider<select id="w3Sex">${opts([['male', 'Man'], ['female', 'Woman']], store.get('sex', 'male'))}</select></label>
      <label>Company<select id="w3Mate">${opts([['', 'Ride alone'], ['1', 'Ride with a partner']], store.get('mate'))}</select></label>
      <label>Picture<select id="w3Quality">${opts([['', 'Choose for me'], ['low', 'Light (older tablets)'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra (gaming PC)']], store.get('quality'))}</select></label>
      <label>Hills on a free ride<select id="w3Hills">${opts([['0', 'Leave my trainer alone'], ['0.5', 'Feel half the gradient'], ['1', 'Feel the full gradient']], store.get('hills', '0'))}</select></label>
      <p class="w3-note">Your speed and distance follow the real slopes. Workouts still hold your target watts.</p>
      <p class="w3-note w3-credit">Map data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. Contains modified Copernicus data.</p>
    </div>`;
  panel.appendChild(box); const $ = s => box.querySelector(s);
  for (const [id, k] of [['#w3Where', 'where'], ['#w3Sex', 'sex'], ['#w3Mate', 'mate'], ['#w3Quality', 'quality'], ['#w3Hills', 'hills']]) $(id).addEventListener('change', e => { store.set(k, e.target.value); if (k === 'where') box.querySelector('.w3-more').hidden = !e.target.value; });

  const bar = document.createElement('div'); bar.className = 'w3-bar';
  bar.innerHTML = `<div class="w3-chip"><b id="w3Grade">0%</b><span id="w3Place"></span></div><select id="w3Cam" aria-label="Camera"></select><button id="w3Sound" aria-pressed="false">Sound off</button><button id="w3Off">Numbers only</button>`;
  main.querySelector('.dash').after(bar); const b = s => bar.querySelector(s);
  const sound = v => { if (!ride) return; ride.setSound(v); b('#w3Sound').textContent = v ? 'Sound on' : 'Sound off'; b('#w3Sound').setAttribute('aria-pressed', v); store.set('sound', v ? '1' : ''); };
  b('#w3Sound').addEventListener('click', () => sound(!ride?.snd)); b('#w3Cam').addEventListener('change', e => { ride?.setView(e.target.value); store.set('view', e.target.value); }); b('#w3Off').addEventListener('click', () => close());

  function show(){
    if (!ride) return; const g = ride.grade * 100, t = ride.toSummit; b('#w3Grade').textContent = (g < 0 ? '\u2212' : '') + Math.abs(g).toFixed(1) + '%';
    b('#w3Place').textContent = PLACES.find(p => ride.s > p[0])[1] + (t != null ? ' \u00b7 ' + (t / 1000).toFixed(1) + ' km to the top' : '');
    const k = +store.get('hills', '0'); if (k && moving && isFreeRide()) { const now = performance.now(), want = Math.max(-10, Math.min(15, g * k)); if (lastGrade === null || Math.abs(want - lastGrade) >= .2 && now - gradeAt > 1500) { lastGrade = want; gradeAt = now; sendGrade(want); } }
  }
  async function open(){
    if (on || !store.get('where')) return; on = true; loading = true; const mine = ++run;
    stage = document.createElement('div'); stage.className = 'w3-stage'; stage.innerHTML = '<canvas></canvas><div class="w3-load" role="status">Loading Majorca</div>'; document.body.prepend(stage); document.documentElement.classList.add('w3-on'); distanceShown();
    try {
      const { RideWorld, CAMERAS } = await import('./world3d/ride.js?v=1'); const el = stage.querySelector('.w3-load'); const kit = store.get('sex') === 'female' ? 'coral' : store.get('kit', 'green') || 'green';
      const r = await RideWorld.create({ canvas: stage.querySelector('canvas'), quality: store.get('quality'), sex: store.get('sex', 'male') || 'male', kit, partner: !!store.get('mate'), mass: mass(), start: store.get('where'), onProgress: p => { el.textContent = 'Loading Majorca ' + Math.round(p * 100) + '%'; } });
      if (mine !== run) { r.dispose(); return; } // the ride was stopped while this was loading
      r.lift = innerWidth < 601 ? .13 : .11; r.resize(); // lift the picture so the bike clears the chart and buttons
      ride = r; loading = false; ride.onLost = () => close(); document.documentElement.classList.toggle('w3-low', r.quality === 'low'); b('#w3Cam').innerHTML = opts(CAMERAS, store.get('view', 'chase')); if (CAMERAS.some(c => c[0] === store.get('view'))) ride.setView(store.get('view'));
      ride.set({ ...last, moving }); taken = 0; ride.start(); stage.classList.add('ready'); if (store.get('sound')) sound(true); show(); hud = setInterval(show, 500);
    } catch (e) { console.warn('3D scenery unavailable', e); if (mine === run) close(); }
  }
  function close(){ run++; clearInterval(hud); if (lastGrade) sendGrade(0); lastGrade = null; if (ride) { try { ride.dispose(); } catch (_) {} } ride = null; loading = on = false; stage?.remove(); stage = null; document.documentElement.classList.remove('w3-on', 'w3-low'); distanceShown(); }
  return {
    open, close,
    feed(watts, cadence){ if (watts != null) last.watts = watts; if (cadence != null) last.cadence = cadence; else if (watts != null && !last.cadence) last.cadence = watts > 10 ? 80 : 0; ride?.set(last); },
    move(v){ moving = v; ride?.set({ moving: v }); },
    // metres ridden in the 3D world since the last call, or null when it isn't showing
    metres(){ if (!ride) return null; const d = ride.dist - taken; taken = ride.dist; return d >= 0 && d < 200 ? d : 0; },
  };
}
