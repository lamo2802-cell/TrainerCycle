// The middle of Broughton, where every club ride meets: the Co-op and its car park, the mini roundabout with the Dog and
// Rat, and St Mary's up the High Street with its hedge, clock pillar and white cottage. Plans and places come from the open
// map; the buildings are shaped after what stands there; bays, parked cars and the smaller things are made up to fit.
import * as THREE from './lib/three.module.min.js';

const SIGN = '#00566f', FONT = '"Overpass", "Arial Narrow", Arial, sans-serif';
// the shop front as a frame of its own: u along the front from its north corner, v out into the car park
const O = [-143.95, -3052.85], AN = .971, T = [Math.cos(AN), Math.sin(AN)], N = [-T[1], T[0]], P = (u, v) => [O[0] + T[0] * u + N[0] * v, O[1] + T[1] * u + N[1] * v];
const PARK = [[-165, -3045], [-150, -3017], [-136, -3022], [-122, -3023], [-121, -3018], [-122, -3014], [-118, -3009], [-104, -3016], [-105, -3025], [-111, -3033], [-118, -3029], [-121, -3034], [-128, -3030], [-144, -3053]];
const GATE = [[-160, -3035], [-164.6, -3029.5], [-161.1, -3021], [-156.6, -3010.5], [-149.5, -3017], [-155, -3036]];
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// the mini roundabout: where the three roads meet, how far out this file makes the kerbs, and Ermine Street's line
const NODE = [-139.68, -2987.53], REACH = 15, ERMINE = [NODE, [-147.5, -2982.4], [-153.9, -2980.7], [-177.5, -2975.8]];
export const corner = (x, z, r = REACH) => Math.hypot(x - NODE[0], z - NODE[1]) < r;
// the Dog and Rat, u along its front from the Appleby Lane end, v to the back
const PUB = { X: -135.88, Z: -3002.97, x: Math.cos(.8805), z: Math.sin(.8805), m: -1 }, PLAN = [[-5.7, 17.5], [-5.7, 6.3], [-4.15, 1.83], [0, 0], [22.6, 0], [22.6, 17.5]], from = (F, u, v) => { v *= F.m || 1; return [F.X + F.x * u - F.z * v, F.Z + F.z * u + F.x * v]; }; // m: -1 where v runs to the left of u
const CHURCH = { X: 156.1, Z: -2964.75, x: Math.cos(-.034), z: Math.sin(-.034) }, COTTAGE = { X: 193.2, Z: -2982.5, x: Math.cos(-.317), z: Math.sin(-.317) };
const FULL = [PLAN.map(p => from(PUB, ...p))];

// lines on the ground, as lists of [x, z]: how far apart, moved to the right (w > 0), cut into metres, and one led over into
// another: P comes in, Q goes out, and the kerb goes from r metres before they meet to r after on a curve
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
export const shift = (pts, w) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = dist(a, b) || 1, v = typeof w === 'number' ? w : w(i); return [p[0] - (b[1] - a[1]) / l * v, p[1] + (b[0] - a[0]) / l * v]; });
export const fine = pts => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const n = Math.max(1, Math.round(dist(pts[i], pts[i + 1]))); for (let k = 0; k < n; k++) o.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n]); } o.push(pts[pts.length - 1]); return o; };
export const join = (P, Q, r) => {
  let bi = 0, bj = 0, bd = 1e9; P.forEach((p, i) => Q.forEach((q, j) => { const d = dist(p, q); if (d < bd) { bd = d; bi = i; bj = j; } })); const X = [(P[bi][0] + Q[bj][0]) / 2, (P[bi][1] + Q[bj][1]) / 2]; let i = bi, j = bj; while (i > 0 && dist(P[i], X) < r) i--; while (j < Q.length - 1 && dist(Q[j], X) < r) j++;
  const o = P.slice(0, i); for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t; o.push([u * u * P[i][0] + 2 * u * t * X[0] + t * t * Q[j][0], u * u * P[i][1] + 2 * u * t * X[1] + t * t * Q[j][1]]); } return [...o, ...Q.slice(j + 1)]; };

// before the houses are built: leave out what is made here
export function clearVillage(data) {
  const take = (x, z, r = 4) => { const b = data.b.find(b => Math.hypot(b[3][0] - x, b[3][1] - z) < r); if (b) data.b = data.b.filter(q => q !== b); return b; }, front = (x, z, r = 6) => { data.sh = (data.sh || []).filter(s => Math.hypot(s[0] - x, s[1] - z) > r); };
  const made = { shop: take(-128.9, -3046), pub: take(-123.8, -3002), church: take(156.1, -2964.7), cottage: take(193.2, -2982.5, 2) };
  if (made.shop) { front(-136, -3041); data.h.push([0, 1.25, 0, [-166, -3046.5, -161.6, -3038.5, -160.5, -3035]]); data.h.push([0, 1.1, 0, [-145.2, -3017.0, -136.5, -3020.4, -123.5, -3021.4]]); }
  if (made.pub) front(-130.55, -2996.43);
  // the clipped hedge at the churchyard corner that closes the view up the High Street, with a taller, darker one behind
  if (made.church) for (const [h, c] of [[1.9, [125.6, -2971.6, 131.2, -2961.4]], [1.9, [126.5, -2971.4, 132, -2961.2]], [3.1, [129.6, -2969.6, 134.4, -2960.2, 142.2, -2943.5]]]) data.h.push([0, h, 0, c]);
  return made;
}
// nothing grows here
export const built = (x, z) => corner(x, z, 8) || FULL.some(p => inside(p, x, z)) || inside(PARK, x, z) || Math.abs(x - 153) < 16.5 && Math.abs(z + 2964.6) < 7.5;

function sheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  const put = (X, Y, w, h, bg, draw) => { x.save(); x.translate(X, Y); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } draw(w, h); x.restore(); return { u0: X / 1024, u1: (X + w) / 1024, v0: Y / 1024, v1: (Y + h) / 1024 }; };
  const t = (s, px, X, Y, col = '#fff', wt = 700) => { x.fillStyle = col; x.font = `${wt} ${px}px ${FONT}`; x.fillText(s, X, Y); };
  const cells = {
    fascia: put(0, 0, 1024, 96, SIGN, (w, h) => { t('Co-op', 74, 150, h / 2 + 5); t('Broughton', 40, w - 150, h / 2 + 4, '#cfe6ec', 400); }),
    totem: put(0, 100, 200, 300, SIGN, w => { t('Co-op', 62, w / 2, 70); x.fillStyle = '#fff'; x.fillRect(0, 130, w, 170); t('Customer', 34, w / 2, 170, SIGN); t('car park', 34, w / 2, 208, SIGN); t('P', 60, w / 2, 262, SIGN); }),
    posterA: put(210, 100, 180, 260, '#f2f0e8', w => { x.fillStyle = '#c2410c'; x.fillRect(0, 0, w, 120); t('Fresh', 44, w / 2, 48); t('bread', 44, w / 2, 92); t('baked today', 26, w / 2, 170, '#333'); }),
    posterB: put(400, 100, 180, 260, '#eef4ea', w => { x.fillStyle = '#2f7d32'; x.fillRect(0, 0, w, 120); t('Local', 44, w / 2, 48); t('milk', 44, w / 2, 92); t('from the farm', 26, w / 2, 170, '#333'); }),
    keep: put(590, 100, 180, 180, '#1b57a6', (w, h) => { x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(w / 2, h / 2, 82, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(38, 100); x.lineTo(98, 40); x.lineTo(98, 76); x.lineTo(148, 76); x.lineTo(148, 124); x.lineTo(98, 124); x.lineTo(98, 160); x.closePath(); x.fill(); }),
    mini: put(0, 520, 180, 180, null, (w, h) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(90, 90, 89, 0, 7); x.fill(); x.fillStyle = '#1b57a6'; x.beginPath(); x.arc(90, 90, 83, 0, 7); x.fill(); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 17; for (let i = 0; i < 3; i++) { const a = i * 2.0944 - .4, e = a + 1.25; x.beginPath(); x.arc(90, 90, 47, a, e); x.stroke(); const p = (r, t) => [90 + Math.cos(t) * r, 90 + Math.sin(t) * r]; x.beginPath(); x.moveTo(...p(27, e - .02)); x.lineTo(...p(67, e - .02)); x.lineTo(...p(47, e + .55)); x.fill(); } }),
    letters: put(200, 520, 620, 110, null, (w, h) => { x.fillStyle = '#242220'; x.font = '700 96px Georgia, "Times New Roman", serif'; x.textAlign = 'left'; x.fillText('DOG', 4, h / 2 + 6); x.textAlign = 'right'; x.fillText('RAT', w - 4, h / 2 + 6); x.textAlign = 'center'; x.font = 'italic 600 46px Georgia, "Times New Roman", serif'; x.fillText('and', w / 2 + 4, h / 2 + 10); }),
    board: put(200, 640, 200, 360, '#17181a', w => { x.fillStyle = '#ece6d6'; x.fillRect(12, 12, w - 24, 150); x.fillRect(12, 212, w - 24, 136); x.fillStyle = '#17181a'; // a dog sitting
      x.beginPath(); x.moveTo(72, 150); x.quadraticCurveTo(70, 108, 88, 84); x.lineTo(90, 58); x.quadraticCurveTo(92, 40, 108, 40); x.lineTo(128, 50); x.lineTo(127, 60); x.lineTo(112, 64); x.quadraticCurveTo(122, 96, 118, 150); x.lineTo(108, 150); x.lineTo(104, 122); x.lineTo(98, 150); x.closePath(); x.fill(); x.beginPath(); x.ellipse(86, 132, 22, 20, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(64, 146); x.quadraticCurveTo(48, 140, 46, 122); x.quadraticCurveTo(54, 136, 70, 136); x.fill(); x.fillStyle = '#17181a'; x.beginPath(); x.ellipse(94, 52, 6, 13, .3, 0, 7); x.fill();
      x.fillStyle = '#ece6d6'; x.font = '600 24px Georgia, serif'; x.fillText('DOG and RAT', w / 2, 188); x.fillStyle = '#4c4a46'; x.font = '600 20px Georgia, serif'; ['Good food', 'Cask ales', 'Garden', 'Car park'].forEach((l, i) => x.fillText(l, w / 2, 236 + i * 30)); }),
    clock: put(420, 640, 128, 128, '#5b5450', (w, h) => { x.fillStyle = '#f3f0e6'; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill(); x.strokeStyle = x.fillStyle = '#1b1b1b'; x.lineWidth = 3; x.stroke(); for (let i = 0; i < 12; i++) { x.save(); x.translate(64, 64); x.rotate(i * Math.PI / 6); x.fillRect(-2, -47, 4, i % 3 ? 8 : 13); x.restore(); } x.lineWidth = 6; x.beginPath(); x.moveTo(64, 64); x.lineTo(42, 50); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(26, 70); x.stroke(); }),
    cash: put(780, 100, 120, 160, '#123', w => { t('Cash', 34, w / 2, 26); x.fillStyle = '#9fd0ff'; x.fillRect(24, 50, 72, 44); x.fillStyle = '#889'; x.fillRect(34, 106, 52, 36); }),
  };
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.anisotropy = 4; return { tex, cells };
}

export function makeVillage(world, kit, made) {
  const { shop, pub, church, cottage } = made;
  const { land, stream, route } = world, { Mesher, box, bx, post, car, walls, roof, rnd } = kit, H = (x, z) => land.height(x, z), white = [4, .05, 1, 1], steel = [4, .35, 1, 1], dark = [4, .35, 1, 1], tar = [5, .6, 1, 1], slab = [5, .3, 1, 1], kerb = [5, .9, 1, 1];
  const { tex, cells } = shop || pub || church ? sheet() : {}, signs = tex && kit.boardMat(tex), floor = (x, z, y = .055) => [x, H(x, z) + y, z];
  const plate = (B, c, X, Z, nx, nz, w, h, y) => { const p = (u, v) => [X + nz * u, v, Z - nx * u]; B.quad(p(-w / 2, y), p(w / 2, y), p(w / 2, y + h), p(-w / 2, y + h), [c.u0, c.v1], [c.u1, c.v1], [c.u1, c.v0], [c.u0, c.v0], [0, 0, 0, 0]); };
  const line = (M, a, b, w = .1, y = .075) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 1.5)), sx = -(b[1] - a[1]) / l * w / 2, sz = (b[0] - a[0]) / l * w / 2; for (let i = 0; i < n; i++) { const p = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], q = [a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]; M.quad(floor(p[0] - sx, p[1] - sz, y), floor(p[0] + sx, p[1] + sz, y), floor(q[0] + sx, q[1] + sz, y), floor(q[0] - sx, q[1] - sz, y), [0, 0], [1, 0], [1, 1], [0, 1], white); } };
  // tarmac laid over any outline, cut into metre squares so that it follows the ground
  const lay = function* (M, poly, e, y, step = 1) { const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]); let k = 0; for (let x = Math.floor(Math.min(...xs)); x < Math.max(...xs); x += step) for (let z = Math.floor(Math.min(...zs)); z < Math.max(...zs); z += step) { if (!inside(poly, x + step / 2, z + step / 2)) continue; M.quad(floor(x, z, y), floor(x + step, z, y), floor(x + step, z + step, y), floor(x, z + step, y), [x, z], [x + step, z], [x + step, z + step], [x, z + step], e); if (++k % 120 === 0) yield; } };

  // ---- the car park
  if (shop) stream.add({ x: -140, z: -3032, r: 700, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4); yield* lay(M, PARK, tar, .05); yield* lay(M, GATE, tar, .045);
    const bays = [[-8, 12.5, 17.6, 22.4]]; for (const [u0, u1, v0, v1] of bays) for (let u = u0; u <= u1 + .01; u += 2.5) line(M, P(u, v0), P(u, v1));
    const south = [[-121, -3016.5], [-105, -3024]]; for (let i = 0; i < 6; i++) { const x = -117.4 + i * 2.35, z = -3010.6 - i * 1.18; line(M, [x, z], [x - 2.1, z - 4.2]); }
    // hatched strip and the path to the door
    for (let v = 3.4; v < 13; v += 1.1) line(M, P(15.2, v), P(18, v), .55);
    // footway in front of the shop
    for (let u = -.5; u < 27.5; u += 1) { const y = .17, a = P(u, .02), b = P(u + 1, .02), c = P(u + 1, 2.4), d = P(u, 2.4), f = (p, h) => floor(p[0], p[1], h); M.quad(f(a, y), f(b, y), f(c, y), f(d, y), [u, 0], [u + 1, 0], [u + 1, 2.4], [u, 2.4], slab); M.quad(f(d, -.1), f(c, -.1), f(c, y), f(d, y), [u, 0], [u + 1, 0], [u + 1, .2], [u, .2], kerb); }
    yield;
    // parked cars, nose in, with a few bays left empty
    [[-6.75, 1], [-4.25, 0], [-1.75, 1], [.75, 1], [3.25, 0], [5.75, 1], [8.25, 1], [10.75, 1]].forEach(([u, on], i) => { if (!on) return; const p = P(u, 20.1), s = i % 3 ? 1 : -1; car(M, p[0], p[1], N[0] * s, N[1] * s, H(p[0], p[1]) + .07, 0, rnd(u, 3)); });
    for (const i of [0, 1, 3, 4]) { const x = -117.4 + (i + .5) * 2.35 - 1.05, z = -3010.6 - (i + .5) * 1.18 - 2.1; car(M, x, z, -.447, -.894, H(x, z) + .07, 0, rnd(i, 8)); }
    return new THREE.Mesh(M.geo(), kit.hm);
  } });

  // ---- the shop
  if (shop) stream.add({ x: -129, z: -3046, r: 1500, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), B = new Mesher(4), G = new THREE.Group(), rs = shop[3], R = kit.rect(rs), W = rs.length > 5 ? kit.rect(rs.slice(5, 10)) : null, sd = .023, top = 9.2, y0 = Math.min(...[[0, 0], [28, 0], [0, -17], [28, -17]].map(p => H(...P(...p)))), base = H(...P(14, 1)) + .17;
    walls(M, R, y0 - .8, base + 5.3, base, sd, 1, 1); roof(M, R, base + 5.3, (top - 5.3) / (R.w / 2), .35, .2, 2, 1); if (W) { walls(M, W, y0 - .8, base + 3.2, base, sd, 1, 1); bx(M, W, -W.l / 2 - .15, W.l / 2 + .15, -W.w / 2 - .15, W.w / 2 + .15, base + 3.2, base + 3.45, [3, .2, 0, 0]); } yield;
    const F = { X: O[0], Z: O[1], x: T[0], z: T[1] }, f = (u0, u1, v0, v1, a, b, e) => bx(M, F, u0, u1, v0, v1, base + a, base + b, e), glass = [9, 0, 0, 0], frame = [4, .85, 1, 1];
    // glass all along the front in grey frames, sliding doors under a flat porch, the sign above
    f(3.5, 24.5, -.05, .22, 0, .45, [1, sd, 0, 0]); f(3.5, 24.5, -.05, .20, .45, 2.75, glass); for (let u = 3.5; u <= 24.6; u += 1.5) f(u - .04, u + .04, 0, .26, .45, 2.8, frame); for (const y of [.45, 2.1, 2.75]) f(3.5, 24.5, 0, .25, y - .035, y + .035, frame);
    f(14.4, 18.8, 0, 1.5, 2.85, 3.05, frame); for (const u of [14.5, 18.7]) f(u - .07, u + .07, 1.3, 1.44, -.05, 2.85, frame); f(15.1, 18.1, .05, .27, 0, 2.55, glass); for (const u of [15.1, 16.6, 18.1]) f(u - .05, u + .05, .05, .33, 0, 2.6, frame); f(15.1, 18.1, .05, .33, 2.5, 2.62, frame);
    f(3.2, 24.8, 0, .32, 3.12, 4.32, [4, .35, 1, 1]); { const p = P(14, .345); plate(B, cells.fascia, p[0], p[1], N[0], N[1], 12.4, 1.16, base + 3.14); }
    [[5.75, 'posterA'], [8.75, 'posterB'], [22.25, 'posterA']].forEach(([u, k]) => { const p = P(u, .22); plate(B, cells[k], p[0], p[1], N[0], N[1], .98, 1.4, base + .6); }); { const p = P(25.6, .2); plate(B, cells.cash, p[0], p[1], N[0], N[1], .75, 1.0, base + .8); }
    // small windows upstairs at the back office end, gutter and down pipes
    for (const u of [2.4, 25.8]) f(u - .05, u + .05, 0, .1, 0, 5.2, frame); f(-.2, 28.4, .28, .42, 5.05, 5.18, frame);
    // trolleys under a clear shelter, bins, bollards, and the hoops where the club leans its bikes
    for (const u of [.6, 2.9]) for (const v of [2.9, 5.1]) f(u - .04, u + .04, v - .04, v + .04, -.1, 2.15, steel); f(.4, 3.1, 2.7, 5.3, 2.15, 2.21, [9, 0, 0, 0]);
    for (let i = 0; i < 7; i++) { const v = 3.05 + i * .27; for (const u of [1.35, 1.85]) f(u - .015, u + .015, v, v + .02, .02, .95, frame); f(1.35, 1.85, v, v + .5, .42, .45, frame); f(1.33, 1.87, v - .02, v, .93, .98, [4, .25, 1, 1]); }
    for (const u of [12.6, 13.6, 19.8, 20.8, 21.8]) { f(u - .05, u + .05, 2.05, 2.15, -.1, .95, frame); } for (const u of [23.2, 24.2, 25.2, 26.2]) { f(u - .025, u + .025, .8, .85, 0, .8, steel); f(u - .025, u + .025, 1.55, 1.6, 0, .8, steel); f(u - .025, u + .025, .8, 1.6, .77, .82, steel); } f(11.4, 11.9, .3, .8, 0, 1.05, [4, .35, 1, 1]);
    yield;
    // lamp posts, and the board beside the way in
    for (const [u, v] of [[-9, 11], [13.6, 23.2]]) { const p = P(u, v), y = H(...p); post(M, [p[0], 0, p[1]], y - .3, y + 5.6, .06, steel); const L = { X: p[0], Z: p[1], x: -N[0], z: -N[1] }; bx(M, L, -.1, .8, -.12, .12, y + 5.55, y + 5.65, frame); }
    { const X = -148.2, Z = -3017.3, y = H(X, Z), nx = -.5, nz = Math.sqrt(.75); for (const s of [-.62, .62]) post(M, [X + nz * s, 0, Z - nx * s], y - .3, y + 3.05, .05, steel); for (const s of [1, -1]) plate(B, cells.totem, X + nx * .09 * s, Z + nz * .09 * s, nx * s, nz * s, 1.2, 1.8, y + 1.2); bx(M, { X, Z, x: nz, z: -nx }, -.64, .64, -.03, .03, y + 1.17, y + 3.03, [4, .35, 1, 1]); }
    G.add(new THREE.Mesh(M.geo(), kit.hm)); G.add(new THREE.Mesh(B.geo(), signs)); return G;
  } });

  // ---- the mini roundabout: kerbs and footways round the three corners, a painted dome with arrows, and the give way lines
  const K0 = route.p.length; let near = -1; if (!world.had.has('mini')) for (let i = 0; i < K0; i++) if (dist([route.p[i][0], route.p[i][2]], NODE) < 3.6) { near = i; break; }
  if (near >= 0) { let a = near, b = near; const xz = i => [route.p[i][0], route.p[i][2]]; while (a > 0 && corner(...xz(a))) a--; while (b < K0 - 1 && corner(...xz(b))) b++;
    if (b - a > 8) { world.had.add('mini'); const line3 = route.p.slice(a, b + 1).map(p => [p[0], p[2], p[1]]); if (line3[0][0] > line3[line3.length - 1][0]) line3.reverse(); junction(line3); } } // from Appleby Lane into the High Street
  function junction(L) {
    const C = [...route.place.minis[0]], HW = 3.2, EW = 2.9;
    // height of the road by a spot: the ride's own line where it runs, the land away from it
    const high = (x, z) => { let d = 1e9, y = 0; for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))), e = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (e < d) { d = e; y = p[2] + (q[2] - p[2]) * t; } } const f = Math.max(0, Math.min(1, (d - 5) / 4)), g = f * f * (3 - 2 * f), h = H(x, z); return Math.max(d > 3.6 ? h + .11 : -99, y * (1 - g) + h * g + (.037 + .056 * Math.max(0, 1 - d * d / 10.24) + .03 * Math.min(1, Math.max(0, Math.min(dist([x, z], L[0]), dist([x, z], L[L.length - 1])) - 3.4) / 3)) * (1 - g) + .14 * g); };
    // the edges of the three roads, each walked away from the middle, and the kerb line round between them
    const erm = fine(ERMINE).filter(p => dist(p, NODE) <= REACH + 1.4), pub = fine(shift(L, -HW)), far = fine(shift(L, HW)), e1 = fine(shift(erm, EW)), e2 = fine(shift(erm, -EW)); // e1: on the Appleby Lane side
    const north = join(far, e1, 6.5), south = join([...e2].reverse(), [...far].slice(Math.floor(far.length * .35)), 6.5), round = [pub, [...south].reverse(), [...north].reverse()].flatMap((c, i, all) => { const n = all[(i + 1) % 3][0]; return [...c, ...fine([c[c.length - 1], n]).slice(1, -1)]; }); // straight across the end of each road
    stream.add({ x: NODE[0], z: NODE[1], r: 520, ground: 1, into: kit.solid, *make() {
      const M = new Mesher(4), P = (p, y) => [p[0], high(p[0], p[1]) + y, p[1]];
      // one length of tarmac over the whole of it, in rings round the middle
      const o = NODE, n = round.length, R = 7; for (let i = 0; i < n; i++) { const p = round[i], q = round[(i + 1) % n]; for (let k = 0; k < R; k++) { const f = (s, t) => [o[0] + (s[0] - o[0]) * t, o[1] + (s[1] - o[1]) * t], a = f(p, k / R), b = f(q, k / R), c = f(q, (k + 1) / R), d = f(p, (k + 1) / R); M.quad(P(a, 0), P(b, 0), P(c, 0), P(d, 0), a, b, c, d, tar); } if (i % 24 === 0) yield; }
      // kerb and footway; s: the footway is on the left (-1) or right of the walk
      for (const [line, s, w] of [[pub, -1, 1.75], [north, 1, 1.6], [south, 1, 1.6]]) { const k1 = shift(line, s * .13), out = shift(line, s * w); for (const i of [0, line.length - 1]) M.quad(P(line[i], -.6), P(out[i], -.6), P(out[i], .13), P(line[i], .1), [0, 0], [w, 0], [w, .2], [0, .2], kerb); let v = 0; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], l = dist(a, b); if (l < .02) continue; const y = .1;
        M.quad(P(a, -.15), P(b, -.15), P(b, y), P(a, y), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); M.quad(P(a, y), P(b, y), P(k1[i + 1], y), P(k1[i], y), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); M.quad(P(k1[i], y), P(k1[i + 1], y), P(out[i + 1], y + .03), P(out[i], y + .03), k1[i], k1[i + 1], out[i + 1], out[i], tar); M.quad(P(out[i], y + .03), P(out[i + 1], y + .03), P(out[i + 1], -.7), P(out[i], -.7), [v, 0], [v + l, 0], [v + l, .2], [v, .2], kerb); v += l; } yield; }
      // paint
      const paint = (a, b, w, e = white) => { const l = dist(a, b), m = Math.max(1, Math.ceil(l / .9)), sx = -(b[1] - a[1]) / l * w / 2, sz = (b[0] - a[0]) / l * w / 2, f = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < m; i++) { const p = f(i / m), q = f((i + 1) / m); M.quad(P([p[0] - sx, p[1] - sz], .03), P([p[0] + sx, p[1] + sz], .03), P([q[0] + sx, q[1] + sz], .03), P([q[0] - sx, q[1] - sz], .03), [0, 0], [1, 0], [1, 1], [0, 1], e); } };
      const pol = (r, a, y = .03) => P([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r], y), y0 = high(...C), dome = (r, a, y) => [C[0] + Math.cos(a) * r, y0 + y, C[1] + Math.sin(a) * r];
      for (let i = 0; i < 36; i++) { const a = i / 36 * 6.28319, b = (i + 1) / 36 * 6.28319, r = C[2]; M.quad(pol(r, a), pol(r, b), dome(r * .7, b, .075), dome(r * .7, a, .075), [0, 0], [1, 0], [1, 1], [0, 1], white); M.tri(dome(r * .7, a, .075), dome(r * .7, b, .075), [C[0], y0 + .11, C[1]], [0, 0], [1, 0], [.5, 1], white); }
      // each road with its line, walked away from the middle: the give way line across the lane that comes in, the triangle and the middle line behind it
      const i0 = L.reduce((k, p, i) => dist(p, C) < dist(L[k], C) ? i : k, 0), arms = [L.slice(0, i0 + 1).reverse(), L.slice(i0), erm], heads = [];
      arms.forEach((A, k) => { const F = fine(A), w = k === 2 ? EW : HW, g = F.findIndex(p => dist(p, C) > (k === 2 ? 5.4 : 5)), p = F[g], q = F[Math.min(F.length - 1, g + 2)], l = dist(p, q), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], N = [-d[1], d[0]], at = (u, v) => [p[0] + d[0] * u + N[0] * v, p[1] + d[1] * u + N[1] * v]; heads.push([Math.atan2(p[1] - C[1], p[0] - C[0]), at, w]); // N: to the right walking out, so to the left of those who come in
        for (let v = .12; v < w - .35; v += .8) for (const u of [0, .32]) paint(at(u, v), at(u, Math.min(w - .15, v + .5)), .18);
        const t = [at(5, w / 2), at(2.2, w / 2 - .55), at(2.2, w / 2 + .55)]; for (let i = 0; i < 3; i++) paint(t[i], t[(i + 1) % 3], .16);
        for (let j = g; j < F.length - 3; j += 6) paint(F[j], F[j + 3], .1); });
      for (let k = 0; k < 3; k++) { const a = heads[k][0] + .35, r = 2.35, e = a + .8; for (let i = 0; i < 8; i++) { const p = a + (e - a) * i / 8, q = a + (e - a) * (i + 1) / 8; M.quad(pol(r - .09, p), pol(r + .09, p), pol(r + .09, q), pol(r - .09, q), [0, 0], [1, 0], [1, 1], [0, 1], white); } M.tri(pol(r - .32, e), pol(r + .32, e), pol(r, e + .36), [0, 0], [1, 0], [.5, 1], white); }
      { const y = shift(pub, .32); for (let i = 0; i < y.length - 1; i++) if (dist(y[i], y[i + 1]) > .05) paint(y[i], y[i + 1], .09, [4, .15, 1, 1]); }
      yield; const G = new THREE.Group();
      if (signs) { const B = new Mesher(4); for (const [, at, w] of heads) { const p = at(1.2, w + .75), q = at(2.2, w + .75), y = high(...p), nx = q[0] - p[0], nz = q[1] - p[1]; post(M, [p[0], 0, p[1]], y - .3, y + 2.75, .035, steel); plate(B, cells.mini, p[0] + nx * .05, p[1] + nz * .05, nx, nz, .62, .62, y + 2.12); } G.add(new THREE.Mesh(B.geo(), signs)); }
      G.add(new THREE.Mesh(M.geo(), kit.hm)); return G; } });
  }

  // ---- shared by the pub, the church and the cottage: F is a frame, u along and v across, heights above its floor
  const maker = (M, F, base) => { const at = (u, v, y) => { const p = from(F, u, v); return [p[0], base + y, p[1]]; }; return { at,
    wall: (a, b, y0, y1, e) => { const l = dist(a, b); M.quad(at(...a, y0), at(...b, y0), at(...b, y1), at(...a, y1), [0, y0], [l, y0], [l, y1], [0, y1], [...e.slice(0, 2), 0, 0]); },
    face: (pts, e, O, U, V) => { const uv = p => [(p[0] - O[0]) * U[0] + (p[1] - O[1]) * U[1], (p[0] - O[0]) * V[0] + (p[1] - O[1]) * V[1] + (p[2] - O[2]) * (V[2] || 0)]; for (let i = 1; i < pts.length - 1; i++) M.tri(at(...pts[0]), at(...pts[i]), at(...pts[i + 1]), uv(pts[0]), uv(pts[i]), uv(pts[i + 1]), e); }, // flat, any outline
    block: (u0, u1, v0, v1, y0, y1, e) => F.m ? bx(M, F, u0, u1, -v1, -v0, base + y0, base + y1, e) : bx(M, F, u0, u1, v0, v1, base + y0, base + y1, e),
    // a casement window in a wall from a to b (seen from the left of a -> b is outside): t along it, w wide, panes across and up
    sash: (a, b, t, w, y0, y1, nx = 2, ny = 3) => { const l = dist(a, b), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o = [d[1], -d[0]], p = (s, k, y) => at(a[0] + d[0] * (t + s) + o[0] * k, a[1] + d[1] * (t + s) + o[1] * k, y), q = (s0, s1, y0, y1, k, e) => M.quad(p(s0, k, y0), p(s1, k, y0), p(s1, k, y1), p(s0, k, y1), [0, 0], [1, 0], [1, 1], [0, 1], e); const h = w / 2; q(-h, h, y0, y1, .03, white); const bw = .035, W = (w - .1) / nx, Y = (y1 - y0 - .1) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) q(-h + .05 + W * i + bw / 2, -h + .05 + W * (i + 1) - bw / 2, y0 + .05 + Y * j + bw / 2, y0 + .05 + Y * (j + 1) - bw / 2, .045, [9, 0, 0, 0]); q(-h - .08, h + .08, y0 - .07, y0, .07, white); },
  }; };
  const cream = [1, .2546], brickE = [1, 2.05], red = [1, .07, 0, 0], tile = [2, 2.06, 0, 0], blk = [4, .35, 1, 1];

  // ---- the Dog and Rat: cream at the Appleby Lane end, brick in the middle under a wide cream gable, all under one big dark hipped roof
  if (pub) stream.add({ x: -126, z: -3000, r: 1500, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), B = new Mesher(4), base = H(...from(PUB, 18, -1)) + .12, { at, wall, face, block, sash } = maker(M, PUB, base), E = 2.75, low = -2.6;
    for (let i = 0; i < PLAN.length; i++) { const a = PLAN[i], b = PLAN[(i + 1) % PLAN.length], back = i === 5, side = i === 4; wall(a, b, low, -.35, brickE); wall(a, b, -.35, E, back || side ? brickE : cream); }
    // the roof, over the eaves
    { const o = .45, S = .77, ev = [[-6.15, 14.4], [-6.15, 6.15], [-4.5, 1.45], [-.1, -o], [23.05, -o], [23.05, 14.4]], y = E - .1, L = [1.4, 7, y + 7.45 * S], Q = [15.6, 7, y + 7.45 * S], e = i => [...ev[i], y];
      face([e(3), e(4), Q, L], tile, [0, -o, y], [1, 0], [0, 1.26]); face([e(4), e(5), Q], tile, [23, 0, y], [0, 1], [-1.4, 0]); face([e(5), e(0), L, Q], tile, [0, 14.4, y], [1, 0], [0, -1.26]); face([e(0), e(1), L], tile, [-6.1, 0, y], [0, 1], [1.25, 0]); face([e(1), e(2), L], tile, [-6.1, 6, y], [.34, -.94], [1.1, .5]); face([e(2), e(3), L], tile, [-4.5, 1.4, y], [.92, -.4], [.6, 1.1]);
      for (let i = 0; i < 6; i++) { const a = ev[i], b = ev[(i + 1) % 6]; M.quad(at(...a, y - .2), at(...b, y - .2), at(...b, y + .03), at(...a, y + .03), [0, 0], [1, 0], [1, 1], [0, 1], blk); }
      face([[-6.15, 14.4, y], [23.05, 14.4, y], [22.7, 17.6, y], [-5.8, 17.6, y]], [3, .2, 0, 0], [0, 0, 0], [1, 0], [0, 1]); face([[-6.15, 14.4, y], ...ev.slice(1, 5).map(p => [...p, y]), [23.05, 14.4, y]], [4, .05, 1, 1], [0, 0, 0], [1, 0], [0, 1]); }
    yield;
    // the middle: brick below, the cream gable with its clipped top above
    const g = -.55, G0 = [6.9, g], G1 = [17.1, g], y0 = 2.62, sl = .80, apex = y0 + 5.4 * sl, cut = 4.95, cu = (cut - y0) / sl; block(6.9, 17.1, g, .1, low, y0, [...brickE, 0, 0]);
    face([[6.9, g, y0], [17.1, g, y0], [17.4 - cu, g, cut], [6.6 + cu, g, cut]], [...cream, 0, 0], [6.9, g, 0], [1, 0], [0, 0, 1]);
    face([[6.45, g - .3, y0 - .12], [6.45 + cu + .1, g - .3, cut - .04], [12, 1.4, apex], [12, 5.6, apex], [6.45, .1, y0 - .1]], tile, [6.4, 0, 0], [0, 1], [1.28, 0]); face([[17.55, g - .3, y0 - .12], [17.55 - cu - .1, g - .3, cut - .04], [12, 1.4, apex], [12, 5.6, apex], [17.55, .1, y0 - .1]], tile, [17.6, 0, 0], [0, 1], [-1.28, 0]);
    face([[6.55 + cu, g - .35, cut - .06], [17.45 - cu, g - .35, cut - .06], [12, 1.4, apex]], tile, [12, g, 0], [1, 0], [0, 1.4]); block(6.5 + cu, 17.5 - cu, g - .42, g - .3, cut - .2, cut - .03, blk);
    for (const s of [-1, 1]) { const u = t => 12 + s * (5.55 - t * (cu + .1)), y = t => y0 - .12 + t * (cut - y0 + .08); M.quad(at(u(0), g - .31, y(0) - .16), at(u(1), g - .31, y(1) - .16), at(u(1), g - .31, y(1) + .03), at(u(0), g - .31, y(0) + .03), [0, 0], [1, 0], [1, 1], [0, 1], blk); }
    for (const u of [3.75, 6.45]) sash(G0, G1, u, 1.75, 3.62, 4.66, 4, 3);
    { const p = q => at(q[0], g - .06, q[1]), c = cells.letters; B.quad(p([9.4, 2.72]), p([14.6, 2.72]), p([14.6, 3.5]), p([9.4, 3.5]), [c.u0, c.v1], [c.u1, c.v1], [c.u1, c.v0], [c.u0, c.v0], [0, 0, 0, 0]); }
    for (const u of [2.1, 5.1, 8.1]) sash(G0, G1, u, 1.75, .85, 2.15, 4, 3);
    // the cream end: big casements round the corner, small ones along the front, the way in beside the gable
    sash(PLAN[2], PLAN[3], 2.3, 1.7, .75, 2.2, 4, 3); sash(PLAN[1], PLAN[2], 2.4, 1.7, .75, 2.2, 4, 3); sash(PLAN[0], PLAN[1], 8.7, 1.5, .75, 2.2, 4, 3); sash(PLAN[0], PLAN[1], 4.4, 1.5, .75, 2.2, 4, 3); for (const u of [1, 2.5, 3.9]) sash(PLAN[3], PLAN[4], u, .75, .95, 2.15, 2, 3);
    block(4.75, 6.9, -.06, 0, -.3, E - .1, [...brickE, 0, 0]); block(5.25, 6.3, -.1, 0, 0, 2.2, blk); block(5.15, 6.4, -.08, 0, 0, 2.3, white);
    // the far end: white between brick, black double doors
    sash(PLAN[3], PLAN[4], 17.95, 1.2, .5, 2.15, 3, 3); block(18.7, 20.5, -.09, 0, 0, 2.25, blk); block(19.58, 19.62, -.11, 0, 0, 2.25, [4, .65, 1, 1]); sash(PLAN[3], PLAN[4], 21.2, 1.2, .5, 2.15, 3, 3); block(21.95, 22.65, -.05, .02, low, E - .1, [...brickE, 0, 0]);
    for (const v of [3, 6.5]) sash(PLAN[4], PLAN[5], v, 1.4, .8, 2.1, 3, 3);
    // chimneys: the tall brick one behind the gable, and a paler one with four pots at the back
    block(17.2, 18.15, 6.3, 7.2, 5, 10.1, [...brickE, 0, 0]); block(17.1, 18.25, 6.2, 7.3, 9.6, 9.8, [...brickE, 0, 0]); for (const u of [17.45, 17.9]) block(u - .12, u + .12, 6.6, 6.85, 10.1, 10.45, [4, .72, 1, 1]);
    yield;
    // terrace and steps in front, and the cream garden wall with its red coping, stepping down with the road
    const gy = (u, v) => H(...from(PUB, u, v)) - base; for (let u = 7; u < 18; u++) for (let v = -4; v < 0; v++) M.quad(...[[u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1]].map(p => at(...p, Math.max(-.12, gy(...p) + .05))), [u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1], kerb);
    block(-1.5, 7, -1.7, 0, low, -.05, [...cream, 0, 0]); block(-1.5, 7, -1.7, -.02, -.05, .0, slab); for (let i = 0; i < 5; i++) block(-1.9 - i * .4, -1.5 - i * .4, -1.7, -.4, low, -.17 - i * .2, [5, .3, 0, 0]);
    const rail = (u0, u1, v0, v1, y0, y1) => { const l = Math.hypot(u1 - u0, v1 - v0), n = Math.round(l / .16), p = t => [u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, y0 + (y1 - y0) * t]; for (let i = 0; i <= n; i++) { const q = p(i / n), r = i % 9 ? .012 : .028; block(q[0] - r, q[0] + r, q[1] - r, q[1] + r, q[2], q[2] + .95, blk); } const a = p(0), b = p(1); for (const h of [.12, .95]) M.quad(at(a[0], a[1], a[2] + h - .03), at(b[0], b[1], b[2] + h - .03), at(b[0], b[1], b[2] + h + .02), at(a[0], a[1], a[2] + h + .02), [0, 0], [1, 0], [1, 1], [0, 1], blk); };
    rail(-1.4, 5, -1.62, -1.62, 0, 0); rail(-3.5, -1.5, -1.62, -1.62, -.95, -.05); yield;
    const walls4 = [[-7.6, -3.6], [-3.6, .4], [.4, 4.4], [4.4, 8.2], [8.2, 12], [12, 16.6]], vw = -4.35; walls4.forEach(([u0, u1], i) => { const top = Math.max(gy(u0, vw), gy(u1, vw)) + .62; block(u0, u1, vw - .12, vw + .12, low - .4, top, [...cream, 0, 0]); block(u0 - .02, u1 + .02, vw - .17, vw + .17, top, top + .09, red); block(u0 - .2, u0 + .2, vw - .2, vw + .2, low - .4, top + .22, [...cream, 0, 0]); if (i > 3) rail(u0 + .3, u1 - .1, vw, vw, top + .08, top + .08); });
    for (const v of [vw, -.6]) block(-7.8, -7.4, v - .2, v + .2, low - .4, gy(-7.6, v) + .85, [...cream, 0, 0]); block(-7.72, -7.48, vw, -.6, low - .4, gy(-7.6, -2) + .6, [...cream, 0, 0]);
    // picnic tables on the gravel, the tall board with the dog, the lamp
    for (const u of [9.3, 13.4]) { block(u - .8, u + .8, -2.75, -2.05, .58, .64, [11, .2, 0, 0]); for (const v of [-3.15, -1.65]) block(u - .8, u + .8, v - .13, v + .13, .28, .33, [11, .2, 0, 0]); for (const s of [-.6, .6]) block(u + s - .04, u + s + .04, -3.1, -1.7, -.12, .28, [11, .2, 0, 0]); for (const s of [-.6, .6]) for (const v of [-2.9, -1.9]) block(u + s - .04, u + s + .04, v - .04, v + .04, -.12, .58, [11, .2, 0, 0]); }
    { const u = 17.7, v = -3.9, p = from(PUB, u, v), y = H(...p), n = [.38, -.92]; for (const s of [-.78, .78]) post(M, [p[0] + n[1] * s, 0, p[1] - n[0] * s], y - .3, y + 3.75, .055, blk); for (const s of [1, -1]) plate(B, cells.board, p[0] + n[0] * .04 * s, p[1] + n[1] * .04 * s, n[0] * s, n[1] * s, 1.5, 2.7, y + 1.0); }
    { const p = from(PUB, 2.2, -5.0), y = H(...p); post(M, [p[0], 0, p[1]], y - .3, y + 5.6, .06, blk); bx(M, { X: p[0], Z: p[1], x: -PUB.z * -1, z: -PUB.x }, -.1, .75, -.11, .11, y + 5.55, y + 5.66, blk); }
    const G = new THREE.Group(); G.add(new THREE.Mesh(M.geo(), kit.hm)); G.add(new THREE.Mesh(B.geo(), signs)); return G;
  } });

  // ---- St Mary's: a square tower with the round Saxon stair against its west face, nave, chancel and lean-to aisles
  if (church) stream.add({ x: 156, z: -2965, r: 4200, ground: 0, into: kit.solid, *make() {
    const M = new Mesher(4), F = CHURCH, base = H(156, -2959) + .15, { at, wall, face, block } = maker(M, F, base), st = [7, .3, 0, 0], low = -2.5, lead = [2, .0828, 0, 0];
    // tower: 6.4 m square, 16.4 m to the parapet, drawn in at the string course
    const tw = -11.9 - 3.2 + 1.2, a = 3.2, T = 15.6; const T0 = { ...F }; const tb = (h, y0, y1, e = st) => block(tw - h, tw + h, -h, h, y0, y1, e); tb(a + .28, low, .9); tb(a + .06, .9, 10.1); tb(a + .13, 10.1, 10.32, [4, .65, 1, 1]); tb(a, 10.32, T); tb(a + .16, T, T + .24, [4, .65, 1, 1]);
    for (const [s, c] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { // on each face: a pointed belfry window with louvres, and the battlements
      const p = (t, k, y) => at(tw + (s ? s * k : t), s ? t : c * k, y), arch = (w, h0, h1, k, e) => { const q = [[-w, h0], [w, h0], [w, h1]]; for (let i = 1; i < 7; i++) { const x = 1 - i / 6 * 2; q.push([w * x, h1 + 1.45 * w * Math.sqrt(1 - Math.pow(Math.abs(x), 1.5))]); } for (let i = 1; i < q.length - 1; i++) M.tri(p(q[0][0], k, q[0][1]), p(q[i][0], k, q[i][1]), p(q[i + 1][0], k, q[i + 1][1]), [0, 0], [1, 0], [1, 1], e); };
      arch(.86, 11.0, 13.2, a + .02, [4, .65, 1, 1]); arch(.68, 11.12, 13.2, a + .035, [4, .35, 1, 1]); const bar = (x0, x1, y0, y1) => M.quad(p(x0, a + .06, y0), p(x1, a + .06, y0), p(x1, a + .06, y1), p(x0, a + .06, y1), [0, 0], [1, 0], [1, 1], [0, 1], [4, .65, 1, 1]); bar(-.05, .05, 11.12, 14.0); for (let y = 11.3; y < 13; y += .3) for (const x of [-.36, .36]) M.quad(p(x - .27, a + .05, y), p(x + .27, a + .05, y), p(x + .27, a + .05, y + .1), p(x - .27, a + .05, y + .1), [0, 0], [1, 0], [1, 1], [0, 1], [4, .75, 1, 1]);
      const w = (2 * a + .2) / 9; for (let i = 0; i < 9; i++) { const u = -a - .1 + w * i, h = i % 2 ? .55 : 1.15; const q = s ? [tw + s * a - .14, tw + s * a + .14, u, u + w] : [tw + u, tw + u + w, c * a - .14, c * a + .14]; block(...q, T + .24, T + h, st); if (i % 2 === 0) block(q[0] - .04, q[1] + .04, q[2] - .04, q[3] + .04, T + h, T + h + .1, [4, .65, 1, 1]); } } yield;
    for (const s of [-1, 1]) for (const c of [-1, 1]) for (const [du, dv, h] of [[0, 0, 3.0], [-s * .95, 0, 2.3], [0, -c * .95, 2.3]]) { const u = tw + s * a + du, v = c * a + dv, y = T + 1.0; block(u - .2, u + .2, v - .2, v + .2, T, y, st); for (let i = 0; i < 4; i++) { const r = .19 - i * .04, k = h - 1; block(u - r, u + r, v - r, v + r, y + k * i / 4, y + k * (i + 1) / 4, st); block(u - r - .07, u + r + .07, v - r - .07, v + r + .07, y + k * (i + .55) / 4, y + k * (i + .75) / 4, st); } }
    { const r = 1.55, cu = tw - a - r * .55, n = 22, h = 9.3, p = (t, q, y) => at(cu + Math.cos(t) * q, Math.sin(t) * q, y); for (let i = 0; i < n; i++) { const A = i / n * 6.28319, C = (i + 1) / n * 6.28319; M.quad(p(A, r, low), p(C, r, low), p(C, r, h), p(A, r, h), [A * r, low], [C * r, low], [C * r, h], [A * r, h], [7, .3, 0, 1]); M.tri(p(A, r + .28, h - .02), p(C, r + .28, h - .02), at(cu + .3, 0, h + 1.0), [A * r, 1], [C * r, 1], [A * r, 0], [4, .65, 1, 1]); M.quad(p(A, r + .28, h - .14), p(C, r + .28, h - .14), p(C, r + .28, h), p(A, r + .28, h), [0, 0], [1, 0], [1, 1], [0, 1], [4, .75, 1, 1]); } for (const y of [3.6, 6.9]) block(cu - r - .02, cu - r + .2, -.13, .13, y, y + .95, [4, .35, 1, 1]); } yield;
    // nave with its clerestory, aisles under lower roofs, chancel to the east, the porch
    const range = (u0, u1, v0, v1, h, t, win) => { const l = u1 - u0, w = v1 - v0, m = (v0 + v1) / 2, R = { X: at((u0 + u1) / 2, m, 0)[0], Z: at((u0 + u1) / 2, m, 0)[2], x: F.x, z: F.z, l, w }; walls(M, R, base + low, base + h, base, .2, win ? 7 : 7, 7); roof(M, R, base + h, t, .15, .0828, 2, 7); };
    range(-11.2, 3.2, -3.1, 3.1, 7.2, .42); range(3.2, 11.9, -2.9, 2.9, 5.3, .95);
    for (const s of [-1, 1]) { const o = s * 5.75, i = s * 3.1; for (const [p, q] of [[[-10.6, o], [3, o]], [[3, o], [3, i]], [[-10.6, o], [-10.6, i]]]) { const l = dist(p, q); M.quad(at(...p, low), at(...q, low), at(...q, 3.4), at(...p, 3.4), [0, low], [l, low], [l, 3.4], [0, 3.4], [7, .2, 3.4, l]); if (l < 5) M.tri(at(...p, 3.4), at(...q, 3.4), at(...q, 4.9), [0, 3.4], [l, 3.4], [l, 4.9], [7, .2, 0, 0]); } face([[-10.8, o + s * .2, 3.35], [3.2, o + s * .2, 3.35], [3.2, i, 4.95], [-10.8, i, 4.95]], lead, [0, o, 0], [1, 0], [0, 1.15]); }
    { const R = { X: at(-4.5, -7.1, 0)[0], Z: at(-4.5, -7.1, 0)[2], x: -F.z, z: F.x, l: 3, w: 3.2 }; walls(M, R, base + low, base + 2.5, base, .2228, 1, 1); roof(M, R, base + 2.5, .8, .15, .0828, 2, 7); }
    return new THREE.Mesh(M.geo(), kit.hm);
  } });
  if (church) stream.add({ x: 156, z: -2976, r: 700, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), B = new Mesher(4), wallTo = (c, h) => { let v = 0; for (let i = 0; i < c.length - 1; i++) { const l = dist(c[i], c[i + 1]), n = Math.ceil(l / 2), d = [(c[i + 1][0] - c[i][0]) / l, (c[i + 1][1] - c[i][1]) / l]; for (let k = 0; k < n; k++) { const f = t => [c[i][0] + d[0] * l * t, c[i][1] + d[1] * l * t], a = f(k / n), b = f((k + 1) / n), q = (p, s, y) => [p[0] - d[1] * s, H(...p) + y, p[1] + d[0] * s], e = [1, .2228, 0, 0], w = l / n; for (const s of [-.2, .2]) M.quad(q(a, s, -.5), q(b, s, -.5), q(b, s, h), q(a, s, h), [v, -.5], [v + w, -.5], [v + w, h], [v, h], e); M.quad(q(a, -.24, h), q(b, -.24, h), q(b, .24, h), q(a, .24, h), [v, 0], [v + w, 0], [v + w, .4], [v, .4], [4, .65, 1, 1]); v += w; } } };
    // the churchyard wall along the street, set back from the footway
    const edge = []; for (let x = 128; x <= 180; x += 4) { const t = (x - 105.5) / (185 - 105.5); edge.push([x + 1.5, -2974.48 - t * 22.4 + 5.6]); } wallTo(edge, .85); yield;
    // headstones among the grass, on both sides of the church and to the east of it
    for (let i = 0; i < 70; i++) { const x = 132 + rnd(i, 1) * 52, z = -2991 + rnd(i, 2) * 46; if (Math.abs(z + 2964.6) < 9.5 && x > 134 && x < 171 || !inside([[140, -2976], [181, -2988], [188, -2950], [192, -2932], [152, -2926], [146, -2944]], x, z) || dist([x, z], [COTTAGE.X, COTTAGE.Z]) < 16) continue; const y = H(x, z), w = .28 + rnd(i, 3) * .12, h = .65 + rnd(i, 4) * .5; bx(M, { X: x, Z: z, x: Math.cos(1.53 + rnd(i, 5) * .12), z: Math.sin(1.53 + rnd(i, 5) * .12) }, -w, w, -.06, .06, y - .2, y + h, [4, i % 3 ? .65 : .75, 1, 1]); }
    // the clock on its stone pillar, at the corner of Estate Avenue in front of the hedge
    { const X = 122.6, Z = -2971.6, y = H(X, Z), d = [Math.cos(-2.967), Math.sin(-2.967)], L = { X, Z, x: -d[1], z: d[0] }, b = (r, y0, y1, e) => bx(M, L, -r, r, -r, r, y + y0, y + y1, e); b(.62, -.4, .18, red); b(.42, .18, 3.0, [1, .2228, 0, 0]); b(.56, 3.0, 4.15, [4, .65, 1, 1]); b(.64, 4.15, 4.27, [4, .75, 1, 1]); for (const [nx, nz] of [d, [-d[0], -d[1]], [L.x, L.z], [-L.x, -L.z]]) plate(B, cells.clock, X + nx * .575, Z + nz * .575, nx, nz, .98, .98, y + 3.08); }
    // lychgate: stone cheeks, oak posts and a steep tiled roof over the path
    { const X = 183.6, Z = -2988.6, y = H(X, Z), R = { X, Z, x: Math.cos(1.29), z: Math.sin(1.29), l: 3.2, w: 3.0 }; for (const s of [-1, 1]) { bx(M, R, -1.5, 1.5, s * 1.25 - .2, s * 1.25 + .2, y - .4, y + .95, [1, .2228, 0, 0]); for (const u of [-1.35, 0, 1.35]) bx(M, R, u - .08, u + .08, s * 1.25 - .08, s * 1.25 + .08, y + .95, y + 2.25, [11, .1, 0, 0]); } roof(M, R, y + 2.25, 1.05, .3, 2.06, 2, 11); }
    const G = new THREE.Group(); G.add(new THREE.Mesh(M.geo(), kit.hm)); G.add(new THREE.Mesh(B.geo(), signs)); return G;
  } });

  // ---- the long white cottage by the lychgate
  if (cottage) stream.add({ x: COTTAGE.X, z: COTTAGE.Z, r: 1300, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), F = COTTAGE, l = 18.4, w = 5.6, base = Math.max(...[[-9, -3], [9, -3], [0, -3]].map(p => H(...from(F, ...p)))) + .05, { wall, block, sash } = maker(M, F, base), lime = [1, .2414], a = l / 2, b = w / 2, h = 4.5;
    for (const [p, q] of [[[-a, -b], [a, -b]], [[a, -b], [a, b]], [[a, b], [-a, b]], [[-a, b], [-a, -b]]]) wall(p, q, -1.5, h, lime); roof(M, { ...F, l, w }, base + h, .82, .2, .02, 2, 4);
    for (const t of [2.2, 6.4, 11.6, 16.2]) { sash([-a, -b], [a, -b], t, 1.0, 2.95, 3.95, 3, 3); if (t !== 11.6) sash([-a, -b], [a, -b], t, 1.1, .8, 2.0, 3, 3); sash([a, b], [-a, b], t, 1.0, .9, 2.0, 3, 3); } for (const u of [.1, 2.6]) block(u - .45, u + .45, -b - .05, -b, .02, 2.0, [4, .05, 1, 1]);
    for (const u of [-a + .5, .6, a - .5]) { block(u - .3, u + .3, -.42, .42, h + 1.6, h + 3.25, [...lime, 0, 0]); block(u - .11, u + .11, -.14, .14, h + 3.25, h + 3.55, [4, .72, 1, 1]); } yield;
    block(-a - .6, a - 2, -b - 4.4, -b - 4.05, -1.6, .55, [1, .2228, 0, 0]);
    return new THREE.Mesh(M.geo(), kit.hm);
  } });
}
