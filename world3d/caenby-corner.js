// Caenby Corner, where the A631 meets the A15: the old Moncks Arms hotel of 1936, long closed, and across the roundabout the petrol
// station with its shop and the coffee place beside it. Plans and places come from the open map and satellite outlines. The hotel is shaped
// after what stands there (seen from the yard; the sides towards the roundabout are made up to fit); signs, prices and cars are made up. No firm's own name: the coffee place has a joke one.
import * as THREE from './lib/three.module.min.js';
import { from, maker } from './broughton-village.js';

const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const frame = (X, Z, a) => ({ X, Z, x: Math.cos(a), z: Math.sin(a) });
// the forecourt: u along the canopy away from the shop, v towards the coffee place
const PUMPS = frame(1047.8, 16167.75, 1.784), COFFEE = frame(1007.3, 16158.9, 1.477);
const FORE = [[1032, 16181], [1040.5, 16138], [1052, 16132], [1064, 16127], [1065, 16140], [1063.4, 16158], [1060.6, 16170], [1055.5, 16181], [1050, 16190], [1043, 16194], [1031, 16191], [1025, 16186]];
const LOT = [[988, 16150], [1018, 16145.5], [1040, 16143], [1033, 16177], [1023, 16181], [1005, 16173], [989, 16161]];

// the hotel: u to the east, v to the south; its yard goes round the back
const HOTEL = frame(1093, 16250, -.045), YARD = [[1112, 16233], [1121, 16231], [1122, 16275], [1078, 16277.5], [1079, 16262.5], [1094, 16261], [1113, 16254]];

// before the houses are built: leave out what is made here
export function clearCorner(data, done) {
  const at = [[1047.8, 16167.8], [1051.4, 16151.2], [1007.3, 16158.9], [1049.7, 16137.1], [1096.7, 16258.4]], n = data.b.length, off = (x, z) => !at.some(p => Math.hypot(x - p[0], z - p[1]) < 2);
  data.b = data.b.filter(b => off(b[3][0], b[3][1])); if (data.b.length === n) return null;
  data.sh = (data.sh || []).filter(s => Math.hypot(s[0] - 1008, s[1] - 16166.7) > 6); data.g = (data.g || []).filter(g => !paved(g[0], g[1]));
  data.h = data.h.filter(h => !(h[3][0] > 1086 && h[3][0] < 1119 && h[3][1] > 16233 && h[3][1] < 16237)); // the grass before the hotel is open to the roundabout
  data.h = data.h.map(h => Math.hypot(h[3][0] - 942.8, h[3][1] - 16130.1) < 1 ? [...h.slice(0, 3), [942.8, 16130.1, 960.4, 16142.9, 974, 16153.4]] : h); // open grass between the coffee place and the road
  for (const b of data.b) if (Math.hypot(b[3][0] - 1029.6, b[3][1] - 16116.3) < 2) b[0] = 3; // the long low shed behind
  return done ? null : true;
}
const paved = (x, z) => inside(FORE, x, z) || inside(LOT, x, z) || inside(YARD, x, z) || x > 1081 && x < 1115 && z > 16239 && z < 16278;
// nothing grows here
export const onCorner = (x, z) => x > 980 && x < 1125 && z > 16120 && z < 16280 && paved(x, z);

function sheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; const S = '"Overpass", "Arial Narrow", Arial, sans-serif';
  const put = (X, Y, w, h, bg, draw) => { x.save(); x.translate(X, Y); x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(w, h); x.restore(); return { u0: (X + 1) / 1024, u1: (X + w - 1) / 1024, v0: (Y + 1) / 1024, v1: (Y + h - 1) / 1024 }; }, t = (s, px, X, Y, col, wt = 700) => { x.font = `${wt} ${px}px ${S}`; x.fillStyle = col; x.fillText(s, X, Y); };
  const NAVY = '#12305c', RED = '#b3202a', GREEN = '#0b5a3c';
  const cells = {
    canopy: put(0, 0, 760, 60, NAVY, (w, h) => t('CAENBY CORNER', 46, w / 2, h / 2 + 4, '#fff', 800)),
    shop: put(0, 66, 600, 64, NAVY, (w, h) => { t('SHOP', 50, 110, h / 2 + 4, '#fff', 800); t('Bread  ·  Milk  ·  Papers', 32, 390, h / 2 + 3, '#dbe5f2', 600); }),
    coffee: put(500, 520, 520, 90, GREEN, (w, h) => { x.letterSpacing = '5px'; t('STARBIKES', 74, w / 2 + 2, h / 2 + 6, '#fff', 800); x.letterSpacing = '0px'; }),
    lane: put(500, 620, 520, 90, GREEN, (w, h) => t('RIDE THROUGH', 58, w / 2, h / 2 + 5, '#fff', 800)),
    // the badge: a cup of coffee in a helmet, out on its bike, with a chainring for a border
    badge: put(0, 520, 480, 480, '#1d1f21', w => { const c = w / 2, W = '#fff', disc = (X, Y, q, col) => { x.fillStyle = col; x.beginPath(); x.arc(X, Y, q, 0, 7); x.fill(); }, line = (px, col, ...P) => { x.lineWidth = px; x.strokeStyle = col; x.lineCap = x.lineJoin = 'round'; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); };
      for (let i = 0; i < 30; i++) { const a = i / 30 * 6.2832; line(17, W, [c + Math.cos(a) * 212, c + Math.sin(a) * 212], [c + Math.cos(a) * 226, c + Math.sin(a) * 226]); } disc(c, c, 218, W); disc(c, c, 206, GREEN); disc(c, c, 146, W); disc(c, c, 138, GREEN);
      const round = (s, top) => { x.font = `800 44px ${S}`; x.fillStyle = W; const g = 5, L = [...s].map(k => x.measureText(k).width + g), all = L.reduce((a, b) => a + b); let u = -all / 2; [...s].forEach((k, i) => { const a = (u + L[i] / 2) / 174; x.save(); x.translate(c + Math.sin(a) * 174, c - (top ? 1 : -1) * Math.cos(a) * 174); x.rotate(top ? a : -a); x.fillText(k, 0, 3); x.restore(); u += L[i]; }); };
      round('STARBIKES', 1); round('COFFEE STOP', 0); for (const s of [-1, 1]) { x.fillStyle = W; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .62832 - 1.5708, q = i % 2 ? 7 : 17; x.lineTo(c + s * 175 + Math.cos(a) * q, c + Math.sin(a) * q); } x.fill(); }
      for (const X of [c - 62, c + 62]) { x.lineWidth = 9; x.strokeStyle = W; x.beginPath(); x.arc(X, c + 66, 38, 0, 7); x.stroke(); for (let i = 0; i < 4; i++) { const a = i * .785; line(2.5, W, [X - Math.cos(a) * 36, c + 66 - Math.sin(a) * 36], [X + Math.cos(a) * 36, c + 66 + Math.sin(a) * 36]); } }
      line(9, W, [c - 62, c + 66], [c - 30, c + 22], [c + 40, c + 22], [c + 2, c + 66], [c - 62, c + 66]); line(9, W, [c - 30, c + 22], [c + 2, c + 66]); line(9, W, [c + 62, c + 66], [c + 38, c + 6], [c + 58, c + 2]); // the bike
      x.fillStyle = W; x.beginPath(); x.moveTo(c - 54, c - 66); x.lineTo(c + 30, c - 66); x.quadraticCurveTo(c + 28, c + 4, c - 2, c + 12); x.lineTo(c - 24, c + 12); x.quadraticCurveTo(c - 52, c + 4, c - 54, c - 66); x.fill(); line(9, W, [c + 22, c - 34], [c + 48, c - 8], [c + 56, c]); line(9, W, [c - 10, c + 10], [c + 8, c + 40], [c + 2, c + 62]); // the cup, an arm to the bars and a leg
      disc(c - 8, c - 38, 5.5, GREEN); disc(c + 14, c - 38, 5.5, GREEN); x.lineWidth = 5; x.strokeStyle = GREEN; x.beginPath(); x.arc(c + 3, c - 26, 13, .3, 2.8); x.stroke();
      x.fillStyle = W; x.beginPath(); x.ellipse(c - 12, c - 72, 56, 42, 0, Math.PI, 0); x.fill(); for (const k of [-30, -10, 10]) line(6, GREEN, [c - 12 + k, c - 80], [c - 12 + k * 1.15 + 6, c - 98]); line(6, GREEN, [c - 66, c - 69], [c + 40, c - 69]); }),
    totem: put(0, 140, 220, 372, NAVY, (w, h) => { t('CAENBY', 38, w / 2, 32, '#fff', 800); t('CORNER', 40, w / 2, 70, '#fff', 800); x.fillStyle = '#fff'; x.fillRect(12, 98, w - 24, 196); [['Unleaded', '134.9'], ['Diesel', '141.9']].forEach(([a, b], i) => { const Y = 120 + i * 98; t(a, 26, w / 2, Y, NAVY, 600); x.fillStyle = '#0c0d10'; x.fillRect(30, Y + 16, w - 60, 54); t(b, 48, w / 2, Y + 46, '#ffb52e', 700); }); t('Shop · Air · Coffee', 20, w / 2, 320, '#fff', 600); t('OPEN', 28, w / 2, 350, '#fff', 800); }),
    pump: put(230, 140, 150, 300, '#e9e9e6', (w, h) => { x.fillStyle = NAVY; x.fillRect(0, 0, w, 46); t('1', 34, w / 2, 26, '#fff', 800); x.fillStyle = '#0c0d10'; x.fillRect(18, 58, w - 36, 66); t('00.00', 28, w / 2, 78, '#9fe08a'); t('00.00', 22, w / 2, 106, '#9fe08a'); x.fillStyle = '#1b7a3a'; x.fillRect(18, 140, 50, 44); x.fillStyle = '#17181a'; x.fillRect(82, 140, 50, 44); t('U', 30, 43, 164, '#fff'); t('D', 30, 107, 164, '#fff'); x.fillStyle = '#c9c9c4'; x.fillRect(0, 200, w, 100); }),
    poster: put(390, 140, 200, 280, '#f6f4ec', w => { x.fillStyle = RED; x.fillRect(0, 0, w, 150); t('Hot', 58, w / 2, 50, '#fff', 800); t('rolls', 58, w / 2, 108, '#fff', 800); t('till eleven', 32, w / 2, 200, '#333', 600); }),
    arms: put(820, 290, 190, 210, '#1f2a24', (w, h) => { x.strokeStyle = '#a99a72'; x.lineWidth = 5; x.strokeRect(8, 8, w - 16, h - 16); t('FREE HOUSE', 25, w / 2, 40, '#cfc3a0', 700); x.font = '700 40px Georgia, serif'; x.fillStyle = '#cfc3a0'; x.fillText('Moncks', w / 2, 96); x.fillText('Arms', w / 2, 140); t('HOTEL', 24, w / 2, 182, '#a99a72', 700); }),
    ev: put(925, 150, 90, 130, '#1d6f45', w => { t('EV', 46, w / 2, 44, '#fff', 800); t('CHARGE', 21, w / 2, 94, '#fff', 800); }),
    air: put(820, 150, 100, 130, NAVY, w => { t('AIR', 40, w / 2, 40, '#fff', 800); t('WATER', 26, w / 2, 90, '#fff', 800); }),
  };
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.anisotropy = 4; return { tex, cells };
}

export function makeCorner(world, kit, on) {
  if (!on || world.had.has('caenby')) return; world.had.add('caenby');
  const { land, stream } = world, { Mesher, bx, post, car, rnd } = kit, H = (x, z) => land.height(x, z), { tex, cells } = sheet(), signs = kit.boardMat(tex);
  const WHITE = [4, .05, 1, 1], NAVY = [4, .45, 1, 1], DARK = [4, .35, 1, 1], GREY = [4, .85, 1, 1], GLASS = [9, .8, 1, 0], KERB = [5, .9, 1, 1], TAR = [5, .6, 1, 1], SLAB = [5, .3, 1, 1], LAMP = [4, 3, 1, 1], WOOD = [11, .5, 0, 0], GREYTILE = [2, .0818, 0, 0], RED = [4, .25, 1, 1];
  const floor = (x, z, y = .05) => [x, H(x, z) + y, z], base = F => Math.max(...[[0, 0], [8, 6], [8, -6], [-8, 6], [-8, -6]].map(q => H(...from(F, ...q)))) + .08;
  // a picture on a wall: middle u, v of it in the frame, d the way it looks (0 along u, 1 along v, 2 and 3 the other way)
  const plate = (B, F, c, u, v, d, w, h, y) => { const a = [[1, 0], [0, 1], [-1, 0], [0, -1]][d], nx = F.x * a[0] - F.z * a[1], nz = F.z * a[0] + F.x * a[1], o = from(F, u, v), p = (s, y) => [o[0] + nz * s, y, o[1] - nx * s]; B.quad(p(-w / 2, y), p(w / 2, y), p(w / 2, y + h), p(-w / 2, y + h), [c.u0, c.v1], [c.u1, c.v1], [c.u1, c.v0], [c.u0, c.v0], [1, 0, 0, 0]); };
  const lay = function* (M, poly, e, y, step = 1.5) { const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]); let k = 0; for (let x = Math.floor(Math.min(...xs)); x < Math.max(...xs); x += step) for (let z = Math.floor(Math.min(...zs)); z < Math.max(...zs); z += step) { if (!inside(poly, x + step / 2, z + step / 2)) continue; M.quad(floor(x, z, y), floor(x + step, z, y), floor(x + step, z + step, y), floor(x, z + step, y), [x, z], [x + step, z], [x + step, z + step], [x, z + step], e); if (++k % 120 === 0) yield; } };
  // a roof that slopes up from all four sides, its ridge along the longer one
  const hip = (M, F, u0, u1, v0, v1, y, h) => { const P = (u, v, y) => { const p = from(F, u, v); return [p[0], y, p[1]]; }, U = u1 - u0 > v1 - v0, w = (U ? v1 - v0 : u1 - u0) / 2, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, a = U ? P(u0 + w, mv, y + h) : P(mu, v0 + w, y + h), b = U ? P(u1 - w, mv, y + h) : P(mu, v1 - w, y + h), L = Math.hypot(w, h), C = [P(u0, v0, y), P(u1, v0, y), P(u1, v1, y), P(u0, v1, y)], k = U ? [[a, b], null, [b, a], null] : [null, [a, b], null, [b, a]];
    for (let i = 0; i < 4; i++) { const p = C[i], q = C[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[2] - p[2]); if (k[i]) M.quad(p, q, k[i][1], k[i][0], [0, 0], [l, 0], [l - w, L], [w, L], GREYTILE); else M.tri(p, q, U === (i === 1) ? b : a, [0, 0], [l, 0], [l / 2, L], GREYTILE); } };
  const done = (M, B) => { const G = new THREE.Group(); G.add(new THREE.Mesh(M.geo(), kit.hm)); if (B && !B.empty) G.add(new THREE.Mesh(B.geo(), signs)); return G; };

  // ---- the ground, and cars that have stopped
  stream.add({ x: 1030, z: 16160, r: 700, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4); yield* lay(M, LOT, TAR, .045); yield* lay(M, FORE, TAR, .055);
    for (const [F, u, v, s, k] of [[PUMPS, 3.4, 5.9, 1, 1], [PUMPS, -5.4, 1.2, -1, 4], [PUMPS, 4.2, -6.2, -1, 7], [COFFEE, -4.5, -11.2, 1, 3], [COFFEE, -.4, -11.2, -1, 5], [COFFEE, 11.6, 3, 1, 2]]) { const p = from(F, u, v), q = F === PUMPS ? [F.x * s, F.z * s] : [-F.z * s, F.x * s]; car(M, p[0], p[1], q[0], q[1], H(...p) + .06, 0, rnd(k, 3)); }
    const B = new Mesher(4); for (const [x, z, a] of [[1027.4, 16184.5, .6], [1029.2, 16186.1, .6], [1052.6, 16134.6, 1.78], [1056.2, 16133.6, 1.78]]) { const A = frame(x, z, a), g = H(x, z); bx(M, A, -.36, .36, -.24, .24, g - .2, g + 1.95, WHITE); plate(B, A, cells.ev, 0, .26, 1, .6, .87, g + .95); plate(B, A, cells.ev, 0, -.26, 3, .6, .87, g + .95); }
    return done(M, B);
  } });

  // ---- the canopy over the pumps, and the shop at its end
  stream.add({ x: PUMPS.X, z: PUMPS.Z, r: 1700, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), B = new Mesher(4), F = PUMPS, y = base(F), b = (u0, u1, v0, v1, a, c, e) => bx(M, F, u0, u1, v0, v1, y + a, y + c, e), pl = (c, u, v, d, w, h, a) => plate(B, F, cells[c], u, v, d, w, h, y + a);
    b(-11.6, 11.6, -7.5, 7.5, 4.72, 4.95, WHITE); b(-11.8, 11.8, -7.7, 7.7, 4.95, 5.85, NAVY); b(-11.83, 11.83, -7.73, 7.73, 4.95, 5.07, RED); b(-11.5, 11.5, -7.4, 7.4, 5.85, 5.88, [4, .65, 1, 1]); for (const u of [-7, 0, 7]) for (const v of [-4.4, 0, 4.4]) b(u - .6, u + .6, v - .3, v + .3, 4.66, 4.73, LAMP);
    pl('canopy', 0, 7.75, 1, 9.6, .76, 5.07); pl('canopy', 0, -7.75, 3, 9.6, .76, 5.07); pl('canopy', 11.85, 0, 0, 9.6, .76, 5.07);
    for (const v of [-3.7, 3.7]) { b(-9.2, 9.2, v - .62, v + .62, -.5, .14, KERB); for (const u of [-8.1, 8.1]) { b(u - .16, u + .16, v - .16, v + .16, .1, 4.8, WHITE); b(u - .2, u + .2, v - .2, v + .2, .1, 1.1, NAVY); }
      for (const u of [-4.4, 1.6]) { b(u - .48, u + .48, v - .27, v + .27, .14, 2.02, GREY); b(u - .5, u + .5, v - .3, v + .3, 1.95, 2.1, NAVY); pl('pump', u, v + .285, 1, .88, 1.75, .18); pl('pump', u, v - .285, 3, .88, 1.75, .18); for (const s of [-1, 1]) for (const q of [-.56, .56]) b(u + q - .04, u + q + .04, v + s * .12 - .05, v + s * .12 + .05, .55, 1.55, DARK); b(u + 1.5, u + 1.85, v - .18, v + .18, .14, 1.0, DARK); } }
    yield;
    // the shop: glass along the front between white piers, its name along the edge of a grey hipped roof
    const s0 = -22.2, s1 = -11.9; b(s0, s1, -7.67, 7.67, -.9, .0, KERB); b(s0, s1 - .4, -7.67, 7.67, 0, 3.15, WHITE); b(s1 - .42, s1 - .2, -5.6, 7.2, .45, 2.75, GLASS); for (let v = -5.6; v <= 7.21; v += 1.6) b(s1 - .44, s1 - .12, v - .05, v + .05, 0, 2.8, DARK); b(s1 - .44, s1 - .1, -5.6, 7.2, 0, .45, NAVY); b(s1 - .44, s1 - .08, -1.0, 1.0, .02, 2.45, DARK); b(s1 - .1, s1 - .06, -.9, .9, .1, 2.35, GLASS);
    b(s0 - .2, s1 + .5, -7.9, 7.9, 3.15, 3.95, NAVY); hip(M, F, s0 - .2, s1 + .1, -7.9, 7.9, y + 3.95, 2.1); pl('shop', s1 + .53, 0, 0, 7.2, .72, 3.19); for (const v of [-4.8, 4, 5.6]) pl('poster', s1 - .17, v, 0, .9, 1.26, .9);
    b(s1 - .2, s1 + .5, -7.4, -6.1, .0, 1.5, GREY); b(s1 - .2, s1 + .4, 5.9, 7.3, .0, .9, WOOD); // the ice box, and logs by the door
    b(-28.4, -25.9, -5.2, 5.2, -.4, 1.9, WOOD); // the bin store behind
    { const p = from(F, 10.6, 9.4), g = H(...p), A = frame(p[0], p[1], 1.784); bx(M, A, -.3, .3, -.2, .2, g - .2, g + 1.5, GREY); plate(B, A, cells.air, 0, -.22, 3, .55, .7, g + .7); plate(B, A, cells.air, 0, .22, 1, .55, .7, g + .7); }
    return done(M, B);
  } });

  // ---- the prices, at the corner nearest the roundabout
  stream.add({ x: 1052.5, z: 16187, r: 900, ground: 1, into: kit.solid, *make() { const M = new Mesher(4), B = new Mesher(4), F = frame(1051.8, 16189.6, 2.75), y = H(F.X, F.Z); bx(M, F, -1.15, 1.15, -.16, .16, y - .4, y + 6.1, NAVY); plate(B, F, cells.totem, 0, .175, 1, 2.2, 3.72, y + 2.3); plate(B, F, cells.totem, 0, -.175, 3, 2.2, 3.72, y + 2.3); return done(M, B); } });

  // ---- the coffee place: boards under a grey hipped roof, a dark flat front with glass towards the road
  stream.add({ x: COFFEE.X, z: COFFEE.Z, r: 1500, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), B = new Mesher(4), F = COFFEE, y = base(F), b = (u0, u1, v0, v1, a, c, e) => bx(M, F, u0, u1, v0, v1, y + a, y + c, e), pl = (c, u, v, d, w, h, a) => plate(B, F, cells[c], u, v, d, w, h, y + a);
    b(-8.6, 8.6, -8.2, 8.2, -.8, .0, SLAB); b(-7.8, 7.8, -7.4, 7.4, 0, 3.3, [11, .25, 0, 0]); b(-8.1, 3, -7.75, 7.75, 3.2, 3.36, DARK); hip(M, F, -8.2, 3, -7.85, 7.85, y + 3.36, 2.3); b(2.6, 7.95, -7.6, 7.55, 3.05, 4.5, DARK);
    for (const [v0, v1] of [[-7.2, -1.5], [-.6, 5.8]]) { b(7.7, 7.99, v0, v1, .35, 2.95, GLASS); for (let v = v0; v <= v1 + .01; v += (v1 - v0) / 4) b(7.7, 8.04, v - .04, v + .04, .3, 3, DARK); } b(-6.8, 1.9, -7.64, -7.3, .35, 2.95, GLASS); for (let u = -6.8; u <= 1.91; u += 1.45) b(u - .04, u + .04, -7.68, -7.3, .3, 3, DARK);
    b(-6, -4, 7.3, 7.7, 1, 2.3, GLASS); b(-6.4, -3.6, 7.4, 8.9, 2.7, 2.85, DARK); // where the cars are served
    b(7.6, 8.02, -7.6, 7.55, 3.2, 3.32, [4, .55, 1, 1]); pl('coffee', 8.0, -1.4, 0, 5.6, .97, 3.43); pl('badge', 8.06, 5.3, 0, 2.3, 2.3, 2.75); pl('coffee', 5.5, -7.66, 3, 4.6, .8, 3.5); pl('badge', -2.6, -7.9, 3, 2.3, 2.3, 2.2); pl('badge', -7.83, 3.6, 2, 2.1, 2.1, .9); pl('coffee', 5.5, 7.6, 1, 4.6, .8, 3.5); pl('lane', -2, 7.43, 1, 2.6, .45, 2.3);
    { const q = from(F, 13.6, -6.5), g = H(...q), A = frame(q[0], q[1], 2.35); post(M, [q[0], 0, q[1]], g - .3, g + 3.55, .09, DARK); bx(M, A, -1.2, 1.2, -.08, .08, g + 3.5, g + 5.9, [4, .35, 1, 1]); plate(B, A, cells.badge, 0, .1, 1, 2.3, 2.3, g + 3.55); plate(B, A, cells.badge, 0, -.1, 3, 2.3, 2.3, g + 3.55); } // the sign on a post
    for (const [u, v] of [[10.6, -5.5], [10.6, -2.2]]) { const p = from(F, u, v), g = H(...p); post(M, [p[0], 0, p[1]], g - .1, g + .74, .04, DARK); const A = frame(p[0], p[1], .4); bx(M, A, -.6, .6, -.4, .4, g + .72, g + .77, WOOD); bx(M, A, -.6, .6, .65, .95, g + .4, g + .45, WOOD); bx(M, A, -.6, .6, -.95, -.65, g + .4, g + .45, WOOD); bx(M, A, -.05, .05, -.9, .9, g - .1, g + .42, DARK); }
    return done(M, B);
  } });

  // ---- the old hotel: cream render gone grey, red brick at the corners and round the bays, steep gables, tall chimneys; boards over half the windows
  stream.add({ x: 1100, z: 16258, r: 700, ground: 1, into: kit.solid, *make() { const M = new Mesher(4); yield* lay(M, YARD, [5, .55, 1, 1], .045); return done(M); } });
  stream.add({ x: HOTEL.X, z: HOTEL.Z, r: 1700, ground: 1, into: kit.solid, *make() {
    const M = new Mesher(4), B = new Mesher(4), F = HOTEL, y = H(...from(F, 8, 2)) + .55, { at, wall, face, block, sash } = maker(bx, M, F, y), LOW = -1.6, E = 5.7;
    const CREAM = [1, .2546], RENDER = [1, .2466], RED_ = [1, .07], BUFF = [1, .2228], TILE = [2, 2.06, 0, 0], FELT = [3, .2, 0, 0], BROWN = [4, .75, 1, 1], BOARD = [11, .62, 0, 0], IRON = [4, .97, 1, 1], flat = e => [e[0], e[1], 0, 0];
    const round_ = (u0, u1, v0, v1, e, top = E, skip = '') => { const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; c.forEach((p, i) => skip.includes('NESW'[i]) || wall(p, c[(i + 1) % 4], LOW, top, e)); };
    // a gable roof over a block: the ridge runs along u or v; the gable ends are filled, white boards under the tiles
    const gable = (u0, u1, v0, v1, along, h, e, ends = [1, 1], o = .35) => { const U = along === 'u', a0 = U ? u0 : v0, a1 = U ? u1 : v1, b0 = U ? v0 : u0, b1 = U ? v1 : u1, m = (b0 + b1) / 2, w = (b1 - b0) / 2, k = h / w, P = (a, b, y) => U ? [a, b, y] : [b, a, y], A0 = a0 - (ends[0] ? o : 0), A1 = a1 + (ends[1] ? o : 0), L = Math.hypot(1, k);
      for (const s of [-1, 1]) { const b = m + s * (w + o), q = [P(A0, b, E - o * k), P(A1, b, E - o * k), P(A1, m, E + h), P(A0, m, E + h)]; M.quad(...q.map(p => at(...p)), [A0, 0], [A1, 0], [A1, (w + o) * L], [A0, (w + o) * L], TILE); for (const [i, a] of [[0, A0], [1, A1]]) if (ends[i]) M.quad(at(...P(a, b, E - o * k - .24)), at(...P(a, m, E + h - .24)), at(...P(a, m, E + h + .04)), at(...P(a, b, E - o * k + .04)), [0, 0], [1, 0], [1, 1], [0, 1], WHITE); M.quad(at(...P(A0, b, E - o * k - .2)), at(...P(A1, b, E - o * k - .2)), at(...P(A1, b, E - o * k + .02)), at(...P(A0, b, E - o * k + .02)), [0, 0], [1, 0], [1, 1], [0, 1], DARK); }
      for (const [i, a] of [[0, a0], [1, a1]]) if (ends[i]) face([P(a, b0, E), P(a, b1, E), P(a, m, E + h)], flat(e), P(a, b0, 0), U ? [0, 1] : [1, 0], [0, 0, 1]); };
    // windows: brown frames, some of them boarded over
    const look = (a, b, t, w, y0, y1, shut) => { sash(a, b, t, w, y0, y1, w > 1.5 ? 3 : 2, 2, BROWN); if (shut) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], p = (s, y) => at(a[0] + d[0] * (t + s) + d[1] * .07, a[1] + d[1] * (t + s) - d[0] * .07, y); M.quad(p(-w / 2 + .03, y0 + .03), p(w / 2 - .03, y0 + .03), p(w / 2 - .03, y1 - .03), p(-w / 2 + .03, y1 - .03), [0, 0], [w, 0], [w, y1 - y0], [0, y1 - y0], BOARD); } };
    const brick = (u, v, y1 = E - .1) => block(u - .24, u + .24, v - .24, v + .24, LOW, y1, flat(RED_));
    // the long block along the A631, and the wing towards the A15
    round_(-9, 9, -8, 1, CREAM, E, 'S'); wall([9, 1], [2, 1], LOW, E, CREAM); gable(-9, 9, -8, 1, 'u', 3.7, CREAM);
    wall([-9, 9.4], [-9, 1], LOW, E, CREAM); wall([2, 9.4], [-9, 9.4], LOW, E, CREAM); wall([2, 1], [2, 9.4], LOW, E, CREAM); gable(-9, 2, -3.5, 9.4, 'v', 3.5, CREAM, [0, 1]);
    for (const [u, v] of [[9, -8], [9, 1], [-9, -8], [-9, 9.4], [2, 9.4]]) brick(u, v); yield;
    // bays two floors high towards both roads, brick between the windows, each under a small gable
    for (const [side, c] of [['n', -5.2], ['n', 5.2], ['w', 5.2]]) { const Q = side === 'n' ? (s, d) => [c + s, -8 - d] : (s, d) => [-9 - d, c - s], pts = [Q(-2.1, 0), Q(-1.3, 1), Q(1.3, 1), Q(2.1, 0)]; for (let i = 0; i < 3; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); wall(a, b, LOW, E + .5, RED_); for (const [y0, y1] of [[.7, 2.3], [3.55, 4.95]]) look(a, b, l / 2, l - .36, y0, y1, y0 < 1 || i === 1 && c > 5); }
      face([...pts.map(p => [...p, E + .5])], FELT, [0, 0, 0], [1, 0], [0, 1]); const t = [Q(-1.55, 1.25), Q(1.55, 1.25), Q(0, 1.25), Q(0, -2.6)], h = E + 2.1; face([[...Q(-1.3, 1), E + .5], [...Q(1.3, 1), E + .5], [...Q(0, 1), h - .12]], flat(CREAM), [...Q(-1.3, 1), 0], side === 'n' ? [1, 0] : [0, -1], [0, 0, 1]); for (const e of [0, 1]) { const s = e ? 1 : -1; M.quad(at(...t[e], E + .35), at(...Q(s * 1.55, -1.2), E + .35), at(...t[3], h), at(...t[2], h), [0, 0], [2.4, 0], [3.8, 2.3], [0, 2.3], TILE); M.quad(at(...t[e], E + .12), at(...t[2], h - .22), at(...t[2], h + .03), at(...t[e], E + .38), [0, 0], [1, 0], [1, 1], [0, 1], WHITE); } }
    yield;
    // the front door between the bays, boarded; the other windows
    const N0 = [-9, -8], N1 = [9, -8], W0 = [-9, 9.4], W1 = [-9, -8]; block(-1.5, 1.5, -9.3, -8, LOW, 0, KERB); block(-1.35, -.95, -9.1, -8, 0, 2.7, flat(RED_)); block(.95, 1.35, -9.1, -8, 0, 2.7, flat(RED_)); block(-1.6, 1.6, -9.35, -8, 2.7, 3, WHITE); block(-.9, .9, -8.1, -8, 0, 2.4, BOARD); look(N0, N1, 9, 1.5, 3.55, 4.95, 0);
    for (const t of [14.6, 11.4]) for (const [a, b, s] of [[.75, 2.25, t > 12], [3.55, 4.95, 0]]) look(W0, W1, t, 1.4, a, b, s); look([2, 9.4], W0, 3, 1.5, .75, 2.25, 1); look([2, 9.4], W0, 8, 1.5, .75, 2.25, 1); look([2, 9.4], W0, 3, 1.3, 3.55, 4.85, 0); look([2, 9.4], W0, 8, 1.3, 3.55, 4.85, 1);
    plate(B, F, cells.arms, 9.03, -3.5, 0, 1.25, 1.38, y + 6.35); plate(B, F, cells.arms, 2.05, -8.04, 3, 1.2, 1.33, y + 3.55);
    // the flat-roofed block behind, taller than the eaves, its edge dark
    round_(2, 9.6, 1, 6.6, RENDER, 6.3, 'NW'); wall([2, 6.6], [2, 1], E, 6.3, RENDER); wall([2, 1], [9.6, 1], E, 6.3, RENDER); block(1.9, 9.7, .95, 6.7, 6.3, 6.42, DARK); block(2, 9.6, 1, 6.6, 6.2, 6.32, FELT); brick(9.6, 6.6, 6.2);
    for (const [t, w, y0, y1, s] of [[1.5, 1.1, 1.0, 2.2, 1], [3.9, 1.7, .95, 2.5, 0], [1.6, 1.3, 3.9, 5.0, 0], [4, 1.5, 3.9, 5.0, 1], [4, .9, -.75, -.25, 1]]) look([9.6, 1], [9.6, 6.6], t, w, y0, y1, s);
    yield;
    // the low buff range to the south with its round end, under a dark roof
    const a0 = 9.6, a1 = 18.6, b0 = 6.6, b1 = 21.5, T = 2.75, arc = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; arc.push([(a0 + a1) / 2 + Math.cos(a) * 4.5, b1 + Math.sin(a) * 3.6]); }
    wall([a0, b0], [a1, b0], LOW, T, BUFF); wall([a1, b0], [a1, b1], LOW, T, BUFF); wall([a0, b1], [a0, b0], LOW, T, BUFF); for (let i = 0; i < 10; i++) wall(arc[i], arc[i + 1], LOW, T, BUFF);
    { const m = (a0 + a1) / 2, r = T + 2.1, o = .3, e0 = T - .12; face([[a1 + o, b0 - o, e0], [a1 + o, b1, e0], [m, b1, r], [m, b0 + 2.5, r]], TILE, [a1, b0, 0], [0, 1], [-1.1, 0]); face([[a0 - o, b0 - o, e0], [a0 - o, b1, e0], [m, b1, r], [m, b0 + 2.5, r]], TILE, [a0, b0, 0], [0, 1], [1.1, 0]); face([[a0 - o, b0 - o, e0], [a1 + o, b0 - o, e0], [m, b0 + 2.5, r]], TILE, [a0, b0, 0], [1, 0], [0, 1.3]); const X = p => [m + (p[0] - m) * 1.066, b1 + (p[1] - b1) * 1.08, e0]; for (let i = 0; i < 10; i++) face([X(arc[i]), X(arc[i + 1]), [m, b1, r]], TILE, [m, b1, 0], [Math.sin((i + .5) / 10 * 3.14), -Math.cos((i + .5) / 10 * 3.14)], [Math.cos((i + .5) / 10 * 3.14) * 1.1, Math.sin((i + .5) / 10 * 3.14) * 1.1]); }
    for (let i = 0; i < 6; i++) look([a1, b0], [a1, b1], 1.5 + i * 2.35, 1.15, 1.25, 2.2, i % 3 === 1); for (const i of [2, 4, 5, 7]) { const p = arc[i], q = arc[i + 1]; look(p, q, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, .95, 1.2, 2.2, i > 4); } look([a0, b0], [a1, b0], 6.6, 1.1, 1.25, 2.2, 0); brick(a1, b0, T); block(a0 + 1.4, a0 + 2.6, b0 - .08, b0, -.5, 1.75, RED_.concat(0, 0)); block(a0 + 1.5, a0 + 2.5, b0 - .1, b0, -.5, 1.65, BROWN);
    wall([2, 9.4], [2, 12.4], LOW, T, BUFF); wall([a0, 12.4], [2, 12.4], LOW, T, BUFF); wall([2, 12.4], [2, 9.4], LOW, T, BUFF); block(2, a0, 6.6, 12.4, T - .05, T + .08, FELT);
    yield;
    // chimneys: cream with a brick head and pots, and the short brick one on the flat roof
    for (const [u, v, h, e] of [[8.1, -6.6, 11, CREAM], [7.2, -7.4, 10.1, CREAM], [-1.5, -2.6, 10.6, CREAM], [-8, 3, 10.3, CREAM], [5, 5.9, 7.6, RED_]]) { block(u - .5, u + .5, v - .4, v + .4, 4, h, flat(e)); block(u - .58, u + .58, v - .48, v + .48, h - .1, h + .55, flat(RED_)); for (const s of [-.28, .28]) block(u + s - .12, u + s + .12, v - .12, v + .12, h + .55, h + .95, [4, .72, 1, 1]); }
    // the rusty fire escape up the east gable
    { const u = 9.15, top = 3.1, n = 15; block(u, u + 1.1, -.9, 1.5, top - .06, top, IRON); for (let i = 0; i < n; i++) { const v = -.9 - (i + 1) * .27, h = top - (i + 1) * .22; block(u, u + 1, v, v + .25, h - .04, h, IRON); if (i % 2 === 0) for (const s of [0, 1]) block(u + s - .02, u + s + .02, v + .1, v + .14, h, h + .95, IRON); } for (const s of [0, 1]) { const q = (v, h) => at(u + s, v, h); M.quad(q(-5, -.35), q(-.9, top - .3), q(-.9, top), q(-5, -.05), [0, 0], [1, 0], [1, 1], [0, 1], IRON); M.quad(q(-5, .7), q(-.9, top + .93), q(-.9, top + 1), q(-5, .77), [0, 0], [1, 0], [1, 1], [0, 1], IRON); } for (let v = -.9; v < 1.6; v += .4) block(u + 1.06, u + 1.1, v, v + .03, top, top + 1, IRON); block(u + 1.05, u + 1.11, -.9, 1.5, top + .95, top + 1, IRON); for (const v of [-.8, 1.4]) block(u + 1, u + 1.1, v, v + .1, LOW, top, IRON); block(u - .17, u - .1, .1, .95, top, top + 2, BROWN); block(u + .1, u + 1.9, -6.6, -6.5, LOW, LOW + .1, IRON); }
    return done(M, B);
  } });
}
