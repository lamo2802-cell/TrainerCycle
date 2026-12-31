// The small map over the ride. Two views: "near" turns with the rider and shows the roads round them, "all" shows the whole
// ride with north at the top. Tap it to change over. Drawn a few times a second on a small canvas of its own, and only what
// is in view, so it costs the 3D picture next to nothing.
export const MAPS = ['near', 'all', 'off'], MAPNAME = { near:'follows you', all:'whole ride', off:'hidden' };
const ROAD = '#45D6C4', DONE = 'rgba(241,244,248,.8)', EDGE = 'rgba(8,14,19,.85)', PLAIN = 'rgba(214,224,234,.42)', LANE = 'rgba(214,224,234,.24)';
const css = c => 'rgb('+c.map(v => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2) * .96)).join(' ')+')'; // jersey colours are linear light
const box = pts => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < pts.length; i += 2){ const x = pts[i], z = pts[i + 1]; if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } return { pts, a, b, c, d }; };

// everybody else on the road now: { x, z, c: colour, r: size }
export function riders(ride){
  const R = ride.w.route, out = [], put = (way, s, c, r) => { const p = way.at(s, {}); out.push({ x:p.x, z:p.z, c, r }); };
  if (ride.race) for (const o of ride.race.sorted || ride.race.riders){ if (!o.me) put(R, o.s, css(o.jersey), 1); }
  else for (const m of ride.crit?.field || []) if (m.on) put(R, m.s, '#F1F4F8', .8);
  for (const m of ride.solo?.field || []) if (m.on) put(R, m.s, css(m.o.jersey), 1);
  for (const m of ride.others?.all || []) if (m.on) put(m.way || R, m.s, '#F1F4F8', .8);
  if (ride.tandem?.on) put(ride.tandem.way || R, ride.tandem.s, '#F1F4F8', .8);
  for (const m of ride.group?.all || []) if (m.root.visible && m.s !== undefined) put(R, m.s, '#F4C95D', .8);
  return out;
}

export class RideMap {
  // base: the address of the world3d folder; onTap: the rider wants the other view
  constructor(parent, base, onTap){
    const b = this.el = document.createElement('button'); b.type = 'button'; b.className = 'hd-map'; b.innerHTML = '<canvas></canvas>'; b.addEventListener('click', () => { onTap(); b.blur(); }); parent.append(b);
    this.c = b.firstChild; this.x = this.c.getContext('2d'); this.base = base; this.W = this.H = 0; this.view = 'near';
    this.seen = new ResizeObserver(() => { const d = this.dpr = Math.min(2, window.devicePixelRatio || 1); this.W = Math.round(b.clientWidth * d); this.H = Math.round(b.clientHeight * d); if (!this.W || !this.H) return; this.c.width = this.W; this.c.height = this.H; this.back = null; this.draw(); }); this.seen.observe(b);
  }
  show(view){ this.view = view; this.el.hidden = view === 'off'; this.el.setAttribute('aria-label', view === 'all' ? 'Map of the whole ride. Show the roads around you' : 'Map of the roads around you. Show the whole ride'); this.draw(); }
  update(ride){
    this.ride = ride; const w = ride.w, R = w.route;
    if (this.route !== R){ this.route = R; this.back = null; }
    if (this.place !== R.place){ this.place = R.place; const i = this.img = new Image(); i.onload = () => { this.back = null; this.draw(); }; i.src = this.base+R.place.map.file; }
    // the side streets come with the 3D world, and more of them when the rider turns onto another road
    const n = w.streets?.length || 0; if (this.world !== w || this.had !== n){ if (this.world !== w){ this.streets = []; this.had = 0; } for (let i = this.had; i < n; i++){ const s = w.streets[i]; this.streets.push({ ...box(s[1]), main:s[0] < 6 }); } this.world = w; this.had = n; if (R.circuit) this.back = null; }
    if (ride.turns && this.net !== ride.turns){ this.net = ride.turns; this.roads = []; for (const P of ride.turns.lines.values()) for (let i = 0; i < P.length - 1; i += 256){ const q = []; for (let k = i; k <= Math.min(P.length - 1, i + 256); k += 4) q.push(P[k][0], P[k][2]); if (i + 256 >= P.length - 1) q.push(P[P.length - 1][0], P[P.length - 1][2]); this.roads.push(box(q)); } this.back = null; }
    this.draw();
  }
  draw(){
    const ride = this.ride; if (!ride || !this.W || this.view === 'off') return; const x = this.x, me = ride.w.route.lane(ride.s, ride.dir, this.me ||= {}); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.W, this.H); x.lineJoin = x.lineCap = 'round';
    const now = performance.now(), want = Math.atan2(me.fx * ride.dir, -me.fz * ride.dir), off = this.head == null ? 0 : Math.atan2(Math.sin(want - this.head), Math.cos(want - this.head)); this.head = this.head == null ? want : this.head + off * (1 - Math.exp(-Math.min(1000, now - (this.at || now)) / 350)); this.at = now;
    if (this.view === 'all') this.whole(me, want); else { this.near(me); if (Math.abs(off) > .04){ clearTimeout(this.soon); this.soon = setTimeout(() => this.draw(), 100); } } // a second picture between two ticks, so that it turns smoothly
  }
  // a stretch of the ride, from one distance to another in the direction of travel. On a circuit the numbers may run past the line
  stretch(R, from, to, every){
    const x = this.x, n = R.n - 1, a = from / R.step, b = to / R.step, d = Math.sign(b - a) || 1, put = (s, f) => { const p = R.at(s, this.q ||= {}); x[f](p.x, p.z); }; x.beginPath(); put(from, 'moveTo');
    for (let i = (Math.floor(a / every) + (d > 0 ? 1 : 0)) * every; (b - i) * d > 0; i += every * d){ const p = R.p[R.circuit ? (i % n + n) % n : Math.max(0, Math.min(n, i))]; if ((i - a) * d > 0) x.lineTo(p[0], p[2]); } put(to, 'lineTo');
  }
  // the way behind and the way ahead; at a junction the way ahead is the one that was picked. px: metres to one pixel
  way(ride, R, back, front, every, px, wide){
    const x = this.x, d = ride.dir, s = ride.s, ring = R.circuit, lim = v => ring ? v : Math.max(0, Math.min(R.length, v)), c = ride.cross, next = c && !c.gone && c.dir === d && c.pick?.plan?.route, to = next ? c.s : lim(s + front * d), lines = [[R, lim(s - back * d), s, DONE], [R, s, to, ROAD]]; if (next) lines.push([next, c.pick.plan.lead * next.step, Math.min(next.length, c.pick.plan.lead * next.step + front), ROAD]);
    for (const [W, a, b, col] of lines){ if (Math.abs(b - a) < .5) continue; this.stretch(W, a, b, every); x.strokeStyle = EDGE; x.lineWidth = (wide + 2.6) * px; x.stroke(); }
    for (const [W, a, b, col] of lines){ if (Math.abs(b - a) < .5) continue; this.stretch(W, a, b, every); x.strokeStyle = col; x.lineWidth = wide * px; x.stroke(); }
  }
  lines(list, view, px){ // those in view, in one go for each kind
    const x = this.x, kinds = [[l => !l.main, LANE, 1.2], [l => l.main, PLAIN, 1.7]]; for (const [is, col, w] of kinds){ x.beginPath(); for (const l of list){ if (!is(l) || l.c < view.a || l.a > view.c || l.d < view.b || l.b > view.d) continue; const p = l.pts; x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); } x.strokeStyle = col; x.lineWidth = w * px; x.stroke(); }
  }
  roadsIn(view, px){ const x = this.x; if (this.streets) this.lines(this.streets, view, px); if (!this.roads) return; x.beginPath(); for (const l of this.roads){ if (l.c < view.a || l.a > view.c || l.d < view.b || l.b > view.d) continue; const p = l.pts; x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); } x.strokeStyle = 'rgba(226,234,242,.62)'; x.lineWidth = 2.4 * px; x.stroke(); }
  ground(alpha){ const m = this.place.map, i = this.img; if (!i?.complete || !i.naturalWidth) return; this.x.globalAlpha = alpha; this.x.drawImage(i, m.x, m.z, m.size, m.size * m.h / m.w); this.x.globalAlpha = 1; }
  near(me){
    const x = this.x, ride = this.ride, R = ride.w.route, { W, H } = this, d = this.dpr, across = R.circuit ? 420 : 640, k = W / across, px = d / k, cx = W / 2, cy = H * .66; // k: pixels to a metre
    x.translate(cx, cy); x.rotate(-this.head); x.scale(k, k); x.translate(-me.x, -me.z); const r = Math.hypot(cx, Math.max(cy, H - cy)) / k, view = { a:me.x - r, b:me.z - r, c:me.x + r, d:me.z + r };
    this.ground(.5); this.roadsIn(view, px); this.way(ride, R, R.circuit ? R.length * .45 : 1500, R.circuit ? R.length * .5 : 3000, 2, px, 4.4); const M = x.getTransform(); x.setTransform(1, 0, 0, 1, 0, 0);
    const spot = (X, Z) => { const p = M.transformPoint({ x:X, y:Z }); return [p.x, p.y]; }; this.marks(R, spot, 4.6); this.dots(ride, spot, 4.2); this.arrow(cx, cy, 0, 7.4);
    // where north is
    const e = 11 * d, nx = -Math.sin(this.head), ny = -Math.cos(this.head), t = Math.min((cx - e) / Math.max(.001, Math.abs(nx)), (H / 2 - e) / Math.max(.001, Math.abs(ny))); x.font = '700 '+11 * d+'px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 3 * d; x.strokeStyle = EDGE; x.fillStyle = '#D5DCE5'; x.strokeText('N', cx + nx * t, H / 2 + ny * t); x.fillText('N', cx + nx * t, H / 2 + ny * t);
  }
  whole(me, head){
    const ride = this.ride, R = ride.w.route, { W, H } = this, d = this.dpr, x = this.x;
    if (!this.back){ // what stays the same: the picture of the country and the other roads
      let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (let i = 0; i < R.n; i += 5){ const p = R.p[i]; a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[2]); e = Math.max(e, p[2]); } const pad = 14 * d, k = Math.min((W - 2 * pad) / Math.max(60, c - a), (H - 2 * pad) / Math.max(60, e - b)), ox = W / 2 - (a + c) / 2 * k, oy = H / 2 - (b + e) / 2 * k, own = this.back = document.createElement('canvas'); own.width = W; own.height = H; this.k = k; this.o = [ox, oy];
      const keep = this.x; this.x = own.getContext('2d'); this.x.lineJoin = this.x.lineCap = 'round'; this.x.setTransform(k, 0, 0, k, ox, oy); const view = { a:-ox / k, b:-oy / k, c:(W - ox) / k, d:(H - oy) / k }, px = d / k; if (R.circuit) this.roadsIn(view, px); else { this.ground(.8); this.x.beginPath(); for (const l of this.roads || []){ const p = l.pts; this.x.moveTo(p[0], p[1]); for (let i = 16; i < p.length; i += 16) this.x.lineTo(p[i], p[i + 1]); this.x.lineTo(p[p.length - 2], p[p.length - 1]); } this.x.strokeStyle = PLAIN; this.x.lineWidth = 1.2 * px; this.x.stroke(); } this.x = keep;
    }
    const k = this.k, [ox, oy] = this.o, spot = (X, Z) => [X * k + ox, Z * k + oy]; x.drawImage(this.back, 0, 0); x.setTransform(k, 0, 0, k, ox, oy); const lap = R.circuit && R.lap(ride.s); this.way(ride, R, R.circuit ? lap : R.length, R.length - (lap || 0), Math.max(1, Math.round(R.n / 500)), d / k, R.circuit ? 4.4 : 3); x.setTransform(1, 0, 0, 1, 0, 0);
    this.marks(R, spot, 4); this.dots(ride, spot, R.circuit ? 4.2 : 0); const [X, Y] = spot(me.x, me.z); this.arrow(X, Y, head, 6.6);
  }
  // the tops of the climbs and the two ends, or the line of a circuit
  marks(R, spot, r){
    const x = this.x, d = this.dpr, inside = (X, Y) => X > -9 * d && Y > -9 * d && X < this.W + 9 * d && Y < this.H + 9 * d; x.lineWidth = 1.5 * d; x.strokeStyle = '#10141A';
    for (const c of R.climbsFor(this.ride.dir)){ const p = R.at(c.b, {}), [X, Y] = spot(p.x, p.z), q = r * d; if (!inside(X, Y)) continue; x.beginPath(); x.moveTo(X, Y - q * 1.15); x.lineTo(X + q * 1.1, Y + q * .8); x.lineTo(X - q * 1.1, Y + q * .8); x.closePath(); x.fillStyle = '#F08A3C'; x.stroke(); x.fill(); }
    for (const s of R.circuit ? [0] : [this.ride.dir > 0 ? R.length : 0]){ const p = R.at(s, {}), [X, Y] = spot(p.x, p.z), q = r * .8 * d; if (!inside(X, Y)) continue; x.fillStyle = '#fff'; x.beginPath(); x.rect(X - q, Y - q, q * 2, q * 2); x.stroke(); x.fill(); x.fillStyle = '#10141A'; x.fillRect(X - q, Y - q, q, q); x.fillRect(X, Y, q, q); }
  }
  dots(ride, spot, r){ if (!r) return; const x = this.x, d = this.dpr; x.lineWidth = 1.4 * d; x.strokeStyle = '#fff'; for (const o of riders(ride).reverse()){ const [X, Y] = spot(o.x, o.z); if (X < -9 || Y < -9 || X > this.W + 9 || Y > this.H + 9) continue; x.beginPath(); x.arc(X, Y, r * o.r * d, 0, 7); x.fillStyle = o.c; x.strokeStyle = o.r < 1 ? '#10141A' : '#fff'; x.fill(); x.stroke(); } }
  arrow(X, Y, a, r){ const x = this.x, q = r * this.dpr; x.save(); x.translate(X, Y); x.rotate(a); x.beginPath(); x.moveTo(0, -q * 1.25); x.lineTo(q * .95, q); x.lineTo(0, q * .5); x.lineTo(-q * .95, q); x.closePath(); x.lineWidth = 3.4 * this.dpr; x.strokeStyle = '#10141A'; x.stroke(); x.fillStyle = '#fff'; x.fill(); x.restore(); }
}
