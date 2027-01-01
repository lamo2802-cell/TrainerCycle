// Progress: your best time on every climb you have ridden from foot to top in TrainerCycle World. The times are read out
// of the saved rides (world-climbs.js), so nothing extra is stored in the account.
import { Climbs } from './world-climbs.js?v=4';
import { CLIMBS, PLACE_NAMES } from './world-climb-list.js?v=1';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
const day = at => { const d = new Date(at); return d.toLocaleDateString('en-GB', d.getFullYear() === new Date().getFullYear() ? { day:'numeric', month:'short' } : { day:'numeric', month:'short', year:'numeric' }); };
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
const road = c => (c.length / 1000).toFixed(1) + ' km, ' + c.gain + ' m up' + (c.from ? ', from the ' + c.from : '');
const href = c => 'world.html?ride=' + c.ride + '&amp;climb=' + c.id;

// Reads the rides this device hasn't read yet and calls changed(bests, reading) at the start, after each ride with a climb in it, and at the end.
export async function loadClimbBests(supabase, userId, changed){
  const all = new Climbs('tc_climbs_' + userId); changed(climbBests(all), true);
  let ok = false; try { ok = await all.read(supabase, userId, CLIMBS, PLACE_NAMES, () => changed(climbBests(all), true)); } catch(e){ console.error('climb times', e); }
  changed(climbBests(all), false, !ok);
}
// [{ climb, best, n: times ridden, gain: seconds taken off the best before it, or null }], biggest climb first
export function climbBests(all){
  return CLIMBS.map(climb => { const l = all.of(climb.id).filter(a => a.ride !== 'now'); if (!l.length) return null; // 'now': ridden a moment ago and not in the history yet
    const best = l.reduce((m, a) => a.t < m.t ? a : m), before = l.filter(a => a.at < best.at).map(a => a.t); return { climb, best, n:l.length, gain:before.length ? Math.min(...before) - best.t : null }; })
    .filter(Boolean).sort((a, b) => b.climb.gain - a.climb.gain);
}

// The card on Progress → My Fitness: { title, html }, with the bests set most recently
export function climbCard(bests){
  const go = (id, text, cls = '') => '<a' + cls + ' href="' + href(CLIMBS.find(c => c.id === id)) + '">' + text + '</a>';
  if (!bests.length) return { title:'Your first climb is waiting', html:'<p>Ride a climb from foot to top in 3D and your best time on it shows here.</p><div class="mf-btns rc-go">' + go('worlaby-hill', 'Climb Worlaby Hill', ' class="go"') + go('calobra', 'Climb Sa Calobra') + '</div>' };
  const late = [...bests].sort((a, b) => b.best.at - a.best.at);
  return { title:bests.length + (bests.length === 1 ? ' climb' : ' climbs') + ' ridden', html:'<div class="mf-bests">' + late.slice(0, 4).map(({ climb:c, best:b, gain }) => '<button type="button" class="mf-best" data-ride="' + esc(b.ride) + '"><span>' + esc(c.name) + '<small>' + road(c) + '</small></span><span><b>' + clock(b.t) + '</b><small>' + (gain >= 1 ? clock(gain) + ' quicker, ' : '') + day(b.at) + '</small></span></button>').join('') + '</div>'
    + '<div class="mf-btns rc-go"><a data-view="records" href="?view=records#climbs">All climb times</a>' + go(late[0].climb.id, 'Ride ' + esc(late[0].climb.name) + ' again') + '</div>' };
}
// The panel on Progress → Records: every climb, by place
export function climbTable(bests, reading, failed){
  const note = t => '<div class="empty-note">' + t + '</div>';
  if (!bests.length) return note(reading ? 'Reading your 3D rides…' : failed ? 'Couldn\'t read your 3D rides. Check your connection and refresh.' : 'Ride a climb from foot to top in <a href="world.html?race=0" style="color:var(--accent)">TrainerCycle World</a> and your best time on it shows here.');
  const places = PLACE_NAMES.filter(p => bests.some(b => b.climb.place === p));
  return places.map(p => '<table class="run-recs climb-recs"><thead><tr><th>' + esc(p) + '</th><th>Best</th><th class="opt">Power</th><th class="opt">Ridden</th><th>Date</th></tr></thead><tbody>'
    + bests.filter(b => b.climb.place === p).map(({ climb:c, best:b, n }) => '<tr data-ride="' + esc(b.ride) + '"><td>' + esc(c.name) + '<small>' + road(c) + '</small></td><td class="t">' + clock(b.t) + '</td><td class="p opt">' + (b.w ? b.w + ' W' : '–') + '</td><td class="opt">' + times(n) + '</td><td>' + day(b.at) + '</td></tr>').join('') + '</tbody></table>').join('')
    + (failed ? note('Some rides couldn\'t be read, so a newer best may be missing. Check your connection and refresh.') : '');
}
