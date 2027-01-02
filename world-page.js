// TrainerCycle World: choose where to start and which way to go, connect a trainer, ride, save.
// The 3D world is in world3d/, the numbers over it in world-hud.js, Bluetooth in world-trainer.js.
// window.TC_PREVIEW = true runs it without an account: the power slider only, and nothing is saved.
import { Route, RIDES, PLACES } from './world3d/route.js';
import { placeOf } from './world3d/route-info.js';
import { Hud, section, drawProfile, km, clock, ago } from './world-hud.js?v=7';
import { Climbs, Attempt } from './world-climbs.js?v=4';
import { TurnPanel } from './world-turn.js?v=1';
import { RideMap, MAPS, MAPNAME } from './world-map.js?v=2';
import { createDevices } from './world-trainer.js?v=2';
import { Workout, WorkoutPanel, pctOf, zoneColour, blocks, stepName, stepLine, total, wakeSound, beep, sayNext } from './world-workout.js?v=3';
import { RacePanel, results, ring, LEVELS, nth } from './world-race.js?v=4';
import { TTPanel, Bests, ttResults, summary, title as ttTitle, facts as ttFacts, BIKE, WARM, warmRoute } from './world-tt.js?v=2';
import { watchFinish } from './world-replay.js?v=1';
import { rideTime } from './world3d/pace.js';
import { notify, ask, showSheet } from './sheet.js?v=4';
import { shareRide } from './ride-remote.js?v=2';
import { opening, Loader, RideFilm } from './world-intro.js?v=3';
import { photoKey, photosOf, photoRow, dropPhotos } from './ride-photos.js?v=1';

const $ = id => document.getElementById(id), preview = !!window.TC_PREVIEW, BASE = new URL('./world3d/', import.meta.url).href;
const pref = { get(k, d){ try { return localStorage.getItem('tc_world_'+k) ?? d; } catch(_){ return d; } }, set(k, v){ try { localStorage.setItem('tc_world_'+k, v); } catch(_){} } };
let user = null, supabase = null, app = null, rides = [], ftp = 200, weight = null, smoothing = 3;
let routes = [], route = null, dir = pref.get('dir') === '-1' ? -1 : 1, from = 0, ride = null, hud = null, devices = null, busy = false, climbs = null, attempt = null, fork = null, map = null, turned = false, photos = null;
let bests = null, ttp = null, ttDone = false; // the time trial: your bests, the panel over the ride, and whether you are in
let race = null, raced = null, fullTank = 0; // the crit race: the panel over the ride, how it ended, and what is known of your own tank, in joules
let choices = null, picker = null, chosen = null, wk = null, panel = null, idle = 0; // the workout: what can be picked, the one picked, and the one being ridden

// opened from a workout ("Ride it", ride-where.js): ?load=<workout>, and &plan=&day= when it is a plan session. The page then only asks where
const query = new URLSearchParams(location.search); let asked = preview ? null : query.get('load');
const askedLink = query.get('plan') && !isNaN(parseInt(query.get('day'), 10)) ? { planId:query.get('plan'), dayIndex:parseInt(query.get('day'), 10) } : null;
if (asked){ $('title').textContent = 'Where do you want to ride?'; $('title').after($('lead'), $('workout')); $('workout').hidden = false; $('wkText').textContent = 'Loading your workout…'; $('wkPick').hidden = true; }

// ---- the start page ----
for (const [id, key] of [['oSex', 'sex'], ['oKit', 'kit'], ['oHill', 'hill'], ['oOthers', 'others'], ['oGroup', 'group'], ['oQ', 'quality'], ['oSnd', 'sound'], ['oSize', 'size'], ['oTime', 'time'], ['oSky', 'sky'], ['oSeason', 'season'], ['oYear', 'year'], ['oSun', 'sun'], ['oFest', 'fest'], ['oLevel', 'level'], ['oMin', 'minutes'], ['oWarm', 'warm'], ['oPhoto', 'photos'], ['oBike', 'bike'], ['oRiv', 'tt_others'], ['oTtWarm', 'tt_warm']]){
  const v = pref.get(key, null), el = $(id); if (v !== null && [...el.options].some(o => o.value === v)) el.value = v;
  el.addEventListener('change', () => { pref.set(id === 'oKit' ? kitKey() : key, el.value); if (id === 'oHill') devices?.setStrength(+el.value); if (id === 'oSize') showSize(); if (route?.circuit) aboutLaps(); else if (timed()) aboutTT(); });
}
function showSize(){ document.documentElement.classList.toggle('far', $('oSize').value === 'far'); if (ride) hud?.layout(ride.dir); } // larger numbers, to read a TV from the bike
showSize();
// each place has its own usual jersey, and remembers the one you picked there
const kitKey = () => route && route.place !== PLACES.mallorca ? 'kit_'+route.place.kit : 'kit';
// how long a ride takes at a steady effort, to the nearest five minutes
const steady = () => { const f = chosen && picker.facts(chosen, ftp); return Math.max(60, Math.round((f ? f.steps.reduce((a, s) => a + (pctOf(s, ftp) ?? 65) * s.duration, 0) / total(f.steps) / 100 : .7) * ftp / 5) * 5); }, mass = () => (weight || 73) + 9;
const about = s => { const m = Math.max(5, Math.round(s / 300) * 5), h = Math.floor(m / 60); return h ? h+' h'+(m % 60 ? ' '+String(m % 60).padStart(2, '0') : '') : m+' min'; };
let L = 0; const along = s => dir > 0 ? s : L - s; // distance along the way we're going <-> distance along the road
function drawSetup(){
  const n = 200; drawProfile($('prof'), section(route, along(0), along(L), n), { lo:0, pad:8, base:.1 });
  const top = route.climbsFor(dir).filter(c => Math.abs(c.b - c.a) > 2500); $('names').innerHTML = ''; let last = -1;
  for (const c of top){ const x = Math.abs(along(c.b)) / L; if (x - last < 105 / $('names').clientWidth) continue; last = x; const s = document.createElement('span'); s.textContent = c.name; s.style.left = Math.max(12, Math.min(86, x * 100))+'%'; $('names').append(s); }
  const pick = $('place'), begin = route.ends[dir > 0 ? 0 : 1], stops = [{ s:along(0), name:begin }].concat(route.climbsFor(dir).map(c => ({ s:c.a, name:'Foot of '+c.name })), route.places.filter(p => p.name !== begin || along(p.s) > 500)).map(p => ({ at:Math.round(Math.max(0, Math.min(L - 1000, along(p.s))) / 50) * 50, name:p.name })).filter(p => p.name && p.at < L - 2500).sort((a, b) => a.at - b.at);
  pick.innerHTML = '<option value="">Anywhere on the profile</option>'; for (const p of stops) pick.add(new Option(p.name+(p.at ? ' · '+km(p.at, 0)+' km in' : ''), p.at)); $('from').max = Math.floor((L - 1000) / 50) * 50;
}
function setFrom(v, keep){
  $('tt').hidden = !timed(); if (route.circuit) return aboutLaps(); if (timed()) return aboutTT(); if (!$('race').hidden){ $('race').hidden = true; showWorkout(); }
  from = Math.max(0, Math.min(L - 1000, v)); const x = from / L * 100; $('pin').style.left = $('gone').style.width = x+'%'; if (+$('from').value !== from) $('from').value = from; if (!keep) $('place').value = [...$('place').options].some(o => o.value !== '' && +o.value === from) ? String(from) : '';
  const a = along(from), b = along(L), next = route.climbAt(a, dir) || route.climbsFor(dir).find(c => (c.a - a) * dir >= 0); const up = Math.round(route.gain(a, b) / 10) * 10;
  $('sum').innerHTML = '<b>'+km(L - from)+' km</b> '+(route.ride.loop ? (from ? 'back to ' : 'round to ') : 'to ')+route.ends[dir > 0 ? 1 : 0]+', <b>'+up+' m</b> of climbing. <span>'+(next ? (route.climbAt(a, dir) ? 'You start on ' : 'First climb: ')+next.name+'.' : route.ride.loop ? 'No more climbs from here.' : 'No big climbs left on this side.')+'</span>'; $('from').setAttribute('aria-valuetext', km(from)+' kilometres in');
  const secs = rideTime(route, a, b, steady(), mass()), long = about(secs), need = chosen ? total(picker.facts(chosen, ftp).steps) : 0; $('sum').insertAdjacentHTML('beforeend', ' About <b>'+long+'</b> at '+(chosen ? 'your workout\'s average of ' : 'a steady ')+steady()+' W.'+(need > secs * 1.05 ? ' Your workout is longer than this: '+(route.ride.loop ? 'carry on for another lap to finish it.' : 'at the end you turn round and ride back.') : '')); $('what').innerHTML = '<b></b><span></span>'; $('what').firstChild.textContent = route.ride.name; $('what').lastChild.textContent = ' · '+km(L - from, 0)+' km · about '+long;
  showTimes(); const p = route.at(a, {}), [mx, my] = onMap(p.x, p.z); $('at').setAttribute('cx', mx); $('at').setAttribute('cy', my);
}
// a time trial: a course from line to line, one way only. A workout from a link or a plan is not ridden as one
const timed = () => !!route?.ride.tt, group = r => r.ride.tt ? 'tt' : r.place;
function ttTime(r){ const f = Math.max(80, Math.round(ftp * .95 / 5) * 5); return { f, t:rideTime(r, r.ride.tt.go, r.ride.tt.go + r.ride.tt.miles * 1609.344, f, mass(), $('oBike').value === 'tt' ? .78 : .97) }; }
function aboutTT(){
  const T = route.ride.tt, b = $('oBike').value, best = bests?.best(route.id, b), all = bests?.of(route.id, b) || [], other = b === 'tt' ? 'road' : 'tt', best2 = bests?.best(route.id, other), g = ttTime(route), end = T.go + T.miles * 1609.344; from = 0; $('gone').style.width = '0'; $('times').hidden = true; $('race').hidden = true; $('workout').hidden = true; $('oTime').parentElement.hidden = true; $('oGroup').parentElement.hidden = true;
  $('sum').innerHTML = '<b>'+T.miles+' miles</b> ('+km(T.miles * 1609.344)+' km), <b>'+Math.round(route.gain(T.go, end))+' m</b> of climbing. <span>About '+clock(Math.round(g.t / 5) * 5)+' at '+g.f+' W.</span>';
  const warm = $('oTtWarm').value === '1'; $('ttWarm').hidden = !warm; if (warm){ $('ttWarm').innerHTML = blocks(WARM.steps, ftp)+'<p></p>'; $('ttWarm').lastChild.textContent = 'Your trainer holds each step while you ride '+(T.fold ? 'down the climb to its foot' : 'the road up to the start')+'. Then you have 30 seconds on the line, and the clock starts.'; }
  $('ttSum').textContent = (best ? 'Your best here on the '+BIKE[b]+': '+clock(best.t)+', '+best.w+' W, '+ago(best.d)+'.'+(all.length > 1 ? ' You have ridden it '+(all.length === 2 ? 'twice' : all.length+' times')+'.' : '') : 'You have no time here on the '+BIKE[b]+' yet.')+(best2 ? ' On the '+BIKE[other]+': '+clock(best2.t)+'.' : '')+' Each bike has its own bests.'+($('oRiv').value === '1' ? ' The others are matched to your FTP of '+Math.round(ftp)+' W and ride the same kind of bike.' : '')+(asked || chosen ? ' Your workout stays off in a time trial.' : '');
  $('what').innerHTML = '<b></b><span></span>'; $('what').firstChild.textContent = route.ride.name; $('what').lastChild.textContent = best ? ' · best '+clock(best.t) : ' · time trial'; const p = route.at(T.go, {}), [mx, my] = onMap(p.x, p.z); $('at').setAttribute('cx', mx); $('at').setAttribute('cy', my);
}
// a race on the circuit, instead of laps. A workout from a link or a plan is ridden as laps
// (the Grand Prix lap at Silverstone is for laps only: race: false)
const canRace = () => !!route?.circuit && route.ride.race !== false, racing = () => canRace() && !asked && !(chosen && query.get('load')) && pref.get('race', '') === '1';
const past = () => { try { return JSON.parse(pref.get('races', '[]')) || []; } catch(_){ return []; } };
function showRace(){
  const on = racing(); $('race').hidden = !canRace() || !!asked || !!(chosen && query.get('load')); $('raceOpt').hidden = !on; $('oTime').parentElement.hidden = on || !route.place.live; for (const b of $('raceOn').children) b.setAttribute('aria-checked', String(!!b.dataset.race === on)); $('workout').hidden = on || !(asked || choices?.library.length); if (!on) return;
  const lap = rideTime(route, 0, route.length, ftp * .95, mass()), min = +$('oMin').value + 2.5 * lap / 60 + ($('oWarm').value ? lap * 1.35 / 60 : 0), l = past().slice(-5).reverse(); $('raceSum').textContent = 'About '+Math.round(min)+' minutes in all. The others are matched to your FTP of '+Math.round(ftp)+' W. Your trainer follows the road, so you choose how hard you go.'+(l.length ? ' Your last '+(l.length > 1 ? 'races' : 'race')+': '+l.map(r => nth(r.p)).join(', ')+'.' : '');
  $('sum').lastChild.textContent = ''; $('what').lastChild.textContent = ' · race · '+$('oMin').value+' min + 2 laps';
}
$('raceOn').addEventListener('click', e => { const b = e.target.closest('[data-race]'); if (b){ pref.set('race', b.dataset.race); setFrom(0); } });
// a circuit has no start point to choose: how long a lap is, and how many go into the workout
const lapTime = r => rideTime(r, 0, r.length, steady(), mass());
function aboutLaps(){
  from = 0; $('gone').style.width = '0'; $('times').hidden = true; const t = lapTime(route), m = t / 60, need = chosen ? total(picker.facts(chosen, ftp).steps) : 0, best = +pref.get('best_'+route.id, 0), n = Math.max(1, Math.round(need / t)); $('sum').innerHTML = '<b>'+km(L)+' km</b> a lap, <b>'+Math.round(route.gain(0, L))+' m</b> of climbing each time round. <span></span>';
  $('sum').lastChild.textContent = 'About '+(m < 9.5 ? Math.max(1, Math.round(m)) : about(t).replace(' min', ''))+' min a lap at '+(chosen ? 'your workout\'s average of ' : 'a steady ')+steady()+' W.'+(chosen ? ' Your workout is about '+n+(n > 1 ? ' laps.' : ' lap.') : ' Ride as many as you like.')+(best ? ' Your best lap: '+clock(best)+'.' : '');
  $('what').innerHTML = '<b></b><span></span>'; $('what').firstChild.textContent = route.ride.name; $('what').lastChild.textContent = ' · laps of '+km(L)+' km'; const p = route.at(0, {}), [mx, my] = onMap(p.x, p.z); $('at').setAttribute('cx', mx); $('at').setAttribute('cy', my); showRace();
}
// your times on the climbs still ahead
function showTimes(){
  const a = along(from), list = climbs ? route.climbsFor(dir).filter(c => (c.a - a) * dir >= -30).map(c => ({ c, all:climbs.of(c.id) })) : []; $('times').hidden = !list.some(x => x.all.length); if ($('times').hidden) return;
  const ul = $('times').querySelector('ul'); ul.innerHTML = ''; for (const { c, all } of list){ const li = document.createElement('li'), best = climbs.best(c.id), last = all[all.length - 1]; li.innerHTML = '<b></b><i></i><span></span>'; li.children[0].textContent = c.name; li.children[1].textContent = best ? clock(best.t) : '–'; li.children[2].textContent = !best ? 'Not ridden yet' : all.length < 2 ? 'Ridden '+ago(best.at) : 'PB '+ago(best.at)+' · '+(last.at === best.at ? all.length+' attempts' : 'last '+clock(last.t)+' · '+all.length+' attempts'); ul.append(li); }
}
// every climb of the world, once, for finding them in saved rides
const everyClimb = () => [...new Map(routes.flatMap(r => r.climbs.map(c => { const at = s => { const p = r.at(s, {}); return r.lonlat(p.x, p.z); }; return [c.id, { id:c.id, name:c.name, a:at(c.a), b:at(c.b), length:Math.abs(c.b - c.a) }]; }))).values()];
// the map: a picture of the country round the ride, in metres on the world's own grid, drawn as a window 1080 wide that fits the ride
const VIEW_W = 1080, VIEW_H = 575; let view = null;
const onMap = (x, z) => [(x - view.x) / view.m, (z - view.z) / view.m];
function mapView(){ // m: metres to one unit of the drawing
  const map = route.place.map, xs = route.p.map(p => p[0]), zs = route.p.map(p => p[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), deep = map.size * map.h / map.w;
  const m = Math.min(Math.max((x1 - x0) * 1.42 / VIEW_W, (z1 - z0) * 1.32 / VIEW_H, route.circuit ? 0 : map.size / VIEW_W * .4), map.size / VIEW_W, deep / VIEW_H), fit = (a, b, lo, size, n) => Math.max(lo, Math.min(lo + size - m * n, (a + b - m * n) / 2));
  return { m, x:fit(x0, x1, map.x, map.size, VIEW_W), z:fit(z0, z1, map.z, deep, VIEW_H) };
}
function drawMap(){
  const m = route.place.map; view = mapView(); const src = BASE+m.file, [ix, iy] = onMap(m.x, m.z), iw = m.size / view.m, ih = iw * m.h / m.w, close = (x, z) => route.p.some((p, i) => i % 50 === 0 && Math.hypot(p[0] - x, p[2] - z) < 1500);
  const line = (r, cls) => '<path class="'+cls+'" d="M'+r.p.filter((_, i) => i % 14 === 0 || i === r.n - 1).map(p => onMap(p[0], p[2]).map(v => v.toFixed(1)).join(' ')).join('L')+'"/>', ends = [0, route.length].map(s => { const p = route.at(s, {}), [x, y] = onMap(p.x, p.z); return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="9"/>'; }).join('');
  $('map').innerHTML = '<image href="'+src+'" x="'+ix.toFixed(1)+'" y="'+iy.toFixed(1)+'" width="'+iw.toFixed(1)+'" height="'+ih.toFixed(1)+'" preserveAspectRatio="none"/>'+routes.filter(r => r !== route && !r.circuit && !r.ride.tt && r.place === route.place && (r.parts.filter(q => q.i1 - q.i0 > 200).length < 2 || r.ride.loop)).map(r => line(r, 'other')).join('')+line(route, 'edge')+line(route, 'mine')+ends+(route.ride.names || m.names).filter(([, x, z, , near]) => { const [a, b] = onMap(x, z); return a > 40 && a < VIEW_W - 40 && b > 30 && b < VIEW_H - 20 && (!near || close(x, z)); }).map(([n, x, z, k]) => { const [a, b] = onMap(x, z), side = { end:[22, 36, 'start'], start:[-18, -22, 'end'], cape:[62, -32, 'end'], below:[0, 46, 'middle'], mid:[0, 0, 'middle'] }[k], wide = n.length * 15, over = k === 'end' ? a + 22 + wide > VIEW_W : k === 'start' && a - 18 < wide, [dx, dy, t] = over ? [Math.max(wide / 2 + 12 - a, Math.min(VIEW_W - 12 - wide / 2 - a, 0)), -30, 'middle'] : side; return '<text x="'+(a + dx).toFixed(0)+'" y="'+(b + dy).toFixed(0)+'" text-anchor="'+t+'">'+n+'</text>'; }).join('')+'<circle id="at" r="14"/>';
}
const lead = () => { $('lead').textContent = asked || chosen ? 'Pick the road for your workout. Your trainer holds each target, whatever the slope.' : timed() ? 'You, the road and the clock. Eleven courses in Mallorca and round Broughton, from five miles to twenty-five.' : route.place.lead; };
function setRide(id){
  const was = route && group(route); route = routes.find(r => r.id === id) || routes[0]; L = route.length; pref.set('ride', route.id); pref.set('ride_'+groupKey(group(route)), route.id); if (group(route) !== was) listRides(group(route)); for (const b of $('places').children) b.setAttribute('aria-checked', String(b.place === group(route))); for (const b of $('rides').children){ const on = b.dataset.ride === route.id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
  $('about').textContent = route.ride.text; $('oKit').value = pref.get(kitKey(), '') || route.place.kit; $('oGroup').parentElement.hidden = !route.place.modules?.group; for (const id of ['oTime', 'oSky', 'oSeason', 'oFest']) $(id).parentElement.hidden = !route.place.live; $('oYear').parentElement.hidden = $('oSun').parentElement.hidden = !!route.place.live; lead();
  for (const b of document.querySelectorAll('[data-dir]')) b.textContent = route.ride.loop ? route.ride.loop[+b.dataset.dir > 0 ? 0 : 1] : 'To '+route.ends[+b.dataset.dir > 0 ? 1 : 0]; drawMap(); for (const e of [document.querySelector('[data-dir]').parentElement, $('place').parentElement, $('from'), $('pin')]) e.hidden = route.circuit || timed(); setDir(route.circuit || timed() ? 1 : pref.get('dir') === '-1' ? -1 : 1);
}
// one button for each place, then the rides of the place that is picked
const groupKey = p => p === 'tt' ? 'tt' : p.id || p.kit;
function listPlaces(){
  for (const p of new Set(routes.map(group))){ const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = p === 'tt' ? 'Time trials' : p.name; b.place = p; b.addEventListener('click', () => { if (group(route) !== p) setRide(pref.get('ride_'+groupKey(p), '') || routes.find(r => group(r) === p).id); }); $('places').append(b); }
}
const rideFacts = r => r.ride.tt ? r.place.name+' · '+r.ride.tt.miles+' miles, '+Math.round(r.gain(r.ride.tt.go, r.ride.tt.go + r.ride.tt.miles * 1609.344) / 5) * 5+' m up' : r.circuit ? 'Laps of '+km(r.length)+' km, '+Math.round(r.gain(0, r.length))+' m up, about '+Math.max(1, Math.round(lapTime(r) / 60))+' min each' : km(r.length, 0)+' km, '+Math.round(r.gain(0, r.length) / 10) * 10+' m up, '+about(rideTime(r, 0, r.length, steady(), mass()));
function listRides(place){
  $('rides').innerHTML = ''; for (const r of routes.filter(r => group(r) === place)){ const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.ride = r.id; b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = r.ride.name; b.lastChild.textContent = rideFacts(r); b.addEventListener('click', () => { const open = !$('rides').classList.contains('shut'); setRide(r.id); if (open) fold(true); }); $('rides').append(b); } fold(!asked);
}
// a long list shows only the ride that is picked, until you ask for the others
function fold(shut){
  const n = $('rides').children.length, long = n > 4; $('rides').classList.toggle('shut', shut && long); $('more').hidden = !long; $('more').setAttribute('aria-expanded', String(!shut)); $('more').textContent = shut ? 'Choose from all '+n+' rides' : 'Show fewer'; if (shut && long) $('places').scrollIntoView({ block:'nearest' });
}
$('more').addEventListener('click', () => fold(!$('rides').classList.contains('shut')));
$('rides').addEventListener('keydown', e => { const d = { ArrowDown:1, ArrowRight:1, ArrowUp:-1, ArrowLeft:-1 }[e.key]; if (!d) return; e.preventDefault(); fold(false); const mine = routes.filter(r => group(r) === group(route)), i = (mine.indexOf(route) + d + mine.length) % mine.length; setRide(mine[i].id); $('rides').children[i].focus(); });
const fromKey = () => 'from_'+route.id+'_'+dir;
function setDir(d){ dir = d; if (!route.circuit && !timed()) pref.set('dir', d); for (const b of document.querySelectorAll('[data-dir]')) b.setAttribute('aria-checked', String(+b.dataset.dir === d)); drawSetup(); setFrom(+pref.get(fromKey(), 0) || 0); }
document.querySelectorAll('[data-dir]').forEach(b => b.addEventListener('click', () => route && setDir(+b.dataset.dir)));
$('from').addEventListener('input', () => { setFrom(+$('from').value); pref.set(fromKey(), from); });
$('place').addEventListener('change', () => { if ($('place').value !== ''){ setFrom(+$('place').value, true); pref.set(fromKey(), from); } });
addEventListener('resize', () => { clearTimeout(drawSetup.t); drawSetup.t = setTimeout(() => { if (ride) hud?.layout(ride.dir); else if (route){ drawSetup(); setFrom(from); } }, 150); });

// ---- the workout ----
function choose(w){ chosen = w; lead(); showWorkout(); for (const b of $('rides').children) b.lastChild.textContent = rideFacts(routes.find(r => r.id === b.dataset.ride)); setFrom(from, true); }
function chooseAsked(){
  const w = choices?.library.find(w => w.id === asked), id = asked; asked = null; $('wkPick').hidden = false; if (w){ const of = choices.linkOf; if (askedLink) choices.linkOf = x => x === id ? askedLink : of(x); choose(w); }
  else { lead(); showWorkout(); $('msg').textContent = 'That workout couldn\'t be opened here. '+(choices?.library.length ? 'Choose another, or just ride.' : 'Check your connection and reload the page.'); } ready();
}
function showWorkout(){
  $('workout').hidden = !choices || !choices.library.length || racing() || timed(); $('wkPick').textContent = chosen ? 'Change' : 'Choose'; $('wkShow').hidden = !chosen; $('wkText').textContent = chosen ? chosen.name : choices?.today.length ? choices.today[0].why+': '+choices.today[0].w.name : 'None, just ride';
  if (chosen){ const f = picker.facts(chosen, ftp); $('wkShow').innerHTML = blocks(f.steps, ftp)+'<p></p>'; $('wkShow').lastChild.textContent = f.text+'. The trainer is in ERG, so the hills change your speed, not your effort.'; }
}
$('wkPick').addEventListener('click', async () => { const w = await picker.pickWorkout(choices, ftp, chosen); if (w !== undefined && !ride) choose(w); });
function beginWorkout(w){ wk = new Workout(w, ftp, choices.linkOf(w.id)); panel = new WorkoutPanel($('hud'), wk, doWorkout); idle = 0; wakeSound(); follow(); }
const loud = () => !!ride?.snd;
// without a trainer the power slider does what the trainer would: it goes to the target
function follow(){ if (real || !wk) return; const w = wk.target; if (w != null){ $('w').value = w; $('wv').textContent = $('w').value; } }
function workoutSays(what){
  if (what === 'step'){ hud.toast(stepName(wk.step, ftp), stepLine(wk, wk.step)); if (loud()) beep(1200, 200); follow(); }
  else if (what === 'done'){ closeWorkout(); if (ride.tt) return; hud.toast('Workout complete', real ? 'Your trainer follows the road again. Ride on, or end the ride from the menu' : 'Ride on, or leave from the menu'); if (loud()) beep(1200, 500); }
  else if (loud() && what === 'count') beep(880, 120); else if (loud() && what === 'soon') sayNext(wk);
}
function closeWorkout(){ panel?.close(); panel = null; }
function doWorkout(d){ if (!wk?.active) return; if (d === 'skip') return workoutSays(wk.skip()); wk.nudge(d === 'less' ? -5 : d === 'more' ? 5 : 100 - wk.pct); follow(); }

// ---- trainer and heart rate ----
let raw = { watts:0, cadence:null, at:0, turned:0 }, recent = [], bpm = null, strap = false;
devices = createDevices({
  onBike(d){ const now = performance.now(); if (d.cadence != null){ raw.cadence = d.cadence; raw.turned = now; } if (d.power != null){ raw.watts = d.power; raw.at = now; recent.push([now, d.power]); } if (d.heartRate && !strap) bpm = d.heartRate; },
  onHr(v){ strap = v != null; bpm = v; },
  onChange(link){ const el = $(link.kind === 'trainer' ? 'dTrainer' : 'dHr'), on = link.connected; el.className = 'dev '+(on ? 'on' : link.state); el.querySelector('.st').textContent = link.text; el.querySelector('button').textContent = on ? 'Change' : link.name ? 'Connect '+link.name : 'Connect'; ready(); },
});
devices.setStrength(+$('oHill').value);
for (const [id, link] of [['dTrainer', devices.trainer], ['dHr', devices.hr]]){ if (link.name && !preview) $(id).querySelector('button').textContent = 'Connect '+link.name; $(id).querySelector('button').addEventListener('click', () => link.connect(link.connected)); }
const power = (sec = smoothing) => { const now = performance.now(); while (recent.length && now - recent[0][0] > 10000) recent.shift(); if (now - raw.at > 3500) return 0; const r = recent.filter(x => now - x[0] <= Math.max(.3, sec) * 1000); return r.length ? r.reduce((a, x) => a + x[1], 0) / r.length : raw.watts; };
function ready(){
  if (!route || busy || ride) return; const go = $('go'), on = devices.trainer.connected; if (asked){ go.textContent = 'Loading your workout…'; return; } go.disabled = false; go.textContent = preview ? 'Start riding' : on ? 'Ride' : 'Connect your trainer'; $('look').hidden = preview || on;
}

// ---- riding ----
let real = false, state = 'idle', began = 0, elapsed = 0, log = [], carry = 0, lastTick = 0, still = 0, startS = 0, lap = 0, lapName = '', timer = 0, halted = false, lock = null, saving = false;
const auto = () => state === 'auto';
async function start(withTrainer){
  if (busy) return; busy = true; let veil = null; const go = $('go'), msg = $('msg'); go.disabled = true; $('look').hidden = true; msg.textContent = '';
  try {
    if (withTrainer && !(await app.canStart())){ busy = false; ready(); return; }
    go.textContent = 'Loading 0%'; real = withTrainer; if (route.circuit) startS = 0; else if (timed()) startS = route.ride.tt.go; else { const end = route.place.margin || 60; startS = Math.max(end, Math.min(L - end, along(from))); }
    veil = new Loader({ base:BASE, route, start:startS, dir, title:chosen && !racing() && !timed() ? chosen.name : route.ride.name, facts:loadFacts() });
    let road = route.id; const warm = timed() && $('oTtWarm').value === '1'; if (warm){ const w = await warmRoute(route, r => Route.load(BASE, r), { ftp, mass:mass(), bike:$('oBike').value, margin:route.place.margin || 60 }); road = w.route; startS = w.start; }
    engine = await import('./world3d/ride.js'); cameras = engine.CAMERAS; const { RideWorld } = engine;
    ride = await RideWorld.create({ canvas:$('view'), ride:road, ...looks($('oQ').value || pref.get('auto', '')), race:racing() ? { level:$('oLevel').value, minutes:+$('oMin').value, warm:!!$('oWarm').value, tank:fullTank, avoid:past().slice(-1).flatMap(r => r.with || []) } : null, tt:timed() ? { bike:$('oBike').value, others:$('oRiv').value === '1', warm, best:bests?.best(route.id, $('oBike').value) || null } : null, start:startS, dir, onProgress:p => { go.textContent = 'Loading '+Math.round(p * 100)+'%'; veil.progress(p); } });
    watch();
    if ($('oSnd').value === '1') ride.setSound(true); const v = pref.get('camera', 'chase'); if (cameras.some(c => c[0] === v)) ride.setView(v);
    hud = new Hud($('hud'), { route:ride.w.route, ftp, weight }); attempt = new Attempt(climbs, 'now', real || preview); hud.layout(ride.dir); $('hud').className = 'hud on '+pref.get('hud', ''); $('ctl').hidden = false; $('bTurn').hidden = !!route.circuit || !!ride.tt; document.body.classList.toggle('can-turn', !route.circuit && !ride.tt); $('watts').hidden = real;
    map = new RideMap($('hud').querySelector('.hd-top'), BASE, () => setMap(mapNow() === 'near' ? 'all' : 'near')); map.show(mapNow()); fork = new TurnPanel($('fork')); turned = false; if (route.circuit){ ride.best = +pref.get('best_'+route.id, 0) || undefined; onLaps(); } ride.onRoad = (way, road) => { turned = true; attempt.onto(road, ride.s, ride.dir); hud.onto(road, way, ride); };
    photos = real && $('oPhoto').value === '1' ? new (await import('./world-photos.js?v=2')).Photos(() => photoKey(user.id, began)) : null; began = 0; elapsed = 0; log = []; recent = []; wk = null; raced = null; ttp = null; ttDone = false; if (ride.tt) beginTT(); else if (ride.race){ race = new RacePanel($('hud'), ride.race, hud); race.level = $('oLevel').value; } else if (chosen) beginWorkout(chosen); lap = 0; lapName = ''; still = 0; state = 'ready'; if (!real) resume(); else banner('Start pedalling', ready_());
    ride.start(); { const x = ride.w.day?.wx; if (x?.real) hud.toast('The weather in '+route.place.name+' now', x.now.text[0].toUpperCase()+x.now.text.slice(1)+(x.now.temp !== undefined ? ', '+Math.round(x.now.temp)+' °C' : '')); } $('setup').hidden = true; veil.done(); lastTick = performance.now(); timer = setInterval(tick, 200); wake(true); if (!preview) shared = shareRide(supabase, user.id, { state:rideState, acts:ACTS, onPhone:() => hud.toast('Phone connected', 'It shows your numbers and works the buttons') });
  } catch(e){ console.error(e); veil?.close(); ride?.dispose?.(); ride = null; msg.textContent = /WebGL|context/i.test(e.message) ? 'This browser can\'t show 3D graphics. Try Chrome on a newer phone, tablet or computer.' : 'The world couldn\'t load. Check your connection and try again.'; }
  busy = false; if (!ride) ready();
}
// what the loading picture says under the name of the ride
function loadFacts(){
  if (timed()) return route.ride.tt.miles+' mile time trial'; if (route.circuit) return racing() ? 'Crit race, '+$('oMin').value+' minutes and 2 laps' : 'Laps of '+km(L)+' km';
  const up = Math.round(route.gain(along(from), along(L)) / 10) * 10, [a, b] = dir > 0 ? route.ends : [...route.ends].reverse(); return (chosen ? route.ride.name : route.ride.loop ? route.ride.loop[dir > 0 ? 0 : 1] : b === route.ride.name ? 'From '+(from ? 'along the road' : a) : 'To '+b)+' · '+km(L - from)+' km, '+up+' m up';
}
const ready_ = () => ride.tt?.warm && ride.tt.warming ? 'Ten minutes of warm-up on the road to the start' : ride.tt ? 'You are number '+ride.tt.no+'. The countdown begins when you do' : ride.race ? 'You are number '+ride.race.me.no+'. The race rolls out when you do' : 'The clock starts when you do';
// the small map: a circuit starts with the whole lap, a road with what is around you, and each remembers what you pick
const mapKey = () => route.circuit ? 'map_lap' : 'map', mapNow = () => { const v = pref.get(mapKey(), ''); return MAPS.includes(v) ? v : route.circuit ? 'all' : 'near'; };
function setMap(v){ pref.set(mapKey(), v); map?.show(v); }
let cameras = [], lostPicture = false, engine = null, changing = false, slow = 0;
const looks = quality => ({ quality, sex:$('oSex').value, kit:$('oKit').value, others:$('oOthers').value === '1', group:route.place.modules?.group && +$('oGroup').value ? { n:+$('oGroup').value } : null, when:route.place.live ? { time:$('oTime').value, weather:$('oSky').value, season:$('oSeason').value, fest:$('oFest').value } : null, year:$('oYear').value, sun:$('oSun').value, ftp, mass:mass(), name:(user && user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name)) || '' }); // the name: for the signs the crowd holds up, on this screen only
// a lap done: the display says how it went, and the best one is remembered on this device
function onLaps(){ if (route.circuit) ride.onLap = l => { if (!ride.race){ hud.lap(l); photos?.lapped(ride, l, () => ride); } if (real || preview) pref.set('best_'+route.id, Math.min(l.t, l.best ?? 1e9).toFixed(1)); }; }
function watch(){ window.__ride = ride; lostPicture = false; ride.onLost = () => { banner('The picture stopped', 'Your ride is still being recorded. Menu, then Picture, brings it back.'); lostPicture = true; }; }
// ---- the picture setting, also while riding: the ride goes on and is recorded while the new picture loads
const PICS = { basic:'Basic', low:'Light', medium:'Medium', high:'High', ultra:'Ultra' };
async function pickPicture(){
  const now = ride.quality, list = document.createElement('div'); list.className = 'pics'; for (const [v, name] of Object.entries(PICS)){ const b = document.createElement('button'); b.type = 'button'; b.dataset.sheetValue = v; b.textContent = name; if (v === now) b.setAttribute('aria-current', 'true'); list.append(b); }
  const q = await showSheet({ title:'Picture', text:'More detail needs a faster computer. Your ride carries on while the picture changes.', content:list, buttons:[{ label:'Cancel', value:'' }], dismissValue:'' });
  if (q && (q !== now || lostPicture)) setPicture(q);
}
async function setPicture(q){
  if (!ride || changing || state === 'saved') return; changing = true; const old = ride, box = $('view').parentElement; let img = null;
  try { if (!lostPicture){ old.w.draw(old.t); img = new Image(); img.className = 'still'; img.alt = ''; img.src = $('view').toDataURL('image/jpeg', .8); box.append(img); } } catch(_){}
  lostPicture = true; old.halt(); const c = $('view').cloneNode(); $('view').replaceWith(c); const say = t => banner('Changing the picture', t); say('Your ride carries on');
  try {
    const next = await engine.RideWorld.again(old, { canvas:c, ...looks(q), onProgress:p => { if (state !== 'saved') say('Your ride carries on · '+Math.round(p * 100)+'%'); } }); if (state === 'saved'){ next.dispose(); return; }
    ride = next; onLaps(); watch(); slow = 0; $('oQ').value = q; pref.set('quality', q); ride.start(); banner(''); if (state === 'manual' || auto()) pause(state); else if (state === 'ready') banner('Start pedalling', ready_()); hud.toast('Picture: '+PICS[q]);
  } catch(e){ console.error(e); banner('The picture didn\'t load', 'Your ride is still being recorded. Menu, then Picture, to try another.'); }
  finally { img?.remove(); changing = false; }
}
// a picture that stays slow: say so once, and let "Choose for me" start lower next time
function checkPace(gap){
  if (lostPicture || document.hidden || ride.t < 15 || slow < 0) return; slow = ride.fps < 13 ? slow + gap : 0; if (slow < 12000) return; slow = -1;
  const at = engine.LEVELS.indexOf(ride.quality), less = engine.LEVELS[at - 1]; if (!less) return; if (!$('oQ').value) pref.set('auto', less); hud.toast('The picture is slow here', 'Menu, then Picture: try '+PICS[less]);
}
function banner(text, small){ const b = $('banner'); b.hidden = !text; b.classList.toggle('count', /^\d+$/.test(text)); if (text){ b.textContent = text; if (small){ const s = document.createElement('small'); s.textContent = small; b.append(s); } } }
function resume(){ if (!began) began = Date.now(); state = 'riding'; still = 0; banner(''); $('bPause').setAttribute('aria-label', 'Pause'); $('bPause').innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>'; }
function pause(how){ if (how === 'manual' && ride?.tt?.live && !ride.tt.paused){ ride.tt.paused = true; hud.toast('The clock has stopped', 'You can carry on, but this one won\'t count as a best'); } state = how; halted = false; banner(how === 'auto' ? 'Paused' : 'Ride paused', how === 'auto' ? 'Pedal to carry on' : 'Press play to carry on'); $('bPause').setAttribute('aria-label', 'Resume'); $('bPause').innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'; }
function tick(){
  if (!ride) return; const now = performance.now(), gap = Math.min(5000, now - lastTick); lastTick = now;
  const fresh = now - raw.at < 3500, w = real ? power() : +$('w').value, c = real ? (now - raw.turned < 3000 ? raw.cadence : null) : w < 5 ? 0 : Math.min(98, 66 + w * .085), pedalling = real ? fresh && (raw.watts > 15 || (raw.cadence || 0) > 15) : w >= 5;
  if (pedalling && (state === 'ready' || auto())) resume();
  // rolling downhill without pedalling is riding; standing still is not
  if (state === 'riding' && real){ still = !pedalling && ride.v < .7 ? still + gap : 0; // a race does not wait for anybody who stops, unless the trainer has gone, or nobody comes back to it for five minutes
    const live = ride.tt ? ride.tt.live : ride.race && !ride.race.me.done && ride.race.racing; if (live && !devices.trainer.connected){ pause('auto'); banner('Trainer lost', (ride.tt ? 'The clock' : 'The race')+' waits while it reconnects. Then pedal to carry on'); }
    else if (ride.tt?.warm && ride.tt.held) still = 0; // the countdown after a warm-up does not wait for your legs
    else if (live && still > 3000 && still < 3e5){ if (!halted){ halted = true; banner(ride.tt ? 'The clock is running' : 'The race goes on', ride.tt ? 'Pedal to carry on' : 'Pedal to chase them'); } } else { if (halted){ halted = false; banner(''); } if (still > 3000) pause('auto'); } }
  const on = state === 'riding'; if (wk?.active){ idle = pedalling ? 0 : idle + Math.min(gap, 1000); wk.waiting = idle > 3000; } // coasting stops the workout's clock, not the ride
  ride.set({ watts:real ? power(1.5) : w, cadence:real && raw.watts < 6 ? 0 : c || (w > 15 ? 80 : 0), turning:(c || 0) > 30, moving:on }); // some trainers send a cadence of 0 when they cannot tell
  if (on){
    if (document.hidden || lostPicture){ for (let t = gap / 1000; t > 0; t -= .1) ride.advance(Math.min(.1, t)); ride.last = 0; } // no picture is being drawn, so move the ride along here
    if (ride.tt?.held){ carry = 0; if (!ride.tt.warm) began = Date.now(); } else carry += gap; while (carry >= 1000){ carry -= 1000; second(fresh ? Math.max(0, raw.watts) : real ? 0 : w, c); }
  }
  if (real){ devices.setPower(state !== 'saved' && wk?.active ? wk.hold(on) : null); devices.setGrade(state === 'saved' ? 0 : ride.grade * 100); }
  checkPace(gap);
  if (real && on && !devices.trainer.connected) banner('Trainer lost', 'Reconnecting by itself'); else if (on && $('banner').textContent.startsWith('Trainer lost')) banner('');
  const done = attempt.update(ride, elapsed + carry / 1000, on ? w : null, Date.now()); if (done) hud.finished(done);
  if (photos && on && !document.hidden && !lostPicture && !ride.show) photos.update(ride, elapsed, done);
  hud.update(ride, { watts:w, cadence:c, hr:bpm, elapsed, attempt }, now); panel?.update(w, on || state === 'ready', now); map.update(ride); showTurn(); if (race) raceTick(now); if (ride.tt?.warm){ if (ride.tt.warming) warmTick(); hud.r.ends = [hud.r.ends[0], ride.tt.warming || ride.tt.phase === 'wait' ? 'the start' : 'the finish']; } if (ttp) ttTick(now); $('hud').classList.toggle('asking', fork.update(ride));
}
// the race: what is called out, and the results a few seconds after you cross the line
function raceTick(now){
  const r = ride.race; race.update(ride, now, c => { hud.toast(c.t, c.n); if (c.sound && ride.snd) ring(ride.snd.a, c.sound); }); if (!r.me.done || raced) return; const st = r.standings(), p = st.findIndex(x => x.o.me) + 1; raced = { place:p, title:'Crit race, '+nth(p)+' of '+st.length }; hud.toast(p === 1 ? 'You win!' : nth(p)+' of '+st.length, 'Race over'); photos?.finish(ride, p, st.length, st[p - 1].t, st[p - 1].laps);
  if (real || preview){ const l = past(); l.push({ d:Date.now(), p, n:st.length, level:race.level, with:r.riders.filter(o => !o.me).map(o => o.name) }); pref.set('races', JSON.stringify(l.slice(-20))); }
  setTimeout(showResults, 6000);
}
// the results, and from there the finish again from the roadside, as often as you like. A ride with a trainer goes on and is recorded meanwhile
function showResults(){
  if (!ride || !raced || state === 'saved' || ride.show) return; results(ride.race, { real, film:!lostPicture && !changing && !!ride.film?.parts().length, onSave:() => end(true), onAgain:leave, onFilm:async () => { if (state !== 'saved' && !lostPicture && !changing) await watchFinish(ride); showResults(); } });
}
// the time trial: the countdown in the middle of the picture, the panel, and the result sheet once you are in
function beginTT(){
  if (!ride.tt.warming) return beginClock(); wk = new Workout(WARM, ftp); panel = new WorkoutPanel($('hud'), wk, doWorkout); idle = 0; wakeSound(); follow();
}
// the warm-up, and the way from its end to the line. The first starters are away while you are still warming up
function warmTick(){
  const T = ride.tt, left = T.a - ride.s, early = (T.foot ?? T.a) - ride.s < 75; if (T.phase === 'roll') return; if (wk?.active && !early){ T.count = Math.max(T.count, 45 + total(wk.steps) - wk.gone); if (wk.state === 'on') T.count = 45 + total(wk.steps) - wk.gone; return; }
  if (wk?.active){ wk.end(); closeWorkout(); } beginClock(); T.count = Math.min(T.count, 45); hud.toast('Warm-up done', 'Roll up to the line. 30 seconds there, and then you go');
  if (left < 350){ T.phase = 'roll'; return; } const veil = document.createElement('div'); veil.className = 'veil'; $('view').after(veil); T.phase = 'wait'; banner('To the start line'); const bring = async () => { const r = ride; try { await r.toStart(); } catch(e){ console.warn(e); r.s = T.a - 90; T.phase = 'roll'; } if (r !== ride){ ride.s = r.s; ride.cam.init = false; } }; // the rest of the way is not ridden: the picture goes dark for a moment
  setTimeout(() => bring().finally(() => { if ($('banner').textContent === 'To the start line') banner(''); veil.classList.add('gone'); setTimeout(() => veil.remove(), 700); }), 550);
}
function beginClock(){ ttp = new TTPanel($('hud'), ride.tt); ttp.onCount = n => { if (state === 'riding') banner(n ? String(n) : '', n > 10 ? 'Get your breath back' : n > 5 ? 'Get ready' : n ? 'Clipped in, breathe out' : ''); }; wakeSound(); }
function ttTick(now){
  const T = ride.tt; ttp.update(ride, now, c => hud.toast(c.t, c.n), (hz, ms) => { if (loud()) beep(hz, ms); }); if (!T.done || ttDone) return; ttDone = true; const s = summary(T); if (real || preview){ bests?.add({ ...ttFacts(T), d:began }); }
  hud.toast(clock(T.done.t), (s.pb ? s.was ? 'A new best!' : 'Your first time here' : 'Over the line')+(s.place ? ', '+nth(s.place)+' of '+s.of : '')); photos?.timed(ride, { miles:T.miles, t:T.done.t, w:T.done.w, v:T.done.v, pb:s.pb && !!s.was }); setTimeout(showTT, 6000);
}
function showTT(){ if (ride?.tt?.done && state !== 'saved') ttResults(ride.tt, { real, onSave:() => end(true), onAgain:leave }); }
function second(w, c){
  if (wk?.active){ const what = wk.second(); if (what) workoutSays(what); } const target = wk?.state === 'on' && !wk.waiting ? wk.target : null;
  const p = ride.w.route.at(ride.s, {}), [lat, lng] = ride.w.route.lonlat(p.x, p.z), k = ride.w.route.climbAt(ride.s, ride.dir), name = ride.w.route.circuit ? 'Lap '+((ride.laps || 0) + 1) : k ? k.name : ''; if (name !== lapName){ if (log.length) lap++; lapName = name; }
  log.push({ elapsed, stepIdx:wk ? (wk.state === 'on' ? wk.i : -1) : lap, stepElapsed:0, power:real ? Math.round(w) : '', cadence:c != null ? Math.round(c) : '', hr:bpm || '', target:target ?? '', dist:Math.round(ride.dist * 10) / 10, lat:+lat.toFixed(6), lng:+lng.toFixed(6), ele:Math.round(Math.max(0, p.y) * 10) / 10, ...(name ? { lap:name } : {}) }); elapsed++;
}
// ---- the phone remote (remote.html): what it shows, and what its buttons do here
let shared = null;
function rideState(){
  const R = ride.w.route, w = Math.round(real ? power() : +$('w').value), c = $('hC').textContent, k = R.climbAt(ride.s, ride.dir), s = wk?.active ? wk.step : null, n = s && wk.next, tint = x => { const t = wk.watts(x); return zoneColour(t == null ? null : t / wk.ftp * 100); }, live = state !== 'saved', J = fork.at;
  return { title:route.ride.name, status:!live ? 'paused' : state === 'manual' ? 'paused' : state, note:!live ? 'Saving…' : real && !devices.trainer.connected ? 'Trainer lost, reconnecting' : '', w, zone:w > 0 && ftp ? zoneColour(w / ftp * 100) : '', kg:weight, cad:c === '–' ? null : +c, hr:bpm, v:Math.round(ride.v * 36) / 10, grade:Math.round(ride.grade * 1000) / 10 || 0, t:elapsed, dist:Math.round(ride.dist), up:Math.round(ride.climbed),
    road:{ name:$('hRn').textContent, left:$('hRi').textContent }, climb:k ? { name:k.name, left:$('hCi').textContent } : null, sound:!!ride.snd, turning:!!ride.back, can:{ turn:!route.circuit && !ride.tt, camera:true, save:real && log.length >= 20 },
    turn:J ? { key:turnKey(J), away:Math.max(10, Math.round(J.away / 10) * 10), ways:fork.ways.map(w => ({ name:w.name, note:[w.far && (w.far < 950 ? Math.round(w.far / 50) * 50+' m' : km(w.far)+' km'), w.via && 'by '+w.via, w.stay && !w.icon && 'your ride'].filter(Boolean).join(' · '), icon:w.icon ? R.ride.loop ? 'lap' : 'back' : '', angle:Math.round((w.angle || 0) * 180 / Math.PI), on:w === fork.chosen, failed:!!w.failed })) } : null,
    step:s ? { name:wk.state === 'ready' ? wk.name : wk.waiting ? 'Workout paused' : stepName(s, wk.ftp), of:Math.max(0, wk.i) + 1+' of '+wk.steps.length, target:wk.target != null ? wk.target+' W' : /^hr/.test(s.targetType) ? s.low+'–'+s.high : '–', how:wk.target != null ? 'target' : s.targetType === 'hr_pct' ? '% of max heart rate' : s.targetType === 'hr_bpm' ? 'bpm' : 'by feel', left:wk.left, long:s.duration, colour:tint(s), next:n ? { name:stepName(n, wk.ftp), ask:stepLine(wk, n), colour:tint(n) } : null, total:total(wk.steps) - wk.gone, pct:wk.pct, skip:true } : null,
    race:race ? Object.fromEntries(['pos', 'of', 'left', 'more'].map(k => [k, race.last[k] || ''])) : ttp ? { pos:ttp.last.time || '', of:ttp.last.gap || '', left:ttp.last.left || '', more:'miles to go' } : null };
}
const turnKey = J => Math.round(J.s)+'/'+J.ways.length, going = f => a => { if (ride && state !== 'saved') f(a); };
const ACTS = {
  turn:going(turnRound), pause:going(() => { if (state !== 'manual') pause('manual'); }), resume:going(() => { if (state === 'manual') resume(); }), camera:going(() => $('bCam').click()), sound:going(() => { ride.setSound(!ride.snd); pref.set('sound', ride.snd ? '1' : '0'); if (!$('menu').hidden) menuText(); }),
  way:going(a => { const w = fork.at && a && a.key === turnKey(fork.at) && fork.ways[a.i]; if (w) fork.pick(w, ride); }), // the junction may have gone by, or be the next one
  less:going(() => doWorkout('less')), more:going(() => doWorkout('more')), reset:going(() => doWorkout('reset')), skip:going(() => doWorkout('skip')),
  end:going(() => { document.querySelector('.tc-sheet-back')?.remove(); saving ? null : end(true); }), // a question still open on this screen has been answered on the phone
};
async function wake(on){ try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (!on){ lock?.release(); lock = null; } } catch(_){} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && ride) wake(true); else autosave(); });

// ---- the buttons over the ride ----
$('go').addEventListener('click', () => { if (preview || devices.trainer.connected) start(!preview); else devices.trainer.connect(false); }); $('look').addEventListener('click', () => start(false));
$('w').addEventListener('input', () => { $('wv').textContent = $('w').value; });
$('bPause').addEventListener('click', () => { if (state === 'riding' || auto() || state === 'ready') pause('manual'); else if (state === 'manual') resume(); });
// turning round wins over a way picked at the next junction. The button stays lit until you are on your way back
function turnRound(){ if (!ride || ride.back || route.circuit || ride.tt || changing || state === 'saved') return; if (ride.cross && !ride.cross.gone) ride.cross.pick = null; ride.turnBack(); showTurn(); hud.toast('Turning round'); }
function showTurn(){ const b = $('bTurn'), on = !!ride.back; if (b.classList.contains('on') !== on){ b.classList.toggle('on', on); b.setAttribute('aria-disabled', String(on)); } }
$('bTurn').addEventListener('click', () => { turnRound(); $('bTurn').blur(); });
$('bCam').addEventListener('click', () => { const i = cameras.findIndex(c => c[0] === ride.view), n = cameras[(i + 1) % cameras.length]; ride.setView(n[0]); pref.set('camera', n[0]); hud.toast(n[1]); });
const VIEWS = ['', 'simple', 'none'], VNAME = { '':'Numbers: all', simple:'Numbers: just the basics', none:'Numbers: hidden' }, HNAME = { 1:'as steep as the road', .75:'three quarters', .5:'half as steep' };
function menuText(){ const m = $('menu'), q = d => m.querySelector('[data-do='+d+']'); q('tt').hidden = !ttDone; q('workout').hidden = !!ride.race || (ride.tt ? !wk?.active : !choices?.library.length || !!wk && !wk.active); q('workout').textContent = ride.tt ? 'Skip to the start line' : wk ? 'End workout' : 'Start a workout'; q('race').hidden = !raced; q('erg').hidden = !real || !wk?.active; q('erg').textContent = wk?.erg ? 'Trainer: holds the target' : 'Trainer: follows the road'; q('view').textContent = VNAME[pref.get('hud', '')] || VNAME['']; q('size').textContent = 'Size: '+($('oSize').value ? 'large, for a TV' : 'normal'); q('map').textContent = 'Map: '+MAPNAME[mapNow()]; q('hills').textContent = 'Hills: '+HNAME[+$('oHill').value]; q('hills').hidden = !real || !!wk?.active && wk.erg; q('pic').textContent = 'Picture: '+PICS[ride.quality]; q('sound').textContent = 'Sound: '+(ride.snd ? 'on' : 'off'); q('full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; q('full').hidden = !document.documentElement.requestFullscreen; $('gfx').textContent = 'Ground '+(ride.w.ground ?? '-')+', '+(ride.w.terrain.chip || '').replace(/^ANGLE \(|\)$/g, '').slice(0, 60); q('end').textContent = real ? 'End ride' : 'Leave'; }
function openMenu(on){ $('menu').hidden = !on; $('bMore').setAttribute('aria-expanded', String(on)); if (on) menuText(); }
$('bMore').addEventListener('click', e => { e.stopPropagation(); openMenu($('menu').hidden); });
document.addEventListener('click', e => { if (!$('menu').hidden && !$('menu').contains(e.target)) openMenu(false); });
document.addEventListener('keydown', e => { if (!ride || /INPUT|SELECT/.test(e.target.tagName)) return; if (e.key === 'Escape') openMenu(false); else if (e.key === ' ' && e.target.tagName !== 'BUTTON'){ e.preventDefault(); $('bPause').click(); } else if (e.key === 'c') $('bCam').click(); else if (e.key === 't' && !e.repeat) turnRound(); else if (e.key === 'm') setMap(mapNow() === 'near' ? 'all' : 'near'); else if ($('menu').hidden && fork?.key(e.key, ride)) e.preventDefault(); else if (wk?.active && (e.key === '+' || e.key === '=' || e.key === '-')) doWorkout(e.key === '-' ? 'less' : 'more'); });
$('menu').addEventListener('click', async e => {
  const d = e.target.dataset.do; if (!d) return;
  if (d === 'view'){ const v = VIEWS[(VIEWS.indexOf(pref.get('hud', '')) + 1) % 3]; pref.set('hud', v); $('hud').className = 'hud on '+v; menuText(); }
  else if (d === 'size'){ $('oSize').value = $('oSize').value ? '' : 'far'; pref.set('size', $('oSize').value); showSize(); menuText(); }
  else if (d === 'map'){ setMap(MAPS[(MAPS.indexOf(mapNow()) + 1) % 3]); menuText(); }
  else if (d === 'workout'){ openMenu(false); toggleWorkout(); }
  else if (d === 'tt'){ openMenu(false); showTT(); }
  else if (d === 'race'){ openMenu(false); showResults(); }
  else if (d === 'erg'){ wk.erg = !wk.erg; menuText(); }
  else if (d === 'hills'){ const o = [1, .75, .5], v = o[(o.indexOf(+$('oHill').value) + 1) % 3]; $('oHill').value = String(v).replace(/^0/, ''); pref.set('hill', $('oHill').value); devices.setStrength(v); menuText(); }
  else if (d === 'pic'){ openMenu(false); if (!changing) pickPicture(); }
  else if (d === 'sound'){ ride.setSound(!ride.snd); pref.set('sound', ride.snd ? '1' : '0'); menuText(); }
  else if (d === 'full'){ openMenu(false); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
  else if (d === 'end'){ openMenu(false); end(); }
});
async function toggleWorkout(){
  if (!wk){ const w = await picker.pickWorkout(choices, ftp, null); if (w && !wk && ride && state !== 'saved') beginWorkout(w); return; }
  if (ride.tt){ if (await ask('You go straight to the start line, with 30 seconds before the clock starts.', { title:'Skip the rest of the warm-up?', ok:'To the start line', cancel:'Keep warming up' }) && wk.active){ wk.end(); closeWorkout(); } return; }
  if (await ask('You carry on riding'+(real ? ', and your trainer follows the road again.' : '.'), { title:'End the workout here?', ok:'End workout', cancel:'Keep going' }) && wk.active){ wk.end(); closeWorkout(); }
}
async function end(now){
  if (saving) return; if (now === true && real && log.length >= 20) return save(); if (!real || log.length < 20){ leave(); return; }
  const was = state; pause('manual'); banner('');
  const c = await showSheet({ title:ride.tt && !ride.tt.done ? 'Leave the time trial?' : ride.race && !raced ? 'Leave the race?' : 'End your ride?', text:km(ride.dist)+' km and '+Math.round(ride.climbed)+' m climbed.'+(wk?.state === 'on' ? ' Your workout has '+clock(total(wk.steps) - wk.gone)+' to go.' : ''), buttons:[{ label:'Save ride', value:'save', kind:'primary' }, { label:'Keep riding', value:'back' }, { label:'Discard', value:'drop', kind:'danger' }], dismissValue:'back' });
  if (c === 'save') return save(); if (c === 'drop' && await ask('This can\'t be undone.', { title:'Discard this ride?', ok:'Discard', danger:true })){ clearAuto(); dropPhotos(photoKey(user.id, began)); return leave(); }
  if (was === 'riding') resume(); else pause(was === 'ready' ? 'auto' : was);
}
async function leave(){ state = 'saved'; shared?.end(); clearInterval(timer); if (real) await Promise.race([devices.flat(), new Promise(r => setTimeout(r, 800))]); if (preview) location.reload(); else location.href = 'world.html'+location.search; }

// ---- saving ----
const autoKey = () => 'tc_unsaved_world_'+user.id;
const clearAuto = () => { try { localStorage.removeItem(autoKey()); } catch(_){} };
function autosave(){ if (!real || !began || !log.length || state === 'saved') return; try { localStorage.setItem(autoKey(), JSON.stringify({ began, climbed:ride.climbed, rows:log.map(r => [r.elapsed, r.stepIdx, r.power, r.cadence, r.hr, r.dist, r.lat, r.lng, r.ele, r.lap || '', r.target]), workout:workoutDone(), race:raceDone() })); } catch(_){} }
setInterval(autosave, 15000); addEventListener('pagehide', () => { autosave(); devices.close(); });
addEventListener('beforeunload', e => { if (real && log.length > 60 && state !== 'saved') e.preventDefault(); });
// the workout as it goes into the saved ride. Given up within the first minute, it is just a ride
// title: the name of the saved ride. The rest goes into its first sample, where Progress reads it (races.js)
const raceDone = () => ride?.tt ? { title:ttTitle(ride.tt), tt:ttFacts(ride.tt) } : ride?.race ? { title:raced?.title || 'Crit race, not finished', level:race?.level || null, minutes:ride.race.minutes, lap:ride.times.length ? Math.round(Math.min(...ride.times) * 10) / 10 : null, laps:ride.times.length } : null;
const workoutDone = () => wk && !ride?.tt && (wk.ridden >= 60 || wk.state === 'done') ? { id:wk.id, name:wk.name, category:wk.category, link:wk.link, done:wk.state === 'done' } : null;
const near = s => { const p = { lat:s.lat, lng:s.lng }; let best = null, d = 1e9; for (const r of routes) for (const q of r.places){ const a = r.at(q.s, {}), [la, lo] = r.lonlat(a.x, a.z), x = Math.hypot((la - p.lat) * 111000, (lo - p.lng) * 85300); if (x < d){ d = x; best = { name:q.name, place:r.place.name }; } } return best; };
// Google's encoded polyline, for the map in history: only the points needed to stay within 4 m of the line
export function polyline(pts){
  const xy = pts.map(p => [p[1] * 85300, p[0] * 111000]), keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const todo = [[0, pts.length - 1]];
  while (todo.length){ const [a, b] = todo.pop(), dx = xy[b][0] - xy[a][0], dy = xy[b][1] - xy[a][1], l = Math.hypot(dx, dy); let far = 4, at = 0; for (let i = a + 1; i < b; i++){ const ux = xy[i][0] - xy[a][0], uy = xy[i][1] - xy[a][1], t = l ? Math.max(0, Math.min(1, (ux * dx + uy * dy) / (l * l))) : 0, d = Math.hypot(ux - t * dx, uy - t * dy); if (d > far){ far = d; at = i; } } if (at){ keep[at] = 1; todo.push([a, at], [at, b]); } }
  let out = '', la = 0, lo = 0; const put = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32){ out += String.fromCharCode((32 | v & 31) + 63); v >>= 5; } out += String.fromCharCode(v + 63); };
  pts.forEach((p, i) => { if (!keep[i]) return; const a = Math.round(p[0] * 1e5), b = Math.round(p[1] * 1e5); put(a - la); put(b - lo); la = a; lo = b; }); return out;
}
function record(rows, start, up, workout, race){
  const { title, ...facts } = typeof race === 'string' ? { title:race } : race || {}; // a string: kept by an earlier version
  const nums = k => rows.map(r => r[k]).filter(v => v !== '' && v != null).map(Number), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, watts = nums('power'), hrs = nums('hr'), cad = nums('cadence').filter(x => x > 0), n = rows.length;
  const np = watts.length ? Math.round((watts.reduce((a, p) => a + p ** 4, 0) / watts.length) ** .25) : null, a = near(rows[0]), b = near(rows[n - 1]), round = v => v == null ? null : Math.round(v);
  return { id:'ride_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2, 8), workout_name:a.place+': '+(title || (workout ? workout.name : route.circuit || route.ride.loop && !turned && a.name === b.name ? route.ride.name : a.name === b.name ? a.name : a.name+' to '+b.name)), category:workout?.category || null, workout_id:workout?.id || null, plan_id:workout?.link?.planId || null, plan_day_index:workout?.link?.dayIndex ?? null, started_at:new Date(start).toISOString(), duration_sec:n,
    avg_power:round(avg(watts)), np, intensity_factor:np && ftp ? Math.round(np / ftp * 100) / 100 : null, tss:np && ftp ? Math.round(n * (np / ftp) ** 2 / 36) : null, avg_hr:round(avg(hrs)), max_hr:hrs.length ? Math.max(...hrs) : null, avg_cadence:round(avg(cad)),
    distance_m:Math.round(rows[n - 1].dist) || null, elevation_m:up || null, completed:!workout || workout.done, samples:facts.tt ? [{ ...rows[0], tt:facts.tt }, ...rows.slice(1)] : facts.laps === undefined ? rows : [{ ...rows[0], race:facts }, ...rows.slice(1)], power_bests:app.powerBests(rows), route_polyline:polyline(rows.map(r => [r.lat, r.lng])), user_id:user.id };
}
async function store(rec){
  const how = await app.save(rec); if (how === 'failed'){ await notify('Check your connection. The ride is kept on this device, and next time you open TrainerCycle World you can save it again.', 'Your ride couldn\'t be saved yet'); return false; }
  clearAuto(); if (how === 'kept'){ await notify('There\'s no connection right now. The ride is safe on this device and goes into your history by itself when you\'re back online.', 'Saved on this device'); return false; } return true;
}
async function save(){
  saving = true; ride.closeReplay?.(); autosave(); state = 'saved'; clearInterval(timer); ride.set({ watts:0, cadence:0, moving:false }); devices.flat(); banner('Saving your ride…'); const up = Math.round(ride.climbed), rec = record(log, began, up, workoutDone(), raceDone()), ok = await store(rec); shared?.end(ok ? { saved:true, ride:rec.id } : { kept:true }); banner(''); wake(false);
  if (!ok){ location.href = 'index.html'; return; }
  await app.finish(rec, up); location.href = 'rides.html?summary='+encodeURIComponent(rec.id);
}
async function recover(){
  let s = null; try { s = JSON.parse(localStorage.getItem(autoKey()) || 'null'); } catch(_){} if (!s || !s.rows || s.rows.length < 20){ clearAuto(); return; }
  const rows = s.rows.map(r => ({ elapsed:r[0], stepIdx:r[1], stepElapsed:0, power:r[2], cadence:r[3], hr:r[4], target:r[10] ?? '', dist:r[5], lat:r[6], lng:r[7], ele:r[8], ...(r[9] ? { lap:r[9] } : {}) }));
  const c = await showSheet({ title:'Save your last ride?', text:'We found an unsaved ride in '+near(rows[0]).place+': '+km(rows[rows.length - 1].dist)+' km, '+Math.round(rows.length / 60)+' minutes. It looks like the app closed during the ride.', buttons:[{ label:'Save it', value:'save', kind:'primary' }, { label:'Discard', value:'drop', kind:'danger' }, { label:'Not now', value:'later' }], dismissValue:'later' });
  if (c === 'save'){ const rec = record(rows, s.began, Math.round(s.climbed || 0), s.workout, s.race); if (await store(rec)) location.href = 'rides.html?summary='+encodeURIComponent(rec.id); } else if (c === 'drop'){ clearAuto(); dropPhotos(photoKey(user.id, s.began)); }
}

// ---- opened from a card or the Start menu ----
// ?ride=<id> picks the ride, &race=1 or 0 a race or laps on the circuit, &now=1 the hour and weather as they are there,
// &climb=<id> starts just below the foot of a climb on that ride.
// The link is used once and then taken out of the address, so what you pick yourself afterwards stays picked
function fromLink(){
  const id = query.get('ride'), r = query.get('race'), url = new URL(location.href); if (routes.some(x => x.id === id)) pref.set('ride', id); if (r !== null && !asked) pref.set('race', r === '1' ? '1' : '');
  for (const k of ['ride', 'race', 'now', 'climb']) url.searchParams.delete(k); if (url.href !== location.href) history.replaceState(history.state, '', url); return query.get('now') === '1';
}
function toClimb(id){ const c = id && route.climbs.find(c => c.id === id); if (c){ setDir(Math.sign(c.b - c.a)); setFrom(Math.floor((along(c.a) - 100) / 50) * 50); } }
function asItIs(){ for (const id of ['oTime', 'oSky', 'oSeason', 'oFest', 'oYear']) $(id).value = 'now'; $('oSun').value = 'midday'; } // for this visit only: your own settings are kept

// ---- account ----
async function signIn(){
  const [auth, pending, fin, est, lv] = await Promise.all([import('./auth.js?v=27'), import('./pending-saves.js?v=1'), import('./finish.js?v=5'), import('./ftp-estimate.js?v=1'), import('./levels.js?v=2')]);
  supabase = auth.createSupabaseClient(); user = await auth.requireAuth(supabase); await auth.requireSubscription(supabase, user, { free:true });
  const setting = async (key, cache) => { try { const { data } = await supabase.from('settings').select('value').eq('key', key).eq('user_id', user.id).maybeSingle(); if (data && data.value && typeof data.value.v === 'number') return data.value.v; } catch(_){} try { return cache ? parseFloat(localStorage.getItem(cache+user.id)) || null : null; } catch(_){ return null; } };
  const [f, w, s] = await Promise.all([setting('ftp', 'tc_ftp_'), setting('weight_kg', 'tc_weight_'), setting('power_smoothing_sec')]); ftp = f || 100; weight = w; if (s != null) smoothing = s;
  app = { powerBests:est.powerBests, canStart:() => auth.canStartSession(supabase, user), save:rec => pending.saveSessionSafely(supabase, user.id, rec, []),
    async finish(rec, up){ try { const { data } = await supabase.from('completed_rides').select('id,started_at,duration_sec,completed,workout_name,np,intensity_factor,sport,source,tss,distance_m,power_bests,plan_id').eq('user_id', user.id); rides = data || []; } catch(_){}
      const scene = RideFilm.make({ base:BASE, route, rows:rec.samples }).then(s => { ride?.halt(); return s; }); await fin.showFinish(rec, rides, { ftp, scene, clock:rec.distance_m ? [rec.distance_m / 1000, 'km', up ? up+' m climbed' : ''] : null, kicker:!rec.workout_id ? 'Ride complete' : rec.completed ? 'Workout complete' : 'Ride saved', title:rec.workout_name.replace(/^[^:]*: /, ''), line:km(rec.distance_m)+' km ridden and '+up+' m climbed in '+rec.workout_name.split(':')[0]+'.', button:'See your summary', confetti:rec.completed, feel:lv.FEEL_OPTIONS, onFeel:v => supabase.from('completed_rides').update({ feel:v }).eq('id', rec.id).then(({ error }) => { if (error) throw error; }), keep:true, extra:photoRow((await photos?.done(), photos) ? await photosOf(photoKey(user.id, began)) : []) }); } };
  // how much you have above threshold, from your own best efforts where they say so
  Promise.all([import('./power-profile.js?v=1'), supabase.from('completed_rides').select('started_at,power_bests').eq('user_id', user.id).gte('started_at', new Date(Date.now() - 90 * 864e5).toISOString())]).then(([m, { data }]) => { const p = m.powerProfile(data || [], { ftp }); if (p?.fitted) fullTank = Math.max(8000, Math.min(30000, p.wPrime)); }).catch(() => {});
  bests = new Bests('tc_tts_'+user.id); bests.read(supabase, user.id).then(() => { if (timed() && !ride) aboutTT(); }).catch(() => {});
  pending.sendWhenOnline(supabase, user.id, saved => { if (!ride) notify(pending.savedText(saved), 'Back online'); });
}
(async () => {
  try {
    const loading = Promise.all(RIDES.map(r => Route.load(BASE, r.id))); if (document.documentElement.classList.contains('opening')){ const last = RIDES.find(r => r.id === (query.get('ride') || pref.get('ride', ''))) || RIDES[0]; opening($('opening'), { base:BASE, place:placeOf(last), ride:last.id, roads:loading }); } else $('opening').remove(); if (!preview) await signIn(); bests ||= new Bests('tc_tts_preview'); climbs = new Climbs(preview ? 'tc_world_tries' : 'tc_climbs_'+user.id); routes = await loading; listPlaces(); const now = fromLink(); setRide(pref.get('ride', '')); toClimb(query.get('climb')); if (now) asItIs(); ready(); if (preview){ document.querySelectorAll('.dev').forEach(e => e.closest('section').hidden = true); $('back').hidden = true; return; }
    devices.auto(); recover(); import('./world-picker.js?v=4').then(async m => { picker = m; choices = await m.loadChoices(supabase, user, ftp); if (asked) chooseAsked(); else showWorkout(); }).catch(e => { console.warn('workouts', e); if (asked) chooseAsked(); }); climbs.read(supabase, user.id, everyClimb(), Object.values(PLACES).map(p => p.name), showTimes).catch(() => {});
  } catch(e){ console.error(e); $('msg').textContent = 'The route couldn\'t load. Check your connection and reload the page.'; $('go').textContent = 'Not ready'; }
})();
