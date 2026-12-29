// Your crit races, read back out of saved rides. The place is in the ride's name ("Broughton: Crit race, 3rd of 13");
// the rest (level, best lap) is in the first line of its samples, so it is saved, kept offline and deleted with the ride.
import { isoDate } from './plan-schedule.js?v=6';

export const RACE_HREF = 'world.html?ride=crit&race=1';
export const LEVEL_NAMES = { easy:'Easier', club:'Even', hard:'Tough' };
export const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const NAME = /: Crit race, (?:(\d+)(?:st|nd|rd|th) of (\d+)|not finished)$/;
const clock = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

// rides: completed_rides rows in any order. Newest first: { id, at, day, place, of }; place is null when it wasn't finished
export function racesIn(rides){
  return rides.map(r => { const m = !['strava', 'garmin', 'manual'].includes(r.source) && NAME.exec(r.workout_name || ''); return m && { id:r.id, at:r.started_at, day:isoDate(new Date(r.started_at)), place:m[1] ? +m[1] : null, of:m[2] ? +m[2] : null }; })
    .filter(Boolean).sort((a, b) => a.at < b.at ? 1 : -1);
}
// { ride id: { level, minutes, lap: best lap in seconds, laps } }
export async function loadRaceFacts(supabase, userId){
  const { data, error } = await supabase.from('completed_rides').select('id,race:samples->0->race').eq('user_id', userId).like('workout_name', '%: Crit race, %'); if (error) throw error;
  return Object.fromEntries((data || []).filter(r => r.race).map(r => [r.id, r.race]));
}

// The body of the card on Progress → My Fitness: { title, html }
export function raceCard(races, facts = {}){
  if (!races.length) return { title:'Your first race is waiting', html:'<p>You against 10 to 15 riders matched to your FTP, round the streets of Broughton. Your wins, best finish and best lap will show here.</p><div class="mf-btns rc-go"><a class="go" href="' + RACE_HREF + '">Race the crit</a></div>' };
  const done = races.filter(r => r.place), wins = done.filter(r => r.place === 1).length, best = done.reduce((b, r) => !b || r.place < b.place || r.place === b.place && r.of > b.of ? r : b, null);
  const laps = races.map(r => ({ r, lap:Number(facts[r.id] && facts[r.id].lap) })).filter(x => x.lap > 0), fast = laps.reduce((b, x) => !b || x.lap < b.lap ? x : b, null);
  const day = r => new Date(r.at).toLocaleDateString('en-GB', { day:'numeric', month:'short' }), num = (label, value, note) => '<span>' + label + '<b>' + value + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span>';
  const title = wins ? wins + (wins === 1 ? ' win' : ' wins') + ' from ' + races.length + (races.length === 1 ? ' race' : ' races') : races.length + (races.length === 1 ? ' race' : ' races') + ' so far';
  return { title, html:'<div class="mf-nums rc-nums">' + num('Wins', wins) + num('Best finish', best ? nth(best.place) : '–', best ? 'of ' + best.of + ', ' + day(best) : '') + num('Best lap', fast ? clock(fast.lap) : '–', fast ? day(fast.r) : '') + '</div>'
    + '<div class="mf-bests">' + races.slice(0, 5).map(r => { const f = facts[r.id] || {}, level = LEVEL_NAMES[f.level], note = [level && level + ' rivals', f.lap > 0 && 'best lap ' + clock(f.lap)].filter(Boolean).join(', ');
      return '<button type="button" class="mf-best" data-ride="' + esc(r.id) + '"><span>' + day(r) + (note ? '<small>' + note + '</small>' : '') + '</span><span><b>' + (r.place ? nth(r.place) + ' of ' + r.of : 'Not finished') + '</b></span></button>'; }).join('') + '</div>'
    + '<div class="mf-btns rc-go"><a href="' + RACE_HREF + '">Race again</a></div>' };
}
