// Parked cars: eight shapes drawn from their side line and plan, with real wheel arches, and a drawing of each from the
// side, the front, the back and above for windows, doors, lamps and trim. No make or model. Anything in the world can
// park one with car(); it is drawn while it is near, and never where somebody rides. Those that drive (traffic.js) are
// in `movers` and are drawn along with them.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, LIGHT } from './glsl.js';

// L, W, H: length, width, height; wf, wr: the axles; r: wheel; p: the line over the car from tail to nose as [along, height];
// belt: under the windows, back and front; side: where the side windows start and end, d: the edges of the doors
export const TYPES = [
  { n: 'small', L: 3.66, W: 1.64, H: 1.48, wf: 1.18, wr: -1.18, r: .29, p: [[-1.83, .72], [-1.80, .98], [-1.62, 1.28], [-1.32, 1.42], [-.5, 1.48], [.15, 1.44], [.98, 1.00], [1.55, .86], [1.79, .70], [1.83, .60]], belt: [.98, .90], side: [-1.42, .93], d: [-.72, .22, .98], five: 1 },
  { n: 'hatch', L: 4.05, W: 1.74, H: 1.46, wf: 1.27, wr: -1.23, r: .31, p: [[-2.02, .70], [-1.99, .95], [-1.82, 1.22], [-1.46, 1.40], [-.55, 1.46], [.10, 1.42], [1.00, .99], [1.68, .85], [1.95, .70], [2.02, .58]], belt: [1.00, .90], side: [-1.55, .98], d: [-.98, -.06, .96], five: 1 },
  { n: 'family', L: 4.30, W: 1.80, H: 1.46, wf: 1.32, wr: -1.30, r: .325, p: [[-2.15, .72], [-2.12, .96], [-1.94, 1.18], [-1.58, 1.38], [-.6, 1.46], [.06, 1.43], [.98, 1.00], [1.76, .87], [2.06, .72], [2.15, .58]], belt: [1.00, .90], side: [-1.72, .98], d: [-1.10, -.10, .95], five: 1 },
  { n: 'saloon', L: 4.66, W: 1.82, H: 1.44, wf: 1.42, wr: -1.40, r: .33, p: [[-2.33, .74], [-2.30, .98], [-2.18, 1.06], [-1.72, 1.10], [-1.05, 1.36], [-.45, 1.44], [.10, 1.42], [1.02, .98], [1.88, .84], [2.22, .70], [2.33, .56]], belt: [.99, .90], side: [-1.42, 1.00], d: [-1.02, -.05, .98] },
  { n: 'estate', L: 4.70, W: 1.82, H: 1.48, wf: 1.42, wr: -1.38, r: .33, p: [[-2.35, .72], [-2.32, .98], [-2.14, 1.24], [-1.90, 1.40], [-.7, 1.48], [.08, 1.44], [1.02, .99], [1.90, .85], [2.24, .70], [2.35, .56]], belt: [1.00, .90], side: [-2.02, 1.00], d: [-1.02, -.05, .98], five: 1, rails: 1 },
  { n: 'suv', L: 4.40, W: 1.86, H: 1.64, wf: 1.34, wr: -1.31, r: .36, p: [[-2.20, .82], [-2.17, 1.08], [-2.00, 1.36], [-1.70, 1.54], [-.7, 1.64], [.05, 1.61], [.96, 1.13], [1.80, 1.02], [2.10, .86], [2.20, .66]], belt: [1.13, 1.03], side: [-1.78, .96], d: [-1.08, -.08, .94], five: 1, rails: 1, clad: 1 },
  { n: 'crossover', L: 4.18, W: 1.79, H: 1.56, wf: 1.29, wr: -1.25, r: .34, p: [[-2.09, .78], [-2.06, 1.04], [-1.88, 1.30], [-1.52, 1.48], [-.6, 1.56], [.06, 1.52], [.96, 1.07], [1.70, .96], [2.00, .80], [2.09, .62]], belt: [1.09, .98], side: [-1.62, .96], d: [-1.02, -.08, .94], five: 1, clad: 1 },
  { n: 'van', L: 4.95, W: 1.92, H: 1.96, wf: 1.62, wr: -1.36, r: .335, p: [[-2.475, .80], [-2.45, 1.50], [-2.40, 1.86], [-2.2, 1.94], [-.5, 1.96], [.75, 1.90], [1.60, 1.18], [2.14, 1.04], [2.40, .84], [2.475, .60]], belt: [1.12, 1.10], side: [.52, 1.56], d: [null, .46, 1.52], van: 1 },
];
// a grey delivery van of a firm that does not exist. It is drawn like the van, with its lettering stuck on; only where they drive on the left
TYPES.push({ ...TYPES[7], n: 'delivery', like: 7, livery: 1 }); export const DELIVERY = 8, GREY = [.085, .098, .112];
const S = 120, BW = 1024, BH = 366, PX = 2048; // pixels for a metre, and the block each shape has in the drawing: the side, half the top under it, half the front and half the back beside it
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// the line over the car, with its corners rounded
function lineOf(t) { const n = 240, y = [], f = u => { const p = t.p; let i = 0; while (i < p.length - 2 && p[i + 1][0] < u) i++; return lerp(p[i][1], p[i + 1][1], clamp((u - p[i][0]) / (p[i + 1][0] - p[i][0]), 0, 1)); }; for (let i = 0; i <= n; i++) y.push(f(-t.L / 2 + t.L * i / n)); for (let k = 0; k < 10; k++) for (let i = 1; i < n; i++) y[i] = y[i] * .5 + (y[i - 1] + y[i + 1]) * .25; return u => { const s = clamp((u / t.L + .5) * n, 0, n), i = Math.min(n - 1, Math.floor(s)); return lerp(y[i], y[i + 1], s - i); }; }
function shape(t) { if (t.f) return t.f; const top = lineOf(t), belt = u => lerp(t.belt[0], t.belt[1], clamp(u / t.L + .5, 0, 1)), h = t.L / 2;
  const half = u => { const k = clamp((Math.abs(u) - (h - .62)) / .62, 0, 1); return t.W / 2 * (1 - (u > 0 ? .30 : t.van ? .06 : .20) * k ** 2.8 - .02 * (u / h) ** 2); }, B = u => Math.min(belt(u), top(u) - .045), roof = u => half(u) * .95 - (top(u) - B(u)) * (t.van ? .13 : .34); return t.f = { top, belt: B, half, roof }; }

function build(t, fine) {
  const f = shape(t), P = [], N = [], T = [], I = [], E = [], h = t.L / 2, ar = t.r + .055, us = new Set([-h, -h + .03, -h + .1, h - .1, h - .03, h]); for (let u = -h + .2; u < h - .15; u += fine ? .17 : .42) us.add(u); for (const w of [t.wf, t.wr]) for (let k = 0; k <= (fine ? 10 : 4); k++) us.add(w - Math.cos(k / (fine ? 10 : 4) * Math.PI) * ar);
  const U = [...us].sort((a, b) => a - b).filter((u, i, a) => !i || u - a[i - 1] > .012), rows = U.map(u => { const top = f.top(u), B = f.belt(u), w = f.half(u), r = f.roof(u), d = Math.min(Math.abs(u - t.wf), Math.abs(u - t.wr)), a = d < ar ? t.r + Math.sqrt(ar * ar - d * d) : 0, end = clamp((Math.abs(u) - h + .5) / .5, 0, 1), h0 = Math.max(a, .19 + .07 * end * end), g = clamp((top - B - .05) / .25, 0, 1);
    const q = [[w * .95, h0], [w * .985, Math.max(.40, h0 + .012)], [w, Math.max(.60, h0 + .03)], [w * .992, Math.max(B - .10, h0 + .05)], [w * .955, B - .012], [lerp(w * .93, w * .925, g), B + .006 + .006 * g], [lerp(w * .80, (w * .93 + r) / 2 + .012, g), lerp(top - .025, (B + top) / 2, g)], [lerp(w * .66, r, g), top - lerp(.012, .075, g)], [lerp(w * .5, r - .055, g), top - lerp(.006, .018, g)], [lerp(w * .28, r * .5, g), top], [0, top + .008]]; return [u, q]; });
  const put = (p, n, uv = [0, 0], k = 0) => { P.push(...p); N.push(...n); T.push(...uv); E.push(k); return P.length / 3 - 1; };
  for (const s of [-1, 1]) { const m = 11, id = []; rows.forEach(([u, q], i) => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)]; q.forEach(([v, y], j) => { const c = q[Math.max(0, j - 1)], e = q[Math.min(m - 1, j + 1)], du = [b[0] - a[0], b[1][j][1] - a[1][j][1], b[1][j][0] - a[1][j][0]], dv = [0, e[1] - c[1], e[0] - c[0]]; if (j === m - 1) dv[1] = 0; if (j < 4) du[1] = 0; let n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]; const l = Math.hypot(...n) || 1, g = n[2] < 0 || j === m - 1 && n[1] < 0 ? -1 : 1; n = n.map(x => x / l * g); if (j === m - 1) n[2] = 0; id.push(put([u, y, v * s], [n[0], n[1], n[2] * s])); }); });
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = id[i * m + j], b = id[(i + 1) * m + j], c = b + 1, d = a + 1; s > 0 ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); }
    // the two ends
    for (const i of [0, rows.length - 1]) { const [u, q] = rows[i], sg = i ? 1 : -1, o = q.map(([v, y]) => [put([u, y, v * s], [sg * .96, 0, s * .28]), put([u + sg * .035, y, 0], [sg, 0, 0])]); for (let j = 0; j < m - 1; j++) I.push(o[j][0], o[j][1], o[j + 1][1], o[j][0], o[j + 1][1], o[j + 1][0]); }
    // wheel wells, tyres and rims
    for (const w of [t.wf, t.wr]) { const v = f.half(w), n = fine ? 18 : 9, ang = k => k / n * 2 * Math.PI, pt = (r, k, z) => [w + Math.cos(ang(k)) * r, t.r + Math.sin(ang(k)) * r, z * s];
      for (let k = 0; k < n; k++) { const quad = (a, b, c, d, nn, uv, e) => { const i = [a, b, c, d].map((p, j) => put(p, nn, uv ? uv[j] : [0, 0], e)); I.push(i[0], i[1], i[2], i[0], i[2], i[3]); }, R = t.r, m = k + .5, out = [Math.cos(ang(m)), Math.sin(ang(m)), 0], uv = (r, k) => [.5 + Math.cos(ang(k)) * r / 2, .5 + Math.sin(ang(k)) * r / 2];
        quad(pt(R, k, v - .03), pt(R, k + 1, v - .03), pt(R, k + 1, v - .22), pt(R, k, v - .22), out, null, 2); quad(pt(R, k, v - .03), pt(R, k + 1, v - .03), pt(R * .98 - .01, k + 1, v - .012), pt(R * .98 - .01, k, v - .012), [0, 0, s], null, 2); quad(pt(R * .98 - .01, k, v - .012), pt(R * .98 - .01, k + 1, v - .012), pt(0, k + 1, v - .03), pt(0, k, v - .03), [0, 0, s], [uv(1, k), uv(1, k + 1), uv(0, k), uv(0, k)], 1);
        if (Math.sin(ang(m)) > -.3) { quad(pt(ar + .02, k, v - .01), pt(ar + .02, k + 1, v - .01), pt(ar + .02, k + 1, v - .34), pt(ar + .02, k, v - .34), [0, -1, 0], null, 3); } quad(pt(ar + .02, k, v - .24), pt(ar + .02, k + 1, v - .24), pt(0, k, v - .24), pt(0, k, v - .24), [0, 0, s], null, 3); } }
    // mirrors, and rails along the roof
    { const u = t.side[1] - .16, y = f.belt(u) + .10, v = f.half(u) * .955, box = (a0, a1, b0, b1, c0, c1, e) => { const c = [[a0, b0, c0], [a1, b0, c0], [a1, b1, c0], [a0, b1, c0], [a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]]; for (const [q, n] of [[[0, 1, 2, 3], [0, 0, -1]], [[4, 5, 6, 7], [0, 0, 1]], [[0, 1, 5, 4], [0, -1, 0]], [[3, 2, 6, 7], [0, 1, 0]], [[0, 3, 7, 4], [-1, 0, 0]], [[1, 2, 6, 5], [1, 0, 0]]]) { const i = q.map(k => put([c[k][0], c[k][1], c[k][2] * s], [n[0], n[1], n[2] * s], [0, 0], e)); I.push(i[0], i[1], i[2], i[0], i[2], i[3]); } }; box(u - .06, u + .05, y - .07, y + .07, v + .05, v + .22, 4); box(u - .03, u + .03, y - .08, y - .03, v - .03, v + .06, 2); if (t.rails && fine) box(-1.45, -.05, f.top(-.7) - .015, f.top(-.7) + .035, f.roof(-.7) - .10, f.roof(-.7) - .07, 2); } }
  // the floor, number plates
  { const i = [[-h + .1, -1], [h - .1, -1], [h - .1, 1], [-h + .1, 1]].map(([u, s]) => put([u, .21, s * t.W * .46], [0, -1, 0], [0, 0], 3)); I.push(i[0], i[1], i[2], i[0], i[2], i[3]); } if (fine) for (const s of [1, -1]) { const u = s * (h + .045), y = s > 0 ? .40 : t.van ? .62 : .66, i = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([v, k]) => put([u, y + k * .111, v * .26 * s], [s, 0, 0], [(1 - v) / 2, 1 - k], s > 0 ? 5 : 6)); I.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
  if (t.livery) { // u: along, y: up; how far out the side is at a height, as in the rows above
    const wide = (u, y) => { const top = f.top(u), B = f.belt(u), w = f.half(u), r = f.roof(u), M = [[.6, w], [B - .10, w * .992], [B - .012, w * .955], [B + .012, w * .925], [(B + top) / 2, (w * .93 + r) / 2 + .012], [top - .075, r]]; let i = 0; while (i < M.length - 2 && M[i + 1][0] < y) i++; return lerp(M[i][1], M[i + 1][1], clamp((y - M[i][0]) / (M[i + 1][0] - M[i][0]), 0, 1)) + .006; };
    const [a, b, lo, hi] = [-2.24, .34, 1.145, 1.79], n = 10; for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (const [y0, y1] of [[lo, 1.47], [1.47, hi]]) { const c = [[i, y0], [i + 1, y0], [i + 1, y1], [i, y1]].map(([k, y]) => { const u = lerp(a, b, k / n), q = s > 0 ? k / n : 1 - k / n; return put([u, y, wide(u, y) * s], [0, .1, s * .995], [(8 + 1330 * q) / PX, (1708 + 332 * (hi - y) / (hi - lo)) / PX], 7); }); I.push(c[0], c[1], c[2], c[0], c[2], c[3]); }
    { const c = [[-.55, .80], [.55, .80], [.55, 1.20], [-.55, 1.20]].map(([v, y]) => put([-h - .042, y, v], [-1, 0, 0], [(1360 + 680 * (v / 1.1 + .5)) / PX, (1708 + 250 * (1.20 - y) / .40) / PX], 7)); I.push(c[0], c[1], c[2], c[0], c[2], c[3]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); return g;
}

// two pictures of everything: the colours, and what they are: red where the paint of the car shows, green where it is glass or a lamp
function drawing(small, uk) {
  const k = small ? .5 : 1, two = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = PX * k; const x = c.getContext('2d'); x.scale(k, k); return x; }), [C, M] = two; C.fillStyle = '#fff'; C.fillRect(0, 0, PX, PX); M.fillStyle = '#f00'; M.fillRect(0, 0, PX, PX);
  TYPES.forEach((t, i) => {
    if (t.like) return; const X0 = (i % 2) * BW, Y0 = (i >> 1) * BH, f = shape(t), h = t.L / 2, W = t.W / 2; let map = null;
    const view = (x, y, w, hh, m, draw) => { for (const c of two) { c.save(); c.beginPath(); c.rect(x, y, w, hh); c.clip(); c.lineJoin = 'round'; c.lineCap = 'round'; } map = m; draw(); for (const c of two) c.restore(); };
    const path = (c, p, close = true) => { c.beginPath(); p.forEach((q, j) => { const [a, b] = map(...q); j ? c.lineTo(a, b) : c.moveTo(a, b); }); if (close) c.closePath(); };
    const fill = (p, col, what = '#000') => { path(C, p); C.fillStyle = col; C.fill(); path(M, p); M.fillStyle = what; M.fill(); }, line = (p, w = .012, col = '#1a1a1a', what = null) => { path(C, p, false); C.lineWidth = w * S; C.strokeStyle = col; C.stroke(); if (what) { path(M, p, false); M.lineWidth = w * S; M.strokeStyle = what; M.stroke(); } };
    const GL = '#0f0', glass = p => { fill(p, '#0a0c0e', '#040'); }, inner = (p, col) => { fill(p, col, GL); };
    const rail = (a, b, n, fn) => Array.from({ length: n + 1 }, (_, j) => fn(a + (b - a) * j / n)), box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], oval = (u, y, r, q = r) => rail(0, 6.283, 20, a => [u + Math.cos(a) * r, y + Math.sin(a) * q]);
    const base = f.top(t.p[t.p.length - 4][0]), cowl = t.p[t.p.length - 4][0], roofF = t.p[t.p.length - 5][0], tail = t.p.findIndex(p => p[1] > t.H - .11), roofR = t.p[tail][0], sill = t.clad ? .36 : .27;
    // ---- the side
    view(X0, Y0, t.L * S + 20, 250, (u, y) => [X0 + 10 + (u + h) * S, Y0 + 246 - y * S], () => {
      fill(box(-h, 0, h, sill), '#141516'); for (const w of [t.wf, t.wr]) fill(oval(w, t.r, t.r + (t.clad ? .115 : .062)), '#101112');
      // a soft fold below the handles and a darker lower door, as light falls on it
      { const [, a] = map(0, .95), [, b] = map(0, .3), g = C.createLinearGradient(0, a, 0, b); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.30, 'rgba(0,0,0,0)'); g.addColorStop(.34, 'rgba(0,0,0,.16)'); g.addColorStop(.6, 'rgba(0,0,0,.02)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); C.fillStyle = g; const [x0] = map(-h + .4, 0), [x1] = map(h - .45, 0); C.fillRect(x0, a, x1 - x0, b - a); }
      const [a, b] = t.side, lo = u => f.belt(u) + .022, hi = u => Math.min(f.top(u) - .075, f.top(clamp(u, roofR, roofF)) - .075), win = (a, b) => { const top = rail(a, b, 26, u => [u, Math.max(lo(u), hi(u) - (u > roofF ? .02 : 0))]).filter(q => q[1] > lo(q[0]) + .02); return [...rail(b, a, 4, u => [u, lo(u)]), ...top]; };
      const grow = win(a - .02, b + .03).map(([u, y], j) => [u, j < 5 ? y - .02 : y + .018]); fill(grow, '#0b0b0c'); // the black rubber round the windows
      const cuts = t.van ? [a, b] : [a, t.d[0] - .02, t.d[1], b].filter((u, j, q) => !j || u - q[j - 1] > .12); for (let j = 0; j < cuts.length - 1; j++) glass(win(cuts[j] + (j ? .035 : .02), cuts[j + 1] - (j < cuts.length - 2 ? .035 : .03)));
      // seats and headrests you see through the glass
      for (const u of t.van ? [.78] : [t.d[1] - .22, t.d[0] + .10]) if (hi(u) - lo(u) > .25) { fill([[u - .10, lo(u) + .01], [u + .16, lo(u) + .01], [u + .05, lo(u) + .16], [u - .08, lo(u) + .17]], '#1c1e20', '#040'); fill(oval(u - .05, lo(u) + .23, .055, .045), '#1f2123', '#040'); }
      // doors, handles, the flap for the fuel
      const dr = t.d.filter(u => u !== null), low = sill + .05; dr.forEach((u, j) => { const rear = !t.van && j === 0; line(rear ? [[u - .05, lo(u)], [u - .03, .82], [Math.max(u + .02, t.wr + t.r + .02), .62], [t.wr + t.r + .12, low]] : j === dr.length - 1 ? [[u + .02, lo(u) - .02], [u + .03, .7], [u - .04, low]] : [[u, lo(u)], [u, low]], .011, '#0d0d0d'); }); line([[t.van ? t.d[1] : t.wr + t.r + .12, low], [dr[dr.length - 1] - .04, low]], .011, '#0d0d0d');
      for (const u of t.van ? [t.d[1] + .14, t.d[1] - .18] : [t.d[0] + .13, t.d[1] + .13]) { const y = lo(u) - .115; fill(box(u - .085, y - .022, u + .085, y + .016), '#8d8d8d', '#f00'); line([[u - .08, y - .024], [u + .08, y - .024]], .012, '#111'); }
      if (t.van) { line([[-.55, f.belt(0) - .1], [-2.2, f.belt(0) - .1]], .014, '#222'); line([[-.62, 1.75], [-.62, low]], .011, '#0d0d0d'); } else line(oval(t.wr - .1, .86, .075), .008, '#222');
      // lamps that come round the corners, the joins of the bumpers
      const hn = f.top(h - .32), th = f.belt(-h + .1); inner([[h + .02, hn - .19], [h - .30, hn - .10], [h - .40, hn - .015], [h - .12, hn - .02], [h + .02, hn - .06]], '#c9d2d6'); inner(oval(h - .16, hn - .095, .05), '#f4f8fa'); inner(t.van ? box(-h - .02, .82, -h + .12, 1.38) : [[-h - .02, th - .28], [-h + .16, th - .24], [-h + .30, th - .07], [-h + .10, th - .01], [-h - .02, th - .01]], '#7a0d0d'); inner(t.van ? box(-h - .02, 1.05, -h + .12, 1.14) : [[-h - .02, th - .17], [-h + .17, th - .15], [-h + .2, th - .11], [-h - .02, th - .12]], '#d8c9c0');
      line([[t.wf + t.r + .06, .60], [h - .28, hn - .2]], .009, '#151515'); line([[t.wr - t.r - .06, .58], [-h + .12, th - .30]], .009, '#151515'); fill(oval(t.wf - .02 + .52, .80, .03, .014), '#d98a1c', GL);
    });
    // ---- half the top, the middle at the lower edge
    view(X0, Y0 + 252, t.L * S + 20, 114, (u, v) => [X0 + 10 + (u + h) * S, Y0 + 252 + 113 - v * S], () => {
      const front = u => f.roof(u) + .01, scr = rail(roofF + .03, cowl - .05, 12, u => [u, front(u) - .045]); fill([[roofF - .02, 0], ...rail(roofF - .02, cowl + .04, 12, u => [u, front(u) + .0]), [cowl + .04, 0]], '#0b0b0c'); glass([[roofF + .03, 0], ...scr, [cowl - .05, 0]]);
      line([[cowl - .02, .06], [cowl - .16, .58]], .016, '#050505', '#000'); line([[cowl + .10, 0], [cowl + .10, f.half(cowl) * .78], [h - .32, f.half(h - .4) * .70], [h - .17, .5], [h - .12, 0]], .010, '#111'); line([[cowl + .25, .42], [h - .42, .34]], .03, 'rgba(0,0,0,.10)');
      if (!t.van) { const rs = t.n === 'saloon' ? [-1.70, -1.02] : [-h + .10, roofR - .02]; fill([[rs[0], 0], ...rail(rs[0], rs[1], 10, u => [u, front(u) - .02]), [rs[1], 0]], '#0b0b0c'); glass([[rs[0] + .05, 0], ...rail(rs[0] + .05, rs[1] - .05, 10, u => [u, front(u) - .07]), [rs[1] - .05, 0]]); if (t.n === 'saloon') line([[-1.74, 0], [-1.74, .66], [-h + .1, .7]], .010, '#111'); }
      line([[roofF - .05, f.roof(roofF) - .10], [roofR + .05, f.roof(roofR) - .10]], .014, 'rgba(0,0,0,.55)'); fill([[roofR + .16, 0], [roofR + .22, .02], [roofR + .30, 0]], '#101010');
    });
    // ---- half the front and half the back, the middle at the left edge
    for (const e of [1, -1]) view(X0 + 634 + (e > 0 ? 0 : 130), Y0, 126, 250, (v, y) => [X0 + 634 + (e > 0 ? 0 : 130) + v * S, Y0 + 246 - y * S], () => {
      const roof = f.roof(e > 0 ? roofF : roofR), T = t.H; if (e > 0) {
        const b = base + .02, hn = f.top(h - .32); fill([[0, b - .03], [W * .90, b - .03], [roof + .01, T - .03], [0, T - .03]], '#0b0b0c'); glass([[0, b + .03], [W * .86, b + .03], [roof - .05, T - .09], [0, T - .09]]); fill([[.18, b + .03], [.56, b + .03], [.50, b + .20], [.24, b + .20]], '#1b1d1f', '#040'); fill(oval(.37, b + .27, .08, .06), '#1f2123', '#040'); line([[.02, b + .02], [.60, b + .07]], .018, '#050505', '#000');
        const g = hn - .06; line([[0, hn - .03], [W * .7, hn - .02]], .010, '#111'); fill([[0, g], [.36, g], [.32, g - .11], [0, g - .12]], '#0c0d0e'); for (let y = g - .025; y > g - .11; y -= .032) line([[0, y], [.33, y]], .009, '#3a3d40'); fill(oval(0, g - .055, .052), '#c8ccd0', GL);
        fill([[0, .42], [.50, .40], [.56, .25], [0, .24]], '#0d0e0f'); for (let y = .27; y < .41; y += .035) line([[.0, y], [.5, y]], .008, '#25282a'); fill([[.58, .42], [.76, .44], [.74, .28], [.62, .27]], '#101112'); inner(oval(.67, .35, .038), '#dfe6ea'); fill(box(0, 0, W, .23), '#141516'); if (t.clad) fill([[.52, .23], [W, .23], [W, .46], [.62, .30]], '#141516');
        inner([[.42, g - .015], [.62, hn - .02], [W * .98, hn - .02], [W * .98, hn - .15], [.60, g - .135], [.43, g - .09]], '#aeb8bd'); inner(oval(.68, hn - .09, .052), '#f6fafc'); inner(oval(.55, hn - .085, .035), '#e6edf0'); line([[.44, g - .10], [.62, hn - .165], [W * .98, hn - .165]], .014, '#f2f6f8', GL);
      } else {
        const b = f.belt(-h + .25) + .03; if (t.van) { line([[.0, .5], [.0, T - .1]], .014, '#111'); fill([[.10, 1.24], [.66, 1.24], [.64, 1.72], [.10, 1.72]], '#0b0b0c'); glass([[.13, 1.27], [.63, 1.27], [.61, 1.69], [.13, 1.69]]); inner(box(W * .86, .82, W, 1.38), '#8c1010'); inner(box(W * .86, 1.05, W, 1.14), '#d8c9c0'); fill(box(0, 0, W, .46), '#17181a'); fill(box(.04, .92, .18, .98), '#111'); }
        else { fill([[0, b], [W * .80, b], [roof - .01, T - .07], [0, T - .06]], '#0b0b0c'); glass([[0, b + .05], [W * .74, b + .05], [roof - .07, T - .12], [0, T - .12]]); line([[-.02, b + .03], [.34, b + .05]], .016, '#050505', '#000'); inner(box(0, T - .085, .16, T - .070), '#8c1010');
          const th = f.belt(-h + .1); inner([[.50, th - .08], [.60, th - .02], [W, th - .01], [W, th - .29], [.72, th - .27], [.52, th - .18]], '#7a0d0d'); inner([[.55, th - .12], [W, th - .115], [W, th - .165], [.56, th - .165]], '#d9cbc2'); inner(oval(.72, th - .21, .04), '#c22020'); line([[0, .55], [.62, .56], [.66, th - .3]], .010, '#111'); fill([[0, .81], [.31, .81], [.29, .64], [0, .64]], '#5a5a5a', '#f00'); fill(oval(0, .90, .045), '#c8ccd0', GL);
          fill([[0, 0], [W, 0], [W, .30], [.62, .34], [0, .34]], '#141516'); fill([[.42, .25], [.56, .25], [.56, .30], [.42, .30]], '#777c80', GL); inner(box(.62, .40, .76, .43), '#8c1010'); } } });
  });
  // number plates and wheels in the strip below
  const y0 = 4 * BH + 10, plates = uk ? ['BR63 HLT', 'FX19 KWD', 'YK15 OPN', 'FY71 TLZ', 'FN08 VCA', 'YJ22 GXM'] : ['4821 KDL', '7350 LMN', '1964 HBT', '9027 MVC', '3318 JGR', '6645 LZP'];
  for (const c of two) { c.fillStyle = c === M ? '#000' : '#111'; c.fillRect(0, y0 - 8, PX, PX - y0 + 8); c.textAlign = 'center'; c.textBaseline = 'middle'; } plates.forEach((p, i) => { for (const e of [0, 1]) { const x = 8 + i * 230, y = y0 + e * 58; C.fillStyle = e && uk ? '#f2c414' : '#f0f0ea'; C.fillRect(x, y, 220, 48); if (!uk) { C.fillStyle = '#1b4aa8'; C.fillRect(x, y, 20, 48); } C.fillStyle = '#111'; C.font = '700 40px "Overpass", "Arial Narrow", Arial, sans-serif'; C.fillText(p, x + 114, y + 26, 186); } });
  for (let k = 0; k < 4; k++) { const x = 1400 + (k % 4) * 162 + 78, y = y0 + 80, R = 74, rim = k === 3 ? '#26282a' : ['#b9bdc0', '#a4a8ac', '#c4c7c9'][k], n = [5, 10, 7, 5][k]; for (const c of two) { c.save(); c.translate(x, y); } C.fillStyle = '#121213'; C.beginPath(); C.arc(0, 0, R + 4, 0, 7); C.fill(); C.fillStyle = rim; C.beginPath(); C.arc(0, 0, R * .74, 0, 7); C.fill(); C.fillStyle = '#0b0b0c'; C.beginPath(); C.arc(0, 0, R * .66, 0, 7); C.fill(); C.fillStyle = '#4a4745'; C.beginPath(); C.arc(0, 0, R * .42, 0, 7); C.fill(); for (let i = 0; i < n; i++) { C.save(); C.rotate(i / n * 6.2832); C.fillStyle = rim; const w = n > 8 ? .045 : .10; C.beginPath(); C.moveTo(-R * w, 0); C.lineTo(-R * w * 1.25, -R * .70); C.lineTo(R * w * 1.25, -R * .70); C.lineTo(R * w, 0); C.fill(); C.strokeStyle = 'rgba(0,0,0,.4)'; C.lineWidth = 1.5; C.stroke(); C.restore(); } C.fillStyle = rim; C.beginPath(); C.arc(0, 0, R * .17, 0, 7); C.fill(); C.fillStyle = '#2a2c2e'; C.beginPath(); C.arc(0, 0, R * .08, 0, 7); C.fill(); M.fillStyle = '#020'; M.beginPath(); M.arc(0, 0, R * .74, 0, 7); M.fill(); for (const c of two) c.restore(); }
  // the lettering of the delivery van: the side of it, and one for a back door. White on the paint of the van
  if (uk) for (const [x, y, w, h, big] of [[8, 1708, 1330, 332, 1], [1360, 1708, 680, 250, 0]]) { C.fillStyle = '#fff'; M.fillStyle = '#f00'; for (const c of two) { c.fillRect(x - 6, y - 6, w + 12, h + 12); c.save(); c.translate(x, y); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; } M.fillStyle = '#000';
    const ink = (t, X, Y, font, col, wide) => { for (const c of two) { c.font = font; c.fillStyle = c === M ? '#000' : col; c.fillText(t, X, Y, wide); } }, F = '"Overpass", "Trebuchet MS", Arial, sans-serif'; if (big) { ink('AMAZING', 20, 200, '900 230px ' + F, '#f3f5f6', 1290); ink('Left it with next door', 24, 300, 'italic 700 84px ' + F, '#ffd34a', 1000); } else { ink('AMAZING', 20, 130, '900 140px ' + F, '#f3f5f6', 640); ink('Probably behind the bin', 24, 215, 'italic 700 58px ' + F, '#ffd34a', 640); }
    // a parcel with a ribbon, in a hurry
    if (big) for (const c of two) { const m = c === M; c.translate(1150, 222); c.rotate(-.12); c.fillStyle = m ? '#000' : '#c98d4b'; c.fillRect(0, 0, 120, 92); c.fillStyle = m ? '#000' : '#ffd34a'; c.fillRect(48, 0, 22, 92); for (let k = 0; k < 3; k++) c.fillRect(-74 + k * 8, 14 + k * 28, 56 - k * 8, 9); } for (const c of two) c.restore(); }
  return two.map(x => { const t = new THREE.CanvasTexture(x.canvas); t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; });
}

const VS = `in float kind; in vec4 iPos; in vec4 iTurn; in vec4 iCol; out vec3 vP; out vec3 vN; out vec3 vL; out vec3 vM; out vec2 vU; flat out float vK; flat out vec4 vC; flat out float vR;
void main(){ vec3 p=position; p.y+=iTurn.z*p.x; vec2 f=iTurn.xy; vP=iPos.xyz+vec3(f.x*p.x-f.y*p.z,p.y,f.y*p.x+f.x*p.z); vec3 n=normal; vN=vec3(f.x*n.x-f.y*n.z,n.y,f.y*n.x+f.x*n.z); vL=position; vM=normal; vU=uv; vK=kind; if(kind>.5&&kind<1.5){ float a=iTurn.w,k=cos(a),s=sin(a); vec2 q=uv-.5; vU=vec2(k*q.x-s*q.y,s*q.x+k*q.y)+.5; } vC=iCol; vR=iPos.w; gl_Position=projectionMatrix*toEye(vP); }`;
const FS = COMMON + SHADOW + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vL; in vec3 vM; in vec2 vU; flat in float vK; flat in vec4 vC; flat in float vR; uniform sampler2D uCol,uWhat; uniform vec4 uCar; // half the length, x and y of its block
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c; if(dot(n,v)<0.&&vK>1.5&&vK<3.5) n=-n; float d=distance(vP,uCam),r=.5,ao=mix(.45,1.,smoothstep(.12,.8,vL.y)); vec4 k=vec4(0.); vec2 q=vec2(-1.);
  if(vK<.5){ vec3 m=normalize(vM); vec2 u; if(abs(m.x)>.60) u=vec2(634.+(m.x>0.?0.:130.)+min(abs(vL.z)*${S}.,125.),246.-vL.y*${S}.); else if(m.y>.70) u=vec2(10.+(vL.x+uCar.x)*${S}.,365.-abs(vL.z)*${S}.); else u=vec2(10.+(vL.x+uCar.x)*${S}.,246.-vL.y*${S}.); q=(u+uCar.yz)/${PX}.; }
  else if(vK<1.5){ float w=floor(fract(vR*7.31)*4.); q=(vec2(1400.+w*162.+78.,${4 * BH + 90}.)+(vU-.5)*148.)/${PX}.; }
  else if(vK>6.5) q=vU; // lettering
  else if(vK>4.5){ float w=floor(fract(vR*3.17)*6.); q=(vec2(8.+w*230.,${4 * BH + 10}.+(vK>5.5?58.:0.))+vU*vec2(220.,48.))/${PX}.; }
  if(q.x>=0.){ vec2 g=vec2(length(fwidth(vL.xz)),fwidth(vL.y)); float lod=vK>6.5?max(0.,log2(length(fwidth(vU))*float(textureSize(uCol,0).x))-.7):max(0.,log2(max(1e-5,(vK<1.5?length(fwidth(vL)):length(fwidth(vU))*.3)*${S}.))-.6+float(textureSize(uCol,0).x<1500)*-1.); vec3 a=textureLod(uCol,q,lod).rgb,b=textureLod(uWhat,q,lod).rgb; a*=a; c=mix(a,vC.rgb*a,b.r); r=mix(mix(.55,.06,clamp(b.g*1.6,0.,1.)),.20,b.r); k.x=b.r; if(vK>6.5&&b.r>.62) discard;
    // road dirt low down and behind the wheels, dust on the glass
    float dirt=smoothstep(.75,.22,vL.y+.25*vnoise(vL.xz*3.+vR*40.))*(.25+.5*fract(vR*5.3))*step(vK,.5); c=mix(c,vec3(.10,.085,.065),dirt*.55); r=mix(r,.8,dirt*.7); }
  else if(vK<2.5){ c=vec3(.022); r=.75; } else if(vK<3.5){ c=vec3(.006); r=.95; ao*=.3; } else { c=vC.rgb; r=.22; k.x=1.; }
#if defined(SNOW)||defined(FROST)
  { float f=smoothstep(.80,.95,n.y)*step(.55,vL.y)*(.75+.35*vnoise(vL.xz*3.+vR*40.)); // on the roof and the bonnet
#ifdef SNOW
    c=mix(c,SNOW,min(f,1.)*.96);
#else
    f*=.55; c=mix(c,RIME,f);
#endif
    r=mix(r,.9,min(f*1.2,1.)); }
#endif
  float s=d<420.?castShadow(vP,n):1.; vec3 o=shade(c,n,v,r,0.,s,ao);
  // under the horizon the paint and the windows mirror the road, not the sky
  vec3 rf=reflect(-v,n); if(r<.4){ float dn=smoothstep(.06,-.12,rf.y),fr=.04+.96*pow(1.-clamp(dot(n,v),0.,1.),5.); o-=min(o*.8,skyLod(vec3(rf.x,abs(rf.y),rf.z),r*8.)*fr*dn*.75*ao); }
  outColor=vec4(haze(o,vP),1.); }`;
const DS = 'void main(){ outColor=vec4(1.); }';

// what people drive: mostly greys, black and white, some blue and red, now and then something brighter
export const PAINT = [[.035, .036, .040], [.012, .012, .014], [.62, .62, .60], [.30, .31, .32], [.10, .105, .115], [.055, .06, .068], [.020, .045, .13], [.035, .10, .27], [.30, .018, .016], [.012, .013, .015], [.55, .56, .55], [.20, .21, .22], [.045, .012, .016], [.62, .62, .60], [.03, .07, .05], [.42, .20, .02], [.34, .33, .28], [.10, .22, .30]];
let parked = [], keys = new Set();
// parks one. sd: a number from 0 to 1 that picks the car and its colour. The first argument is only there for those who build
export function car(_, x, z, fx, fz, y, slope, sd) { const k = Math.round(x * 5) + '_' + Math.round(z * 5); if (keys.has(k)) return; keys.add(k); const a = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, b = (a * 97.13 + sd * 3.7) % 1, l = Math.hypot(fx, fz) || 1; parked.push({ x, z, y, fx: fx / l, fz: fz / l, slope, t: b < .14 ? 0 : b < .33 ? 1 : b < .51 ? 2 : b < .60 ? 3 : b < .68 ? 4 : b < .82 ? 5 : b < .94 ? 6 : 7, c: PAINT[Math.floor((a * 31.7 + sd) % 1 * PAINT.length)], r: a }); }

// Everybody who can ride here keeps clear of them: roads is a list of lines of points [x, y, z], rounds and corners are [x, z, radius]
export class Cars {
  constructor(world) {
    parked = []; keys = new Set(); this.w = world; this.group = new THREE.Group(); this.group.userData.cast = true; world.scene.add(this.group); const low = world.q.level === 0; this.far = low ? 170 : 420; this.near = low ? 0 : 48; this.cells = new Map(); this.spots = []; this.n = 0;
    const [a, b] = drawing(low || world.q.level < 2 && (window.devicePixelRatio || 1) < 1.5 && innerWidth < 900, !!world.route.place.left), dm = mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: DS });
    this.sets = (world.route.place.left ? TYPES : TYPES.filter(t => !t.livery)).map((t, i) => [true, false].map(fine => { const g0 = build(t, fine && !low), g = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const MAX = fine ? 24 : 80; for (const k of ['iPos', 'iTurn', 'iCol']) { const q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); } g.instanceCount = 0; const m = this.mats?.[i] || ((this.mats ||= [])[i] = mat({ side: THREE.DoubleSide, uniforms: { uCol: { value: a }, uWhat: { value: b }, uCar: { value: new THREE.Vector4(t.L / 2, ((t.like ?? i) % 2) * BW, ((t.like ?? i) >> 1) * BH, 0) } }, vertexShader: VS, fragmentShader: FS })), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.userData.depth = dm; this.group.add(o); return { o, g, MAX }; }));
    for (const r of world.routes) this.keep([r.p], (r.rounds || []).filter(o => o.c).map(o => [o.c.x, o.c.z, o.r + 6]));
  }
  keep(roads, spots = []) { for (const L of roads) for (const p of L) { const k = Math.floor(p[0] / 8) * 65536 + Math.floor(p[2] / 8); if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(p); } this.spots.push(...spots); for (const c of parked) c.ok = undefined; this.n = 0; }
  // room: how far the nearest line somebody rides is from the outline of the car; the group and those who come the other way use 2.4 m of it
  free(c) { const t = TYPES[c.t], X = Math.floor(c.x / 8), Z = Math.floor(c.z / 8); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) for (const p of this.cells.get((X + u) * 65536 + Z + v) || []) { const dx = p[0] - c.x, dz = p[2] - c.z, a = Math.max(0, Math.abs(dx * c.fx + dz * c.fz) - t.L / 2), b = Math.max(0, Math.abs(dz * c.fx - dx * c.fz) - t.W / 2 - .1); if (a * a + b * b < 2.95 * 2.95) return false; } for (const [x, z, r] of this.spots) if (Math.hypot(c.x - x, c.z - z) < r + 2) return false; return true; }
  shown() { return this.sets.map((q, t) => q.some(s => s.o.visible) ? t : -1).filter(t => t >= 0); } // the shapes that are being drawn anyway
  update(p) { this.park(p); this.drive(p); }
  drive(p) { // behind the parked ones in the same lists
    const M = this.movers || []; if (!M.length && !this.moved) return; this.moved = M.length; const at = this.base.map(a => [...a]);
    for (const c of M) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d > this.far * 1.25) continue; const k = d < this.near && at[c.t][0] < this.sets[c.t][0].MAX ? 0 : 1, s = this.sets[c.t][k], i = at[c.t][k]; if (i >= s.MAX) continue; at[c.t][k]++; const A = s.g.attributes; A.iPos.setXYZW(i, c.x, c.y, c.z, c.r); A.iTurn.setXYZW(i, c.fx, c.fz, c.slope, c.roll % 6.28319); A.iCol.setXYZW(i, ...c.c, 0); s.moved = 1; }
    this.sets.forEach((q, t) => q.forEach((s, k) => { if (!s.moved) return; s.moved = at[t][k] > this.base[t][k]; s.g.instanceCount = at[t][k]; s.o.visible = at[t][k] > 0; for (const a of ['iPos', 'iTurn', 'iCol']) s.g.attributes[a].needsUpdate = true; }));
  }
  park(p) {
    if (this.n-- > 0 && this.had === parked.length) return; this.n = 20; this.had = parked.length; const at = this.sets.map(() => [0, 0]), show = [];
    for (const c of parked) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < this.far && (c.ok ??= this.free(c))) show.push([d, c]); } show.sort((a, b) => a[0] - b[0]);
    for (const [d, c] of show) { let k = d < this.near ? 0 : 1; if (!k && at[c.t][0] >= this.sets[c.t][0].MAX) k = 1; const s = this.sets[c.t][k], i = at[c.t][k]; if (i >= s.MAX) continue; at[c.t][k]++; s.g.attributes.iPos.setXYZW(i, c.x, c.y, c.z, c.r); s.g.attributes.iTurn.setXYZW(i, c.fx, c.fz, c.slope, 0); s.g.attributes.iCol.setXYZW(i, ...(c.t === 7 && c.r < .7 ? [.62, .62, .60] : c.c), 0); }
    this.base = at; this.sets.forEach((q, t) => q.forEach((s, k) => { s.g.instanceCount = at[t][k]; s.o.visible = at[t][k] > 0; for (const a of ['iPos', 'iTurn', 'iCol']) s.g.attributes[a].needsUpdate = true; }));
  }
}
export const all = () => parked;
