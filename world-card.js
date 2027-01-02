// The one picture card on Today that leads into TrainerCycle World. What it shows depends on what is going on: your crit
// race of today or yesterday, and otherwise by turns the race, Broughton as it is there right now, and Mallorca.
import { daysBetween } from './plan-schedule.js?v=6';
import { racesIn, nth, circuitOf, RACE_HREF, BLYTON_HREF, SILVERSTONE_HREF } from './races.js?v=3';
import { sunAt, festival } from './world3d/almanac.js';
import { Weather } from './world3d/weather.js';

const AT = [53.565, -.548]; // Broughton, the same fixed point as in route-info-broughton.js: never where the rider is
const NOW_HREF = 'world.html?ride=low-villages&now=1'; // now=1: the hour, weather and season as they are there

const RACE = { kicker:'Crit race', title:'Race the Broughton crit', text:'You against 10 to 15 riders matched to your FTP. It takes about half an hour.', go:'Race', href:RACE_HREF, img:'cards/race.webp', alt:'A line of racers on the way up a street in Broughton' };
const BLYTON = { kicker:'Crit race', title:'Race at Blyton Park', text:'Flat, wide and fast: laps of the motor circuit on the old airfield, against 10 to 15 riders matched to your FTP.', go:'Race', href:BLYTON_HREF, img:'cards/blyton.webp', alt:'Racers under the finish arch of the circuit at Blyton Park' };
const SILVERSTONE = { kicker:'Crit race', title:'Race at Silverstone', text:'Copse, Maggotts, Becketts and an uphill sprint to the line, in front of full grandstands. Or ride the whole Formula 1 lap on your own.', go:'Race', href:SILVERSTONE_HREF, img:'cards/silverstone.webp', alt:'Racers in Luffield corner at Silverstone, with full grandstands behind' };
const MALLORCA = { kicker:'TrainerCycle World', title:'Ride out to the Formentor lighthouse', text:'Sun, sea and one of the best roads in Mallorca. Your trainer follows every slope.', go:'Ride it', href:'world.html?ride=cap-de-formentor', img:'whatsnew-mallorca.webp', alt:'A rider on the cliff road to the Formentor lighthouse, with the sea behind' };

export function resultCard(r, today){
  const when = daysBetween(r.day, today) ? 'Yesterday' : 'Today', c = circuitOf(r), away = { [BLYTON_HREF]:BLYTON, [SILVERSTONE_HREF]:SILVERSTONE }[c.href], base = { kicker:when + '’s race', go:'Race again', href:c.href, ...(away ? { img:away.img, alt:away.alt } : { img:'cards/crowd.webp', alt:'Racers coming to the finish between the crowds in Broughton' }) };
  if (!r.place) return { ...base, title:'Unfinished business at the crit', text:'You didn’t get to the finish last time. A new field is ready when you are.' };
  if (r.place === 1) return { ...base, title:'You won the ' + c.short + ' crit!', text:'You beat ' + (r.of - 1) + ' others. A new field lines up every time, so can you do it again?' };
  return { ...base, title:'You came ' + nth(r.place) + ' of ' + r.of + ' in the crit', text:r.place < 4 ? 'On the podium. Next time, the top step?' : 'A new field lines up every time, and no two races go the same way.' };
}
// Broughton at this moment. w: the weather there, once it is known: { temp, rain, snow, fog, cover }
export function nowCard(ms, w){
  const dark = sunAt(ms, ...AT).el < -4, fest = festival(ms), month = new Date(ms).getMonth(), winter = month > 9 || month < 3, wet = !!w && w.rain > 0 && !w.snow, cold = !!w && w.temp <= 1;
  const feel = !w ? '' : w.snow ? 'snowy' : wet ? 'wet' : w.fog > .3 ? 'foggy' : cold ? 'frosty' : w.temp < 7 ? 'cold' : w.cover < .3 ? 'clear' : '';
  const base = { kicker:'Broughton now' + (w && Number.isFinite(w.temp) ? ' · ' + (Math.round(w.temp) || 0) + ' °C' : ''), go:'Ride there', href:NOW_HREF, img:'cards/' + (dark ? wet ? 'night-wet' : 'night' : 'wet') + '.webp', alt:'Club riders passing the Red Lion Inn in Broughton' + (dark ? ' at night' : '') };
  const night = 'It’s dark' + (feel ? ' and ' + feel : '') + ' there';
  if (dark && fest === 'christmas') return { ...base, title:'The Christmas lights are on in Broughton', text:night + '. Fancy a night ride with the club?', img:wet ? base.img : 'cards/christmas.webp' };
  if (dark && fest === 'halloween') return { ...base, title:'It’s Halloween in Broughton', text:night + ', with pumpkins and ghosts on the houses. Fancy a night ride?' };
  if (dark) return { ...base, title:'Fancy a night ride?', text:night + '. The street lights are on, and so are your bike lights.' };
  const day = { ...base, img:wet ? base.img : winter ? 'cards/winter.webp' : 'whatsnew-broughton.webp', text:'Real roads, the real weather, and club riders for company.' };
  if (wet) return { ...day, title:'It’s raining in Broughton', text:'Join the club run anyway. You’ll be the only one who stays dry.' };
  if (feel === 'snowy' || feel === 'foggy' || feel === 'frosty') return { ...day, title:'It’s ' + feel + ' in Broughton', text:'Join the club run anyway, from somewhere warm.' };
  return { ...day, title:w && w.cover < .5 ? 'The sun’s out in Broughton' : 'Join the club run round Broughton' };
}
// which card today: the race comes round more often until you have ridden one, and not on a day when rest is advised
export function pickCard({ rides, today, rest }){
  const races = racesIn(rides), last = races[0]; if (last && daysBetween(last.day, today) <= 1) return resultCard(last, today);
  const turns = (races.length ? ['now', 'race', 'mallorca', 'silverstone', 'now', 'blyton', 'mallorca'] : ['race', 'now', 'silverstone', 'mallorca', 'blyton']).filter(t => !rest || !['race', 'blyton', 'silverstone'].includes(t)), n = daysBetween('2026-12-29', today);
  return { race:RACE, blyton:BLYTON, silverstone:SILVERSTONE, mallorca:MALLORCA, now:'now' }[turns[(n % turns.length + turns.length) % turns.length]];
}

const CSS = `
.wc{ display:grid; grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); padding:0; overflow:hidden; color:var(--text); text-decoration:none; }
.wc:hover{ border-color:var(--accent); } .wc:focus-visible{ outline:2px solid var(--accent); outline-offset:2px; }
.wcp{ display:block; overflow:hidden; min-width:0; }
.wc img{ display:block; width:100%; height:100%; min-height:176px; object-fit:cover; background:var(--panel-2); }
.wc > div{ display:flex; flex-direction:column; align-items:flex-start; justify-content:center; padding:18px 20px; min-width:0; }
.wc small{ font-size:12.5px; color:var(--text-dim); } .wc b{ font-size:19px; line-height:1.25; margin:3px 0 5px; } .wc p{ margin:0 0 13px; font-size:13.5px; line-height:1.45; color:var(--text-dim); }
@media (max-width:600px){ .wc{ grid-template-columns:minmax(0,1fr); } .wc img{ height:auto; min-height:0; aspect-ratio:20/9; } .wc > div{ padding:13px 16px 16px; } }
`;
function fill(a, c){
  const [pic, box] = a.children, img = pic.firstChild, [kicker, title, text, go] = box.children; a.href = c.href; if (img.getAttribute('src') !== c.img) img.src = c.img; img.alt = c.alt; kicker.textContent = c.kicker; title.textContent = c.title; text.textContent = c.text; go.textContent = c.go;
}
export function mountWorldCard(slot, opt){
  if (!slot || navigator.onLine === false) return; // the World's roads need a connection
  if (!document.getElementById('worldCardCss')){ const s = document.createElement('style'); s.id = 'worldCardCss'; s.textContent = CSS; document.head.append(s); }
  const a = document.createElement('a'), c = pickCard(opt); a.className = 't-panel wc'; a.innerHTML = '<span class="wcp"><img width="1120" height="504" alt=""></span><div><small></small><b></b><p></p><span class="t-btn sm"></span></div>'; slot.replaceWith(a);
  if (c !== 'now') return fill(a, c);
  // say what is known already, then add the weather when it comes; after 2.5 seconds without an answer it stays as it is
  fill(a, nowCard(Date.now())); Weather.load(AT, '').then(w => { if (w.real && a.isConnected) fill(a, nowCard(Date.now(), w.now)); }).catch(() => {});
}
