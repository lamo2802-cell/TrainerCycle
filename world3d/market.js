// Market stalls in the towns of Mallorca: a row under striped awnings on a paved strip beside the road, with fruit, flowers,
// baskets, cheese and sausages, and the blue cloth and pottery of the island; somebody behind each and a few who look and
// buy. The real markets are on one day of the week in the squares; here they stand where there is room, the same every time.
import * as THREE from './lib/three.module.min.js';
import { mode } from './glsl.js';
import { Mesher } from './stream.js';
import { C, block, tube } from './town.js';
import { sites, paving } from './cafe.js';

const IN = 5.05, DEEP = 3.1, O = [0, 0], GAP = 2.95, AWN = [[.50, .035, .03], [.045, .24, .11], [.58, .36, .04], [.04, .14, .36], [.05, .12, .30]];
const WOOD = C(.30, .20, .11), POLE = C(.42, .42, .42), WHITE = C(.64, .63, .59), STRAW = C(.44, .32, .15), DARK = C(.05, .045, .04);

// one stall around the middle of its front edge: +z goes away from the road, +x along it. low: fewer corners
function stall(kind, low) {
  const M = new Mesher(4), R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(kind * 977 + 31), a0 = C(...AWN[kind]), n = low ? 5 : 7, q = (a, b, c, d, e) => M.quad(a, b, c, d, O, O, O, O, e);
  // a dome, for a fruit, a loaf or a bunch of flowers
  const dome = (x, y, z, r, e, h = r, k = low ? 4 : 6) => { const t = R() * 6; for (let i = 0; i < k; i++) { const a = t + i / k * 6.2832, b = t + (i + 1) / k * 6.2832, A = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], B = [x + Math.cos(b) * r, y, z + Math.sin(b) * r], A1 = [x + Math.cos(a) * r * .68, y + h * .74, z + Math.sin(a) * r * .68], B1 = [x + Math.cos(b) * r * .68, y + h * .74, z + Math.sin(b) * r * .68]; if (low) M.tri([x, y + h, z], B, A, O, O, O, e); else { q(A, A1, B1, B, e); M.tri([x, y + h, z], B1, A1, O, O, O, e); } } };
  const disc = (x, y, z, r, e, k = 10) => { for (let i = 0; i < k; i++) { const a = i / k * 6.2832, b = (i + 1) / k * 6.2832; M.tri([x, y, z], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], O, O, O, e); } }, can = (x, y, z, r0, r1, h, e, k = low ? 6 : 10) => tube(M, [[x, y, z], [x, y + h, z]], [r0, r1], e, k);
  const top = z => .74 + z * .20; // the table rises towards the back
  for (const x of [-1.3, 1.3]) for (const z of [-.08, 1.95]) tube(M, [[x, 0, z], [x, z < 1 ? 2.34 : 2.30, z]], [.022, .022], POLE, 4);
  // the awning: stripes over a ridge, and a hem that hangs in front
  const Z = [[-.72, 2.12], [.62, 2.68], [2.08, 2.26]]; for (let i = 0; i < n * 2; i++) { const x0 = -1.46 + 2.92 * i / (n * 2), x1 = x0 + 2.92 / (n * 2), e = i & 1 ? WHITE : a0; for (let k = 0; k < 2; k++) q([x0, Z[k][1], Z[k][0]], [x1, Z[k][1], Z[k][0]], [x1, Z[k + 1][1], Z[k + 1][0]], [x0, Z[k + 1][1], Z[k + 1][0]], e); for (const [z, y] of [Z[0], Z[2]]) { q([x0, y, z], [x1, y, z], [x1, y - .17, z], [x0, y - .17, z], e); M.tri([x0, y - .17, z], [x1, y - .17, z], [(x0 + x1) / 2, y - .25, z], O, O, O, e); } }
  // the table, with a cloth down to the ground
  const skirt = C(...[[.10, .20, .09], [.50, .47, .38], [.46, .36, .20], [.56, .54, .47], [.07, .15, .34]][kind]), y0 = top(0), y1 = top(1.0); q([-1.2, y0, 0], [1.2, y0, 0], [1.2, y1, 1.0], [-1.2, y1, 1.0], skirt); q([-1.2, .05, -.01], [1.2, .05, -.01], [1.2, y0, 0], [-1.2, y0, 0], skirt); for (const x of [-1.2, 1.2]) q([x, .05, 0], [x, .05, 1], [x, y1, 1], [x, y0, 0], skirt);
  const tag = (x, z) => { if (low) return; const y = top(z) + .15; q([x - .05, y, z], [x + .05, y, z], [x + .05, y + .08, z + .02], [x - .05, y + .08, z + .02], WHITE); q([x - .03, y + .03, z - .002], [x + .03, y + .03, z - .002], [x + .03, y + .05, z + .003], [x - .03, y + .05, z + .003], DARK); };
  if (kind === 0) { // fruit and vegetables in crates
    const F = [[.62, .23, .015], [.60, .47, .03], [.46, .035, .02], [.10, .20, .025], [.055, .018, .06], [.58, .30, .06], [.42, .05, .03], [.24, .30, .04], [.33, .055, .045], [.52, .40, .18]];
    F.forEach((c, i) => { const x = -.94 + (i % 5) * .47, z = .24 + (i > 4 ? .48 : 0), y = top(z) + .02, e = C(...c.map(v => v)), r = [.052, .047, .050, .060, .058][i % 5]; block(M, x - .215, x + .215, y - .04, y + .05, z - .20, z + .20, WOOD); const cx = low ? 3 : 4, cz = low ? 2 : 4; for (let u = 0; u < cx; u++) for (let v = 0; v < cz; v++) dome(x - .15 + .30 * u / (cx - 1) + (R() - .5) * .02, y + .045 + R() * .02, z - .14 + .28 * v / (cz - 1), low ? r * 1.35 : r, C(...c.map(w => w * (.82 + .36 * R())))); tag(x, z - .19); });
    for (const x of [-1.0, -.45]) { block(M, x - .22, x + .22, .02, .30, -.52, -.14, WOOD); for (let u = 0; u < 9; u++) dome(x - .13 + .13 * (u % 3), .29, -.45 + .12 * Math.floor(u / 3), .07, x < -.9 ? C(.13, .24, .04) : C(.52, .20, .03)); }
  } else if (kind === 1) { // flowers in buckets, on the table and on the ground before it
    const H = [[.58, .05, .12], [.60, .42, .03], [.62, .60, .55], [.42, .06, .30], [.60, .20, .03], [.30, .10, .42], [.56, .22, .28]], pot = (x, y, z, s, i) => { can(x, y, z, .085 * s, .115 * s, .22 * s, i % 3 ? DARK : C(.20, .22, .22)); dome(x, y + .20 * s, z, .17 * s, C(.055, .13, .03), .20 * s, low ? 5 : 9); const k = low ? 6 : 15; for (let j = 0; j < k; j++) { const a = j * 2.4, r = .165 * s * Math.sqrt((j + .5) / k); dome(x + Math.cos(a) * r, y + (.42 - .9 * r) * s + R() * .03, z + Math.sin(a) * r, (low ? .055 : .036) * s, C(...H[i % 7].map(v => v * (.8 + .4 * R()))), .036 * s, 4); } };
    for (let i = 0; i < 6; i++) { pot(-.98 + i * .39, top(.25), .25, 1, i); pot(-.98 + i * .39, top(.72), .72, 1.15, i + 3); } for (let i = 0; i < 4; i++) pot(-.95 + i * .50, 0, -.30, 1.35, i * 2 + 1);
  } else if (kind === 2) { // baskets and straw hats
    const basket = (x, y, z, s, i) => { const e = i % 3 === 1 ? C(.34, .22, .10) : STRAW; can(x, y, z, .12 * s, .18 * s, .22 * s, e); disc(x, y + .20 * s, z, .17 * s, C(.13, .09, .045)); can(x, y + .13 * s, z, .162 * s, .172 * s, .035 * s, i % 2 ? C(.05, .15, .28) : C(.42, .05, .04)); const P = []; for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI; P.push([x + Math.cos(a) * .165 * s, y + .21 * s + Math.sin(a) * .20 * s, z]); } tube(M, P, P.map(() => .010 * s), C(.20, .10, .05), 4); }, hat = (x, y, z, i) => { disc(x, y, z, .19, STRAW, low ? 7 : 12); dome(x, y, z, .095, STRAW, .11); can(x, y + .003, z, .099, .097, .028, i % 2 ? DARK : C(.40, .05, .05)); };
    for (let i = 0; i < 5; i++) basket(-.92 + i * .46, top(.70), .70, 1.05, i); for (let i = 0; i < 5; i++) hat(-.92 + i * .46, top(.24) + .02, .24, i); for (let i = 0; i < 3; i++) basket(-.9 + i * .62, 0, -.32, 1.5, i + 1); for (let i = 0; i < 4; i++) basket(-.95 + i * .62, 1.74, .05, .8, i);
  } else if (kind === 3) { // cheeses, olives in tubs, and sobrassada hanging from a bar
    for (let i = 0; i < 5; i++) for (let k = 0; k < (i % 2 ? 2 : 3); k++) { const x = -.92 + i * .46, y = top(.70) + .01 + k * .095, e = i % 2 ? C(.50, .24, .05) : C(.56, .44, .20); can(x, y, .70, .155, .155, .085, e); disc(x, y + .086, .70, .155, e); }
    for (let i = 0; i < 6; i++) { const x = -.98 + i * .39, y = top(.24) + .01; can(x, y, .24, .11, .135, .11, WHITE); dome(x, y + .09, .24, .125, [C(.10, .12, .025), C(.05, .035, .05), C(.16, .15, .03)][i % 3], .05); tag(x, .09); }
    tube(M, [[-1.3, 2.02, .1], [1.3, 2.02, .1]], [.014, .014], POLE, 4); for (let i = 0; i < 11; i++) { const x = -1.1 + i * .22, l = .24 + R() * .18, r = .030 + R() * .018; tube(M, [[x, 2.02, .1], [x, 1.97, .1], [x, 1.93, .1], [x, 1.95 - l, .1], [x, 1.91 - l, .1]], [.004, .006, r, r * 1.15, .008], i % 4 === 3 ? C(.10, .035, .025) : C(.36, .065, .025), low ? 4 : 6); }
  } else { // cloth in the blue pattern of the island, bowls and plates
    const B = [C(.05, .13, .36), C(.56, .56, .53), C(.11, .26, .46), C(.10, .28, .20), C(.44, .07, .06)], tongue = (a, u, v, w, h, m, c) => { const N = low ? 3 : 6; for (let i = 0; i < N; i++) { const d = .5 - Math.abs((i + .5) / N - .5), x = a(u + w * (i + .5) / N, v, 0); q(a(u + w * i / N, v + h * (.5 - d * .9), m), a(u + w * (i + 1) / N, v + h * (.5 - d * .9), m), a(u + w * (i + 1) / N, v + h * (.5 + d * .9), m), a(u + w * i / N, v + h * (.5 + d * .9), m), c); } };
    for (let i = 0; i < 4; i++) { const x = -1.2 + i * .61, c = B[[0, 2, 3, 4][i]], a = (u, v, m) => [x + u, 1.02 + v, 1.93 - m]; q(a(0, 0, 0), a(.57, 0, 0), a(.57, 1.2, 0), a(0, 1.2, 0), B[1]); for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) tongue(a, j * .285 + .02, k * .40 + .02, .245, .36, .006, c); }
    for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const x = -.94 + i * .47, y = top(.72) + k * .045; block(M, x - .19, x + .19, y, y + .04, .56, .88, B[(i + k * 2) % 5]); }
    for (let i = 0; i < 6; i++) { const x = -.98 + i * .39, y = top(.24); can(x, y, .24, .05, .135, .075, i % 2 ? B[2] : C(.40, .17, .06)); disc(x, y + .055, .24, .12, i % 2 ? B[1] : C(.48, .30, .10)); }
  }
  return M.geo();
}

export function makeMarkets(world, kit, { many }, open) {
  const { route, stream } = world, { rnd, town } = kit, low = world.q.level === 0, all = world.markets ||= [], step = route.step, { pt, room, walls, things, slide } = sites(world, kit, open), list = [], full = mode.almond ? .5 : .85;
  const along = (i, j, sd) => { const way = []; for (let k = i; k <= j; k += 2) way.push(pt(k, (IN + 1.5) * sd)); return way; }, free = way => !way.some(p => things.some(t => Math.hypot(t[0] - p[0], t[1] - p[2]) < 4));
  for (const sd of [-1, 1]) for (let i = 6, last = -1e9; i < route.n - 20; i++) {
    if (!town[i] || i * step - last < 900) continue; let j = i, most = i + Math.round(7 * GAP / step); while (j < most && room(j, j + 1, sd, DEEP)) j++; const N = Math.floor((j - i) * step / GAP); if (N < 5) { i = Math.max(i, j); continue; } j = i + Math.ceil(N * GAP / step); if (walls(i, j, sd, IN + 4, IN + 14) < .35) continue;
    const way = along(i, j, sd); if (!free(way) || all.concat(list).some(c => Math.hypot(c.x - way[0][0], c.z - way[0][2]) < 800)) continue;
    const m = way[way.length >> 1]; last = j * step; list.push({ i, j, sd, N, way, x: m[0], z: m[2], s: (i + j) / 2 * step, side: sd }); i = j;
  }
  for (const c of list) {
    const { sd } = c; let { i, j, N } = c; const sets = [[], [], [], [], []], at = (s, x, y = .17) => { const u = Math.max(0, Math.min(route.n - 2, s / step)), a = Math.floor(u), t = u - a, p = pt(a, x * sd, y), q = pt(a + 1, x * sd, y), f = route.f[a]; return [...p.map((v, e) => v + (q[e] - v) * t), -f[1] * sd, f[0] * sd]; }, first = Math.floor(rnd(c.x, c.z) * 5), place = [];
    const settle = () => { if (c.ok !== undefined) return; let to; for (; N > 4; N--) { to = slide(i, i + Math.ceil(N * GAP / step), sd, DEEP, 24, (a, b) => free(along(a, b, sd)) && walls(a, b, sd, IN + 4, IN + 14) >= .35); if (to) break; } c.N = N; c.ok = !!to; if (!to) return; if (to[0] !== i || to[1] !== j) { [i, j] = to; c.way = along(i, j, sd); const m = c.way[c.way.length >> 1]; c.x = m[0]; c.z = m[2]; c.s = (i + j) / 2 * step; }
    for (let k = 0; k < N; k++) { const s = i * step + ((j - i) * step - N * GAP) / 2 + (k + .5) * GAP, p = at(s, IN + .45), kind = k === 0 ? 0 : (first + k * (N > 5 ? 2 : 3)) % 5; sets[kind].push([p[0], p[1], p[2], 1, Math.atan2(p[3], p[4])]); place.push([s, k]); }
    c.seats = [[c.x, c.way[c.way.length >> 1][1] + .17, c.z]]; }; // where the tools look
    c.folk = P => place.flatMap(([s, k]) => { const h = e => rnd(c.x + k * 3.7 + e, c.z - e * 1.3), out = [], add = (s, x, back, o) => { const p = at(s, x); out.push(Object.assign(P.dress({ seat: 1, x: p[0], y: p[1], z: p[2], fx: p[3] * back, fz: p[4] * back, kind: 1, ...o }), o.sells ? { bag: false, hat: false } : {})); }; add(s + (h(1) - .5) * 1.2, IN + 2.05, -1, { sells: 1 }); const n = h(2) < full * .55 ? 2 : h(2) < full ? 1 : 0; for (let e = 0; e < n; e++) add(s + (n > 1 ? (e - .5) * .9 : 0) + (h(3 + e) - .5) * .5, IN - .30 - h(5 + e) * .12, 1, { kind: 1 + (h(7 + e) < .35 ? 1 : 0), chat: n > 1 ? 1 : 0 }); return out; });
    all.push(c);
    stream.add({ x: c.x, z: c.z, r: low ? 260 : 480, ground: 1, into: kit.solid, *make() { settle(); if (!c.ok) return null; const M = new Mesher(4), G = new THREE.Group(); paving(M, pt, step, i, j, sd, DEEP); G.add(new THREE.Mesh(M.geo(), kit.hm)); for (let k = 0; k < 5; k++) if (sets[k].length) { yield; G.add(many('stall' + k, () => stall(k, low), sets[k])); } return G; } });
  }
  const was = world.bare; world.bare = (x, z) => was(x, z) || all.some(c => c.ok !== false && Math.abs(c.x - x) < 16 && Math.abs(c.z - z) < 16 && c.way.some(p => Math.hypot(p[0] - x, p[2] - z) < 3.2));
}
