// The corner of Broughton where every club ride meets: the Co-op and its car park, the bridge over Moor Beck on Appleby
// Lane, and the mini roundabout at the end of the High Street. Plans and places come from the open map; the look of the
// shop front, the bays and the parked cars are made up to fit.
import * as THREE from './lib/three.module.min.js';

const SIGN = '#00566f', FONT = '"Overpass", "Arial Narrow", Arial, sans-serif';
// the shop front as a frame of its own: u along the front from its north corner, v out into the car park
const O = [-143.95, -3052.85], AN = .971, T = [Math.cos(AN), Math.sin(AN)], N = [-T[1], T[0]], P = (u, v) => [O[0] + T[0] * u + N[0] * v, O[1] + T[1] * u + N[1] * v];
const PARK = [[-165, -3045], [-150, -3017], [-136, -3022], [-122, -3023], [-121, -3018], [-122, -3014], [-118, -3009], [-104, -3016], [-105, -3025], [-111, -3033], [-118, -3029], [-121, -3034], [-128, -3030], [-144, -3053]];
const GATE = [[-160, -3035], [-164.6, -3029.5], [-161.1, -3021], [-156.6, -3010.5], [-149.5, -3017], [-155, -3036]];
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// before the houses are built: leave out what is made here
export function clearVillage(data) {
  const b = data.b.find(b => Math.hypot(b[3][0] + 128.9, b[3][1] + 3046) < 4); if (!b) return null;
  data.b = data.b.filter(q => q !== b); data.sh = (data.sh || []).filter(s => Math.hypot(s[0] + 136, s[1] + 3041) > 6);
  data.h.push([0, 1.25, 0, [-166, -3046.5, -161.6, -3038.5, -160.5, -3035]]); data.h.push([0, 1.1, 0, [-145.2, -3017.0, -136.5, -3020.4, -123.5, -3021.4]]);
  return b;
}

function sheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  const put = (X, Y, w, h, bg, draw) => { x.save(); x.translate(X, Y); x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(w, h); x.restore(); return { u0: X / 1024, u1: (X + w) / 1024, v0: Y / 512, v1: (Y + h) / 512 }; };
  const t = (s, px, X, Y, col = '#fff', wt = 700) => { x.fillStyle = col; x.font = `${wt} ${px}px ${FONT}`; x.fillText(s, X, Y); };
  const cells = {
    fascia: put(0, 0, 1024, 96, SIGN, (w, h) => { t('Co-op', 74, 150, h / 2 + 5); t('Broughton', 40, w - 150, h / 2 + 4, '#cfe6ec', 400); }),
    totem: put(0, 100, 200, 300, SIGN, w => { t('Co-op', 62, w / 2, 70); x.fillStyle = '#fff'; x.fillRect(0, 130, w, 170); t('Customer', 34, w / 2, 170, SIGN); t('car park', 34, w / 2, 208, SIGN); t('P', 60, w / 2, 262, SIGN); }),
    posterA: put(210, 100, 180, 260, '#f2f0e8', w => { x.fillStyle = '#c2410c'; x.fillRect(0, 0, w, 120); t('Fresh', 44, w / 2, 48); t('bread', 44, w / 2, 92); t('baked today', 26, w / 2, 170, '#333'); }),
    posterB: put(400, 100, 180, 260, '#eef4ea', w => { x.fillStyle = '#2f7d32'; x.fillRect(0, 0, w, 120); t('Local', 44, w / 2, 48); t('milk', 44, w / 2, 92); t('from the farm', 26, w / 2, 170, '#333'); }),
    keep: put(590, 100, 180, 180, '#1b57a6', (w, h) => { x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(w / 2, h / 2, 82, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(38, 100); x.lineTo(98, 40); x.lineTo(98, 76); x.lineTo(148, 76); x.lineTo(148, 124); x.lineTo(98, 124); x.lineTo(98, 160); x.closePath(); x.fill(); }),
    cash: put(780, 100, 120, 160, '#123', w => { t('Cash', 34, w / 2, 26); x.fillStyle = '#9fd0ff'; x.fillRect(24, 50, 72, 44); x.fillStyle = '#889'; x.fillRect(34, 106, 52, 36); }),
  };
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.anisotropy = 4; return { tex, cells };
}

export function makeVillage(world, kit, shop) {
  const { land, stream, route } = world, { Mesher, box, bx, post, car, walls, roof, rnd } = kit, H = (x, z) => land.height(x, z), white = [4, .05, 1, 1], steel = [4, .35, 1, 1], dark = [4, .35, 1, 1], tar = [5, .6, 1, 1], slab = [5, .3, 1, 1], kerb = [5, .9, 1, 1];
  const { tex, cells } = shop ? sheet() : {}, signs = shop && kit.boardMat(tex), floor = (x, z, y = .055) => [x, H(x, z) + y, z];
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

  // ---- the mini roundabout: a painted dome, arrows round it, broken lines where each road gives way
  if (!world.had.has('mini')) { let best = 1e9, k = 0, out = 1; const n = Math.min(300, route.n); for (const a of [0, route.n - n]) for (let i = a; i < a + n; i++) { const p = route.p[i], d = Math.hypot(p[0] + 140, p[2] + 2988); if (d < best) { best = d; k = i; out = a ? -1 : 1; } }
    const p = route.p[k], f = route.f[k], C = [p[0] - f[1] * 2.9 * out, p[2] + f[0] * 2.9 * out]; // on the outside of the bend into the High Street
    if (best < 12) world.had.add('mini'), stream.add({ x: C[0], z: C[1], r: 420, ground: 1, into: kit.solid, *make() {
      const M = new Mesher(4), y0 = Math.max(H(...C), route.p[k][1]) + .09, side = (a, b) => [p[0] - f[1] * a * out + f[0] * b, p[2] + f[0] * a * out + f[1] * b], ring = (r, a, y) => [C[0] + Math.cos(a) * r, y0 + y, C[1] + Math.sin(a) * r]; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, b = (i + 1) / 28 * 6.2832; M.quad(ring(1.3, a, .0), ring(1.3, b, .0), ring(.7, b, .07), ring(.7, a, .07), [0, 0], [1, 0], [1, 1], [0, 1], white); M.tri(ring(.7, a, .07), ring(.7, b, .07), [C[0], y0 + .1, C[1]], [0, 0], [1, 0], [.5, 1], white); }
      yield* lay(M, [side(2.2, -13), side(2.2, 13), side(7, 7), side(10, 2.5), side(10, -2.5), side(7, -7)], tar, .062);
      yield; return new THREE.Mesh(M.geo(), kit.hm); } }); }
}
