// Ride photos in TrainerCycle World: when to take one (the top of a climb, a landmark, the finish) and what is written on it.
// The picture itself is world3d/photo.js; keeping, showing and sharing them is ride-photos.js.
import { takePhoto } from './world3d/photo.js';
import { dial, fitText } from './ride-image.js?v=3';
import { keepPhoto, dropPhoto } from './ride-photos.js?v=1';
import { km, clock } from './world-hud.js?v=7';

const W = 1080, H = 1350, SANS = "Inter, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif", MOST = 12; // 4:5, the shape Strava shows whole
const thousands = n => Math.round(n).toLocaleString('en-GB');

// about: { name, line, kicker, stats: [[value, label]], badge }
export function drawCard(photo, { name, line, kicker, stats = [], badge }) {
  const x = photo.getContext('2d'), shade = (y0, y1, a0, a1) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(10,14,20,'+a0+')'); g.addColorStop(1, 'rgba(10,14,20,'+a1+')'); x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
  shade(0, 260, .8, 0); shade(780, 1080, 0, .74); x.fillStyle = 'rgba(10,14,20,.74)'; x.fillRect(0, 1080, W, H - 1080);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; dial(x, 104, 98, 40); x.font = '800 46px '+SANS; x.fillStyle = '#F1F4F8'; x.fillText('Trainer', 162, 114); const tw = x.measureText('Trainer').width; x.fillStyle = '#45D6C4'; x.fillText('Cycle', 162 + tw, 114);
  if (badge) { x.font = '700 28px '+SANS; const w = x.measureText(badge).width + 44; x.fillStyle = '#F2CD6B'; x.beginPath(); x.roundRect(W - 64 - w, 72, w, 54, 27); x.fill(); x.fillStyle = '#10141A'; x.fillText(badge, W - 64 - w + 22, 109); }
  const low = stats.length ? 0 : 118; x.fillStyle = '#45D6C4'; x.font = '700 26px '+SANS; x.fillText(kicker, 64, 1010 + low); x.fillStyle = '#fff'; fitText(x, name, W - 128, 88, '800', SANS); x.fillText(name, 64, 1096 + low); if (line) { x.fillStyle = '#D5DCE5'; fitText(x, line, W - 128, 32, '500', SANS); x.fillText(line, 64, 1146 + low); }
  const cw = (W - 128) / Math.max(3, stats.length); stats.forEach(([v, l], i) => { x.fillStyle = '#fff'; fitText(x, v, cw - 20, 54, '700', SANS); x.fillText(v, 64 + i * cw, 1238); x.fillStyle = '#B4BFCC'; x.font = '600 24px '+SANS; x.fillText(l, 64 + i * cw, 1274); });
  x.fillStyle = 'rgba(231,236,242,.62)'; x.font = '500 17px '+SANS; x.fillText('trainercycle.com', 64, 1324); x.textAlign = 'right'; x.fillText('Map © OpenStreetMap contributors. Land: '+(photo.land || 'Copernicus'), W - 64, 1324); x.textAlign = 'left';
  return photo;
}

export class Photos {
  // key: whose ride it is and when it began, filled in by the page once it has begun
  constructor(key) { this.key = key; this.n = 0; this.was = null; this.busy = []; this.wait = null; this.lap = null; this.laps = []; try { for (const f of ['800 46px Inter', '700 28px Inter', '600 24px Inter', '500 32px Inter']) document.fonts.load(f); } catch (_) {} }
  take(ride, about, from, spot) {
    if (this.n >= MOST && !spot) return; let c = null; try { c = takePhoto(ride, { from }); } catch (e) { console.warn('photo', e); } if (!c) return; const place = ride.w.route.place, now = Date.now(), n = this.n + 1;
    c.land = place.left ? 'Environment Agency, Copernicus' : 'IGN (scne.es), Copernicus'; drawCard(c, { kicker: (place.name+' · '+new Date(now).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })).toUpperCase(), ...about }); this.n = n; this.at = ride.dist; const id = this.key()+'|'+n, old = spot && this[spot]; if (spot) this[spot] = id;
    this.busy.push(new Promise(r => c.toBlob(r, 'image/jpeg', .92)).then(async blob => { if (blob) await keepPhoto({ id, ride: this.key(), at: now, name: about.name, blob }); if (old) await dropPhoto(old); }).catch(e => console.warn('photo', e)));
  }
  // places say how many metres before them the picture is best (photo), and photo.js what has to be in it
  // called five times a second. done: a climb just ridden from foot to top, as Attempt gives it
  update(ride, elapsed, done) {
    const R = ride.w.route, s = ride.s, was = this.was, d = ride.dir, road = R !== this.road; this.was = s; this.road = R; if (this.wait) { const f = this.wait; this.wait = null; return f(); }
    if (was == null || road || d !== this.dir) { this.dir = d; this.ended = false; return; } if (s === was || Math.abs(s - was) > 400 || R.circuit) return;
    const past = x => (x - was) * d > 0 && (s - x) * d >= 0, soFar = [[km(ride.dist)+' km', 'Ridden'], [thousands(ride.climbed)+' m', 'Climbed'], [clock(elapsed), 'Time']];
    for (const c of R.climbsFor(d)) if (past(c.b)) { const top = R.at(c.b, {}).y, up = top - R.at(c.a, {}).y, long = Math.abs(c.b - c.a), a = done && done.climb.id === c.id && done.attempt, pb = a && done.before.length && a.t < Math.min(...done.before.map(b => b.t));
      return this.take(ride, { name: c.name, line: a ? thousands(up)+' m of climbing' : 'The top of the climb', stats: a ? [[clock(a.t), 'Time'], ...(a.w ? [[a.w+' W', 'Average power']] : []), [km(long)+' km', 'Length'], [(up / long * 100).toFixed(1)+'%', 'Average slope']] : soFar, badge: pb ? 'New PB' : '' }, 'front'); }
    const left = ride.toGo; if (left < 70 && !this.ended && ride.dist > 1000 && !(this.at != null && ride.dist - this.at < 400)) { this.ended = true; const end = R.ends[d > 0 ? 1 : 0]; return this.take(ride, { name: R.ride.loop ? R.ride.name : end, line: R.ride.loop ? 'All the way round, back in '+end : 'The end of the road', stats: soFar }, 'front'); }
    if (ride.dist < 200 || this.at != null && ride.dist - this.at < 400) return; // landmarks: those with something to say, not on top of another picture. What they say is not on it, as much of it is off the road
    for (const p of R.places) if (p.note && (p.photo || left > 400) && past(p.s - (p.photo || 25) * d) && !R.climbsFor(d).some(c => Math.abs(c.b - p.s) < 400)) return this.take(ride, { name: p.name, line: 'Ride: '+R.ride.name, stats: soFar }, 'back');
  }
  // over the line on a circuit: the best lap of this ride, one picture of it. It is taken at the next update, outside the ride's own step
  lapped(ride, l, now) { const first = !this.laps.length, best = first || l.t < Math.min(...this.laps); this.laps.push(l.t); if (best) this.wait = () => this.take(now(), { name: ride.w.route.ride.name, line: first && l.n === 1 ? 'Over the finish line' : 'Best lap of the ride, lap '+l.n, stats: [[clock(Math.floor(l.t))+(l.t % 1).toFixed(1).slice(1), 'Lap time'], [km(ride.L)+' km', 'A lap'], [(ride.L / l.t * 3.6).toFixed(1)+' km/h', 'Average speed']] }, 'front', 'lap'); }
  // the race is over for you
  timed(ride, { miles, t, w, v, pb }) { this.wait = () => this.take(ride, { name: ride.w.route.ride.name, line: miles+' mile time trial', stats: [[clock(Math.floor(t))+'.'+Math.floor(t * 10) % 10, 'Time'], [w+' W', 'Average power'], [(v * 3.6).toFixed(1)+' km/h', 'Average speed']], badge: pb ? 'Personal best' : '' }, 'front'); }
  finish(ride, place, of, time, laps) { this.wait = () => this.take(ride, { name: ride.w.route.ride.name, line: place === 1 ? 'Won the race, against '+(of - 1)+' others' : 'Over the line in the crit race', stats: [[place+(['th', 'st', 'nd', 'rd'][place % 100 > 10 && place % 100 < 14 ? 0 : place % 10] || 'th')+' of '+of, 'Place'], [clock(time), 'Time'], [String(laps), 'Laps']], badge: place === 1 ? 'Winner' : '' }, 'front'); }
  done() { return Promise.race([Promise.all(this.busy), new Promise(r => setTimeout(r, 3000))]); }
}
