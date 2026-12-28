// Road signs in the Spanish style: speed limits, bends, steep hills, directions, bus stops and car parks. All of them are
// drawn once into one picture; a stretch of road then only needs posts and a few small panels. Each sign faces the
// riders it is meant for, on their right-hand side.
import * as THREE from './lib/three.module.min.js';
import { Mesher } from './stream.js';

const SIZE = 2048, CELL = 128, CHUNK = 260;

// ---- the picture with every sign on it
class Atlas {
  constructor(px) { this.px = px; this.pages = []; this.cells = new Map(); this.page(); }
  // a long ride has more signs than one picture holds
  page() { const c = document.createElement('canvas'); c.width = c.height = this.px; this.x = c.getContext('2d'); this.x.scale(this.px / SIZE, this.px / SIZE); this.pages.push(c); this.cx = 0; this.cy = 0; this.rh = 0; }
  // a w x h patch, drawn the first time it is asked for
  cell(key, w, h, draw) {
    let r = this.cells.get(key); if (r) return r; if (this.cx + w > SIZE) { this.cx = 0; this.cy += this.rh; this.rh = 0; } if (this.cy + h > SIZE) this.page(); const X = this.x;
    X.save(); X.beginPath(); X.rect(this.cx, this.cy, w, h); X.clip(); X.translate(this.cx, this.cy); X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round'; draw(X, w, h); X.restore();
    r = { u0: (this.cx + 1.5) / SIZE, v0: (this.cy + 1.5) / SIZE, u1: (this.cx + w - 1.5) / SIZE, v1: (this.cy + h - 1.5) / SIZE, w, h, n: this.pages.length - 1 }; this.cx += w; this.rh = Math.max(this.rh, h); this.cells.set(key, r); return r;
  }
}
const RED = '#c4161c', BLUE = '#12479b', INK = '#141414', WHITE = '#f6f5f0', SANS = '"Arial Narrow", Oswald, Arial, sans-serif';
const line = (x, pts, w, c = INK) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); };
const fill = (x, pts, c = INK) => { x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); };
const tri = (x, inner) => { x.lineWidth = 16; x.strokeStyle = x.fillStyle = RED; x.beginPath(); x.moveTo(64, 16); x.lineTo(118, 109); x.lineTo(10, 109); x.closePath(); x.fill(); x.stroke(); fill(x, [[64, 31], [104, 101], [24, 101]], WHITE); inner(x); };
const bike = (x, X, Y, s, c = INK) => { x.save(); x.translate(X, Y); x.scale(s, s); x.strokeStyle = c; x.lineWidth = 2.4; for (const u of [-13, 13]) { x.beginPath(); x.arc(u, 6, 8.5, 0, 7); x.stroke(); } line(x, [[-13, 6], [-5, -8], [9, -8], [0, 6], [-13, 6]], 2.4, c); line(x, [[0, 6], [-6, -12], [-10, -12]], 2.4, c); line(x, [[13, 6], [8, -13], [14, -13]], 2.4, c); x.restore(); };
const SMALL = {
  right: x => tri(x, () => { line(x, [[54, 94], [54, 76], [66, 66], [66, 56]], 8); fill(x, [[56, 58], [76, 58], [70, 44]]); }),
  left: x => tri(x, () => { line(x, [[74, 94], [74, 76], [62, 66], [62, 56]], 8); fill(x, [[52, 58], [72, 58], [58, 44]]); }),
  bends: x => tri(x, () => { line(x, [[56, 94], [56, 86], [70, 76], [70, 70], [58, 62], [58, 56]], 7); fill(x, [[49, 57], [67, 57], [58, 44]]); }),
  bikes: x => tri(x, () => bike(x, 64, 80, 1.5)),
  rocks: x => tri(x, () => { fill(x, [[34, 98], [34, 76], [50, 62], [52, 80], [60, 98]]); for (const [a, b, r] of [[64, 66, 5], [74, 78, 6], [66, 90, 5], [84, 92, 5]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } }),
  tram: x => tri(x, () => { x.fillStyle = INK; x.beginPath(); x.roundRect(45, 54, 38, 38, 5); x.fill(); x.fillStyle = WHITE; x.fillRect(50, 60, 28, 13); for (const u of [51, 77]) { x.beginPath(); x.arc(u, 83, 3.4, 0, 7); x.fill(); } line(x, [[64, 54], [64, 45]], 3); line(x, [[54, 45], [74, 45]], 3); line(x, [[50, 98], [78, 98]], 4); }),
  bus: x => { x.fillStyle = BLUE; x.fillRect(6, 6, 116, 116); x.fillStyle = WHITE; x.fillRect(26, 22, 76, 84); x.fillStyle = INK; x.beginPath(); x.roundRect(36, 34, 56, 52, 8); x.fill(); x.fillStyle = WHITE; x.fillRect(42, 42, 44, 20); for (const u of [46, 82]) { x.beginPath(); x.arc(u, 74, 4, 0, 7); x.fill(); } x.fillStyle = INK; x.fillRect(40, 86, 11, 9); x.fillRect(77, 86, 11, 9); },
  park: x => { x.fillStyle = BLUE; x.fillRect(6, 6, 116, 116); x.strokeStyle = WHITE; x.lineWidth = 3; x.strokeRect(11, 11, 106, 106); x.fillStyle = WHITE; x.font = '700 92px Arial, sans-serif'; x.fillText('P', 66, 69); },
  turnR: x => { x.fillStyle = '#0f3f8c'; x.fillRect(4, 4, 120, 120); for (const u of [18, 62]) fill(x, [[u, 14], [u + 26, 14], [u + 50, 64], [u + 26, 114], [u, 114], [u + 24, 64]], WHITE); },
  turnL: x => { x.fillStyle = '#0f3f8c'; x.fillRect(4, 4, 120, 120); for (const u of [110, 66]) fill(x, [[u, 14], [u - 26, 14], [u - 50, 64], [u - 26, 114], [u, 114], [u - 24, 64]], WHITE); },
  gap: (x, w, h) => { x.fillStyle = WHITE; x.fillRect(4, 4, w - 8, h - 8); x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = INK; x.beginPath(); x.roundRect(20, 40, 34, 46, 8); x.fill(); x.fillStyle = WHITE; x.fillRect(25, 46, 24, 13); bike(x, 102, 66, 1.15); line(x, [[56, 98], [92, 98]], 4, RED); x.font = `700 24px ${SANS}`; x.fillStyle = INK; x.fillText('1,5 m', 74, 24); },
};
const small = (A, k) => k === 'gap' ? A.cell(k, 144, 112, SMALL.gap) : A.cell(k, CELL, CELL, SMALL[k]);
const speed = (A, n) => A.cell('v' + n, CELL, CELL, x => { x.fillStyle = RED; x.beginPath(); x.arc(64, 64, 59, 0, 7); x.fill(); x.fillStyle = WHITE; x.beginPath(); x.arc(64, 64, 45, 0, 7); x.fill(); x.fillStyle = INK; x.font = `700 58px ${SANS}`; x.fillText(n, 64, 67); });
const steep = (A, n, up) => A.cell((up ? 'u' : 'd') + n, CELL, CELL, x => tri(x, () => { fill(x, up ? [[32, 98], [96, 98], [96, 78]] : [[32, 98], [96, 98], [32, 78]]); x.font = `700 24px ${SANS}`; x.fillText(n + '%', 64, 68); }));
const arrow = (x, k, X, Y, c) => { x.save(); x.translate(X, Y); x.rotate({ up: 0, right: Math.PI / 2, left: -Math.PI / 2 }[k]); line(x, [[0, 17], [0, -6]], 8, c); fill(x, [[-14, -3], [14, -3], [0, -21]], c); x.restore(); };
const TAG = { 'Ma-10': ['#e0701a', '#fff'], 'Ma-13': ['#1c56b0', '#fff'] };
// a direction board: one row for each way, [arrow, name, road number, kilometres]
function board(A, rows, brown) {
  const H = 60, W = 420, bg = brown ? '#6b3f20' : WHITE, ink = brown ? '#fff' : INK;
  return A.cell('b' + JSON.stringify(rows), W, rows.length * H + 12, (x, w, h) => {
    x.fillStyle = ink; x.fillRect(0, 0, w, h); x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 8); x.fill();
    rows.forEach(([dir, name, tag, km], i) => { const y = 6 + H * (i + .5), L = dir === 'left'; if (i) { x.fillStyle = ink; x.fillRect(4, 5 + H * i, w - 8, 2); } arrow(x, dir, L ? 34 : w - 34, y, ink); let a = L ? 66 : 18, b = L ? w - 18 : w - 66;
      if (km) { x.fillStyle = ink; x.font = `700 38px ${SANS}`; const k = x.measureText(km).width; x.textAlign = 'right'; x.fillText(km, b, y + 3); b -= k + 16; }
      if (tag) { const [c, t] = TAG[tag] || ['#f0c419', INK]; x.font = '700 24px Arial, sans-serif'; const k = x.measureText(tag).width + 14; x.fillStyle = c; x.fillRect(b - k, y - 17, k, 34); x.fillStyle = t; x.textAlign = 'center'; x.fillText(tag, b - k / 2, y + 1); b -= k + 12; }
      let px = 42; do { x.font = `700 ${px}px ${SANS}`; px -= 2; } while (x.measureText(name).width > b - a && px > 14); x.fillStyle = ink; x.textAlign = 'left'; x.fillText(name, a, y + 3); });
  });
}
// a brown board for a col: its name, then its height or the numbers of the climb ahead, as pairs of [text, share of the width]
const peak = (x, X, Y, c) => { fill(x, [[X - 30, Y + 20], [X - 6, Y - 20], [X + 6, Y - 2], [X + 13, Y - 11], [X + 32, Y + 20]], c); fill(x, [[X - 12, Y - 10], [X - 6, Y - 20], [X + 1, Y - 9], [X - 3, Y - 5], [X - 7, Y - 9]], '#6b3f20'); };
function col(A, name, facts) {
  return A.cell('c' + name + facts, 460, 156, (x, w, h) => {
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, w, h, 14); x.fill(); x.fillStyle = '#6b3f20'; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 9); x.fill(); peak(x, 52, 50, '#fff');
    let px = 60; do { x.font = `700 ${px}px ${SANS}`; px -= 2; } while (x.measureText(name).width > w - 122 && px > 20); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(name, 98, 52);
    x.fillRect(22, 88, w - 44, 2.5); x.font = `700 42px ${SANS}`; x.textAlign = 'center'; facts.forEach((f, i) => x.fillText(f, w * (i + .5) / facts.length, 120));
  });
}

// ---- where the signs go
export function makeSigns(world, kit, street) {
  const { route, stream, land } = world, A = new Atlas(world.q.level ? SIZE : SIZE / 2), list = [], end = route.length, taken = { 1: [], [-1]: [] };
  const ends = route.climbs.flatMap(c => [c.a, c.b]), P = route.p, st = route.step, xz = s => { const q = route.at(s, {}); return [q.x, q.z]; };
  const blocked = (s, d, room, col) => s < 25 || s > end - 25 || route.round(s, 3) || route.again(s) || route.tunnelAt(s, 25) || route.gaps.some(g => Math.abs(g - s) < 20) || !col && ends.some(a => Math.abs(a - s) < 14) || route.stones.some(k => Math.abs(k.s - s) < 4) || route.towns.some(t => t.side === d && Math.abs(t.s - s) < room) || taken[d].some(t => Math.abs(t - s) < room);
  // room for a sign: step back from where it is wanted until there is a free place clear of side roads
  const add = (s, d, cell, o = {}) => {
    if (!cell) return false; if (route.railSide(s) === d) o = { ...o, off: 7.4 }; /* beyond the tram */ const room = o.room ?? 16; for (let k = 0; k < (o.tries ?? 5); k++) { const S = s - d * k * (o.step ?? 9); if (blocked(S, d, room, o.col)) continue; const q = route.at(S, {}), x = (o.off ?? 4.25) + (o.w || .7) / 2; const X = q.x - q.fz * x * d, Z = q.z + q.fx * x * d; if (kit.near(X, Z) || land.height(X, Z) > q.y + 1.5) continue; /* not in a house, nor inside the rock */ taken[d].push(S); list.push({ s: S, d, cell, w: .7, y: 1.75, off: 4.25, ...o }); return true; }
    return false;
  };

  // the cols: a board at the foot with what is to come, and one at the top, for riders from both sides, with the height
  const big = { w: 2.2, y: 1.35, off: 3.95, big: 1, col: 1, room: 9, tries: 7, step: 3 };
  for (const c of route.climbs) { const d = Math.sign(c.b - c.a), L = Math.abs(c.b - c.a); add(c.a + d * 5, d, col(A, c.sign || c.name, [`${(L / 1000).toFixed(1)} km`, `${(c.gain / L * 100).toFixed(1).replace(/\.0$/, '')} %`, `+${Math.round(c.gain)} m`]), big); }
  for (const c of route.climbs) if (!c.quiet) for (const d of [1, -1]) add(c.b - d * 3, d, col(A, c.sign || c.name, [`alt. ${Math.round(route.at(c.b, {}).y)} m`]), big);
  // directions next: they matter most and need the most room
  for (const q of route.signs) { const rows = q.rows.map(([a, name, tag, to]) => [a, name, tag || '', to === undefined ? '' : String(Math.max(1, Math.round(Math.abs(to - q.at) / 1000)))]), c = board(A, rows, q.brown); if (c) add(q.s, q.dir, c, { w: 2.5, y: 1.35, off: 3.95, big: 1, room: 24, tries: 7 }); }
  for (const p of route.places) if (/^Mirador/.test(p.name)) for (const d of [1, -1]) add(p.s - d * 110, d, board(A, [['up', p.name, '', '']], 1), { w: 2.3, y: 1.5, off: 3.95, big: 1, tries: 3 });
  for (const b of street.stops) add(b.s, b.d, small(A, 'bus'), { w: .62, y: 2.0, tries: 3, room: 10 });
  for (const b of street.lots) for (const d of [1, -1]) if (b.area > 200) add(b.s - d * 45, d, small(A, 'park'), { w: .6, y: 1.8, tries: 4 });

  // speed limits, where they change; the usual 90 needs no sign
  route.speeds.forEach(([a, b, v]) => { if (v < 90) for (const d of [1, -1]) { add((d > 0 ? a : b) + d * 12, d, speed(A, v), { tries: 3 }); if (b - a > 5000) add((a + b) / 2, d, speed(A, v)); } });

  // bends: how far the road turns within 30 metres, and for how long it keeps turning
  const turn = new Float32Array(route.n), K = Math.round(9 / st), hd = i => { const a = P[Math.max(0, i - K)], b = P[Math.min(route.n - 1, i + K)]; return Math.atan2(b[2] - a[2], b[0] - a[0]); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (let i = K; i < route.n - K; i++) turn[i] = wrap(hd(Math.min(route.n - 1, i + 3)) - hd(i - 3)) / (6 * st); const bends = [];
  for (let i = 0; i < route.n; i++) { const g = Math.sign(turn[i]); if (Math.abs(turn[i]) < 1 / 55) continue; let j = i, sum = 0, top = i; while (j < route.n && Math.abs(turn[j]) >= 1 / 70 && Math.sign(turn[j]) === g) { sum += turn[j] * st; if (Math.abs(turn[j]) > Math.abs(turn[top])) top = j; j++; } if (Math.abs(sum) > .85) bends.push({ a: i * st, b: j * st, m: (i + j) / 2 * st, turn: sum }); i = j; }
  // blue arrow boards round the outside of the sharpest ones
  for (const b of bends) if (Math.abs(b.turn) > 1.75 && b.b - b.a < 90) for (const d of [1, -1]) { const R = Math.sign(b.turn) * d; for (const k of [-.30, -.12]) { const s = b.m + d * k * (b.b - b.a), q = route.at(s, {}), x = -Math.sign(b.turn) * 4.35; if (route.gaps.some(g => Math.abs(g - s) < 20) || kit.near(q.x - q.fz * x, q.z + q.fx * x) || route.tunnelAt(s, 10) || route.again(s)) continue; list.push({ s, d, cell: small(A, R > 0 ? 'turnR' : 'turnL'), w: .62, y: .95, off: 4.35, side: x / 4.35, from: s - d * 20 }); } }
  for (const d of [1, -1]) { const L = d > 0 ? bends : [...bends].reverse(); let last = -1e9; for (let i = 0; i < L.length; i++) { const at = d > 0 ? L[i].a : L[i].b, s = at - d * 70; if ((s - last) * d < 420 && last > -1e8) continue; const more = L[i + 1] && Math.abs(L[i + 1].m - L[i].m) < 170; if (add(s, d, small(A, more ? 'bends' : L[i].turn * d > 0 ? 'right' : 'left'), { w: .8, tries: 3 })) last = s; } }

  // steep hills: eight per cent or more for 400 metres
  for (const d of [1, -1]) { let last = -1e9; for (let s = d > 0 ? 100 : end - 100; s > 0 && s < end; s += 50 * d) { const e = s + 400 * d; if (e < 0 || e > end) break; const g = (route.at(e, {}).y - route.at(s, {}).y) / 4; if (Math.abs(g) < 7.6 || Math.abs(s - last) < 1900) continue; if (add(s, d, steep(A, Math.round(Math.abs(g)), g > 0), { w: .8, tries: 3 })) last = s; } }
  // watch out for cyclists, and leave them room
  for (const d of [1, -1]) for (let s = 1300, k = 0; s < end; s += 3700, k++) add(d > 0 ? s : end - s, d, small(A, k & 1 ? 'gap' : 'bikes'), { w: k & 1 ? .95 : .8 });
  for (const s of route.crossings) for (const d of [1, -1]) add(s - d * 95, d, small(A, 'tram'), { w: .8 });
  for (const s of route.rocks) for (const d of [1, -1]) add(s - d * 150, d, small(A, 'rocks'), { w: .8 });

  // ---- posts and panels, a stretch at a time
  const mats = A.pages.map(c => { const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.anisotropy = Math.min(8, world.q.aniso); return kit.boardMat(tex); }), metal = [4, .85, 1, 1], groups = new Map();
  for (const q of list) { const k = Math.floor(q.s / CHUNK); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
  for (const [k, all] of groups) { const c = xz(Math.min(end, (k + .5) * CHUNK)); stream.add({ x: c[0], z: c[1], r: 460, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), Bs = mats.map(() => new Mesher(4)), G = new THREE.Group();
    for (const q of all) {
      const o = route.at(q.s, {}), sd = q.side ?? q.d, at = x => [o.x - o.fz * x * sd, o.z + o.fx * x * sd]; let off = q.off; const h = x => land.height(...at(x)), rough = h(off + .3) - o.y; if (!q.big && (rough > 1.3 || rough < -1.6)) off = 3.86;
      const w = q.w, H = w * q.cell.h / q.cell.w, mid = off + (q.big ? w / 2 : 0), gy = Math.max(o.y, Math.min(o.y + 2.6, Math.max(h(off), h(off + (q.big ? w : .3))) - (q.big ? .5 : .2))), y = gy + q.y, m = at(mid);
      // turned a little towards the riders it is for; the arrow boards in a bend face the way in
      const c = Math.cos(.06 * q.d), s = Math.sin(.06 * q.d); let fx = (o.fx * c - o.fz * s) * q.d, fz = (o.fx * s + o.fz * c) * q.d; if (q.from !== undefined) { const u = route.at(q.from, {}), l = Math.hypot(m[0] - u.x, m[1] - u.z) || 1; fx = (m[0] - u.x) / l; fz = (m[1] - u.z) / l; }
      const R = [-fz, fx], p = (u, v, back) => [m[0] + R[0] * u + fx * back, v, m[1] + R[1] * u + fz * back], e = q.cell;
      Bs[e.n].quad(p(-w / 2, y, 0), p(w / 2, y, 0), p(w / 2, y + H, 0), p(-w / 2, y + H, 0), [e.u0, e.v1], [e.u1, e.v1], [e.u1, e.v0], [e.u0, e.v0], [0, 0, 0, 0]);
      for (const u of q.big ? [-w * .36, w * .36] : [0]) { const t = p(u, 0, q.big ? .09 : .05), g = land.height(t[0], t[2]); kit.post(M, t, Math.max(g, o.y - 5) - .3, y + H * (q.big ? .96 : .8), q.big ? .045 : .03, metal); }
      yield;
    }
    G.add(new THREE.Mesh(M.geo(), kit.hm)); Bs.forEach((B, i) => { if (!B.empty) G.add(new THREE.Mesh(B.geo(), mats[i])); }); return G;
  } }); }
  return list;
}
