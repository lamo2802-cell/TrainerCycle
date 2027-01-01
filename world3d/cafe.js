// Cafés in the towns of Mallorca: where there is room between the pavement and the houses, a paved terrace with tables,
// wicker chairs and parasols, flower pots, a board with the menu, here and there a rack of road bikes, and people who sit
// there. The map does not say where the real ones are, so the places are made up: the same every time, and never on a
// street, in a house or on a slope.
import * as THREE from './lib/three.module.min.js';
import { mode } from './glsl.js';
import { Mesher } from './stream.js';
import { C, SLAB, KERB, STEEL, block, tube } from './town.js';
import { People } from './life.js';

const IN = 5.05, O = [0, 0], CLOTH = [[.60, .55, .44], [.24, .030, .040], [.035, .13, .075], [.60, .55, .44], [.045, .12, .26]], SEAT = .80, TURN = .42;
const chairs = [0, 1, 2, 3].map(k => TURN + k * Math.PI / 2);

// a round table with what was ordered, four chairs and a square parasol through the middle
function table(kind, low) { // low: fewer corners, and nothing on the table that only shows close by
  const M = new Mesher(4), cane = C(.40, .27, .14), dark = C(.10, .07, .05), white = C(.64, .63, .60), cloth = C(...CLOTH[kind]), under = C(...CLOTH[kind].map(v => v * .8)), disc = (x, z, r, y, e, n = 14) => { for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832; M.tri([x, y, z], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], O, O, O, e); } };
  tube(M, [[0, -.1, 0], [0, 2.74, 0]], [.024, .020], C(.50, .48, .44), 6); tube(M, [[0, 0, 0], [0, .06, 0]], [.24, .22], STEEL, 10); disc(0, 0, .22, .062, STEEL, 10); tube(M, [[0, .70, 0], [0, .735, 0]], [.38, .38], white, low ? 10 : 16); disc(0, 0, .38, .735, white, low ? 10 : 16); if (!low) disc(0, 0, .38, .70, STEEL, 16);
  const S = 1.18, c = [[-S, -S], [S, -S], [S, S], [-S, S]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], m = [(a[0] + b[0]) / 2 * .97, (a[1] + b[1]) / 2 * .97]; for (const [p, q] of [[a, m], [m, b]]) { M.tri([0, 2.78, 0], [p[0], p === m ? 2.20 : 2.23, p[1]], [q[0], q === m ? 2.20 : 2.23, q[1]], O, O, O, i % 2 ? cloth : under); M.quad([p[0], p === m ? 2.20 : 2.23, p[1]], [q[0], q === m ? 2.20 : 2.23, q[1]], [q[0], 2.05, q[1]], [p[0], 2.05, p[1]], O, O, O, O, cloth); } if (!low) tube(M, [[0, 2.45, 0], [a[0] * .97, 2.20, a[1] * .97]], [.010, .008], dark, 3); }
  chairs.forEach((a, k) => {
    const s = Math.sin(a), d = Math.cos(a), P = (u, y, v) => [s * (SEAT + v) + d * u, y, d * (SEAT + v) - s * u], bar = (p, r, e, n = low ? 3 : 4) => tube(M, p, p.map(() => r), e, n); // v: away from the table
    for (const u of [-.19, .19]) { bar([P(u, 0, -.19), P(u, .43, -.18)], .012, cane); bar([P(u * .96, 0, .24), P(u * .96, .44, .19), P(u * .92, .84, .27)], .013, cane); }
    const q = (u, v) => P(u, .44, v); M.quad(q(-.21, -.20), q(.21, -.20), q(.20, .20), q(-.20, .20), O, O, O, O, cane); if (!low) M.quad(P(-.21, .415, -.20), P(.21, .415, -.20), P(.20, .415, .20), P(-.20, .415, .20), O, O, O, O, dark); for (const [A, B] of [[[-.21, -.20], [.21, -.20]], [[.21, -.20], [.20, .20]], [[-.20, .20], [-.21, -.20]]]) M.quad(P(A[0], .415, A[1]), P(B[0], .415, B[1]), q(...B), q(...A), O, O, O, O, cane);
    const N = low ? 1 : 4; for (let i = 0; i < N; i++) { const t = i / N - .5, w = t + 1 / N, f = t => .02 * Math.cos(t * 3.14) + .01; for (const [y0, y1, e] of [[.56, .70, cane], [.715, .745, dark], [.76, .85, cane]]) { const l = y => .19 + (y - .44) * .2, p = (t, y) => P(t * .38, y, l(y) + f(t)); M.quad(p(t, y0), p(w, y0), p(w, y1), p(t, y1), O, O, O, O, e); } }
    if (low) return; const x = s * .25 + d * .06, z = d * .25 - s * .06; // a cup on a saucer, or a glass
    if (k % 2) { disc(x, z, .065, .742, white, 9); tube(M, [[x, .742, z], [x, .80, z]], [.024, .038], white, 8); disc(x, z, .034, .792, C(.10, .045, .02), 8); } else { tube(M, [[x, .737, z], [x, .855, z]], [.027, .033], k ? C(.50, .30, .04) : C(.55, .25, .03), 8); disc(x, z, .032, .85, C(.62, .52, .35), 8); }
  });
  return M.geo();
}

// where there is room beside the pavement of the ride; market.js asks too. The places are chosen for the whole ride at the start, when most of
// the land is not there yet: whether the ground is level (`flat`) can only be asked once it is, so that the same places come out wherever a ride begins
export function sites(world, kit, open) {
  const { route, land } = world, { town, street } = kit, step = route.step, H = (x, z) => land.height(x, z), pt = (i, x, y = 0) => { const p = route.p[i], f = route.f[i]; return [p[0] - f[1] * x, p[1] + y, p[2] + f[0] * x]; };
  const bare = world.bare, things = ['bench', 'bikes', 'bins', 'info'].flatMap(k => street[k] || []);
  // is there room for a terrace here, `deep` metres from the pavement towards the houses, between two points of the road?
  const room = (i, j, sd, deep) => { for (let k = i; k <= j; k++) { if (!town[k] || route.turnings?.[k] || route.round(k * step, 6) || route.railSide(k * step) === sd || route.again(k * step)) return false; for (let x = 4.2; x <= IN + deep + 1.3; x += .85) { const p = pt(k, x * sd); if (!open(p[0], p[2]) || world.sideGap?.(p[0], p[2]) < 1.3 || kit.side(p[0], p[2]) || kit.near(p[0], p[2]) || world.junctions?.on(p[0], p[2]) || kit.track?.(p[0], p[2]) || bare(p[0], p[2])) return false; } } return true; };
  const walls = (i, j, sd, a, b) => { let m = 0, t = 0; for (let k = i; k <= j; k++) { t++; for (let x = a; x <= b; x += .8) { const p = pt(k, x * sd); if (!open(p[0], p[2])) { m++; break; } } } return m / t; };
  const flat = (i, j, sd, deep) => { for (let k = i; k <= j; k++) for (let x = 4.2; x <= IN + deep + 1.3; x += .85) { const p = pt(k, x * sd), h = H(p[0], p[2]) - p[1]; if (h > .30 || h < -.55) return false; } return true; };
  // the nearest level spot to the one that was chosen, at most `far` points of the road away: [i, j] or nothing
  const slide = (i, j, sd, deep, far, ok) => { for (let e = 0; e <= far * 2; e++) { const o = e & 1 ? (e + 1) >> 1 : -(e >> 1), a = i + o, b = j + o; if (a > 5 && b < route.n - 8 && flat(a, b, sd, deep) && (!o || room(a, b, sd, deep) && ok(a, b))) return [a, b]; } };
  return { pt, room, walls, things, flat, slide };
}

// a paved floor at the height of the pavement, from one point of the road to another
export function paving(M, pt, step, i, end, sd, deep, y = .17) {
  const o = (IN + deep) * sd; for (let k = i; k < end; k++) { const s = (k - i) * step, e = s + step; M.quad(pt(k, IN * sd, y), pt(k + 1, IN * sd, y), pt(k + 1, o, y + .01), pt(k, o, y + .01), [s, 0], [e, 0], [e, deep], [s, deep], SLAB); M.quad(pt(k, o, y + .01), pt(k + 1, o, y + .01), pt(k + 1, o, -.8), pt(k, o, -.8), [s, 0], [e, 0], [e, .12], [s, .12], KERB); }
  for (const k of [i, end]) M.quad(pt(k, IN * sd, y), pt(k, o, y + .01), pt(k, o, -.8), pt(k, IN * sd, -.8), O, [deep, 0], [deep, .12], [0, .12], KERB);
}

export function makeCafes(world, kit, { many }, open, grow, rack) {
  const { route, stream } = world, { rnd, town } = kit, low = world.q.level === 0, list = [], all = world.cafes ||= [], n = route.n, step = route.step, { pt, room, walls, things, flat, slide } = sites(world, kit, open);
  for (const sd of [-1, 1]) for (let i = 6, last = -1e9; i < n - 12; i++) {
    if (!town[i] || i * step - last < 105) continue; const L = Math.round(8.4 / step), j = i + L; if (!room(i, j, sd, 3.1) || walls(i, j, sd, IN + 4.3, IN + 9) < .6) continue; const m = pt(i + (L >> 1), (IN + 1.5) * sd); if (things.some(t => Math.hypot(t[0] - m[0], t[1] - m[2]) < 10) || all.some(c => Math.hypot(c.x - m[0], c.z - m[2]) < 45) || (world.markets || []).some(c => c.way.some(q => Math.hypot(q[0] - m[0], q[2] - m[2]) < 12))) continue; const r = rnd(m[0], m[2]); if (r > .55) { i += 5; continue; } if ((world.markets || []).some(c => c.side === sd && Math.abs(c.s - i * step) < 85)) continue;
    const two = room(i, j, sd, 5.6), bikes = r < .3 && room(j, j + 2, sd, 3.1); last = j * step; list.push({ i, j, sd, deep: two ? 5.6 : 3.1, bikes, x: m[0], z: m[2], kind: Math.floor(rnd(m[2], m[0]) * 5), r }); i = j;
  }
  for (const c of list) {
    const { sd } = c, sets = [], y = .17; let { i, j } = c, deep, end; c.s = (i + j) / 2 * step; c.side = sd; c.seats = [];
    const settle = () => { if (c.ok !== undefined) return; const to = slide(i, j, sd, 3.1, 10, (a, b) => { const m = pt((a + b) >> 1, (IN + 1.5) * sd); return walls(a, b, sd, IN + 4.3, IN + 9) >= .6 && !things.some(t => Math.hypot(t[0] - m[0], t[1] - m[2]) < 10); }); c.ok = !!to; if (!to) return; if (to[0] !== i) { [i, j] = to; const m = pt((i + j) >> 1, (IN + 1.5) * sd); c.x = m[0]; c.z = m[2]; c.s = (i + j) / 2 * step; c.bikes &&= room(j, j + 2, sd, 3.1); if (c.deep > 4 && !room(i, j, sd, c.deep)) c.deep = 3.1; } if (c.deep > 4 && !flat(i, j, sd, c.deep)) c.deep = 3.1; deep = c.deep; c.bikes &&= flat(j, j + 2, sd, 3.1); end = c.bikes ? j + 2 : j; const A = route.f[(i + j) >> 1], turn0 = Math.atan2(A[0], A[1]);
    for (let row = 0; row < (deep > 4 ? 2 : 1); row++) for (let k = 0; k < 3; k++) { const u = i + (j - i) * (k + .5) / 3, a = Math.floor(u), t = u - a, x = (IN + 1.55 + row * 2.5) * sd, p = pt(a, x, y), q = pt(a + 1, x, y), P = p.map((v, e) => v + (q[e] - v) * t), turn = turn0 + (rnd(P[0], P[2]) - .5) * .25, co = Math.cos(turn), si = Math.sin(turn); sets.push([...P, 1, turn]);
      for (const a of chairs) { const X = Math.sin(a) * (SEAT + .02), Z = Math.cos(a) * (SEAT + .02), dx = X * co + Z * si, dz = -X * si + Z * co, l = Math.hypot(dx, dz); c.seats.push([P[0] + dx, P[1] - .04, P[2] + dz, -dx / l, -dz / l, row * 3 + k]); } } };
    all.push(c);
    stream.add({ x: c.x, z: c.z, r: low ? 260 : 480, ground: 1, into: kit.solid, *make() {
      settle(); if (!c.ok) return null; const M = new Mesher(4), G = new THREE.Group(); paving(M, pt, step, i, end, sd, deep);
      if (c.bikes && rack) { const p = pt(j + 1, (IN + 1.5) * sd, y), f = route.f[j + 1]; rack(M, p[0], p[2], f[1] * sd, -f[0] * sd, 4, p[1], Math.floor(c.r * 90)); }
      G.add(new THREE.Mesh(M.geo(), kit.hm)); yield; G.add(many('cafe' + c.kind, () => table(c.kind, low), sets)); yield;
      // the board with the menu, two sides leaning together at the corner of the terrace
      const B = new Mesher(4), f = route.f[i], p = pt(i, (IN - .25) * sd, y), w = .29, V = (u, h, v) => [p[0] - f[1] * u + f[0] * v, p[1] + h, p[2] + f[0] * u + f[1] * v]; for (const s of [-1, 1]) B.quad(V(w * s, 0, .22 * s), V(-w * s, 0, .22 * s), V(-w * s, .95, .02 * s), V(w * s, .95, .02 * s), [0, 1], [1, 1], [1, 0], [0, 0], [0, 0, 0, 0]);
      G.add(kit.board(B, kit.picture(128, 208, (x, a, b) => { x.fillStyle = '#6b4526'; x.fillRect(0, 0, a, b); x.fillStyle = '#1d2321'; x.fillRect(8, 8, a - 16, b - 16); x.textAlign = 'center'; x.fillStyle = '#f2ead4'; x.font = '600 30px Georgia, serif'; x.fillText('CAFÈ', 64, 44); x.font = '15px Georgia, serif'; x.fillStyle = '#e9c46a'; x.fillText('Menú del dia', 64, 72); x.fillStyle = '#e8e6de'; ['Pa amb oli', 'Ensaïmada', 'Cafè amb llet', 'Suc de taronja'].forEach((t, k) => x.fillText(t, 64, 100 + k * 22)); x.fillStyle = '#e9c46a'; x.font = '600 20px Georgia, serif'; x.fillText('14 €', 64, 194); })));
      for (const k of [i, j]) for (const e of [.35, deep - .35]) { if (k === i && e < 1) continue; const q = pt(k, (IN + e) * sd, y), d = k === i ? .35 : -.35, g = route.f[k]; grow('pot', q[0] + g[0] * d, q[1], q[2] + g[1] * d, 1.15, 0, rnd(q[0], q[2])); }
      return G; } });
  }
  const was = world.bare; world.bare = (x, z) => was(x, z) || all.some(c => c.ok !== false && Math.abs(c.x - x) < 9 && Math.abs(c.z - z) < 9 && Math.hypot(c.x - x, c.z - z) < 7); // nothing grows through the paving
}

// the people at the tables: who sits where hangs on the place, more of them in summer than in the almond season
export class Patrons extends People {
  static MANY = [14, 24, 34, 44];
  static async load(world, files) { const p = await super.load(world, files), l = world.q.level; p.reach = [90, 130, 160, 180][l]; p.full = (mode.almond ? .36 : mode.april ? .5 : .62) * (l ? 1 : .8); p.close = []; return p; }
  fill(c) { if (c.folk) return c.folk(this); const h = (k, e) => { const v = Math.sin(k * 127.1 + e * 311.7 + c.r * 9973) * 43758.5453; return v - Math.floor(v); }; return c.seats.flatMap(([x, y, z, fx, fz, t], k) => h(t, 1) < .22 || h(k, 2) > this.full * 1.2 ? [] : [Object.assign(this.dress({ seat: 1, kind: 3, x, y, z, fx, fz, chat: 1 }), { bag: false })]); }
  update(dt, me) {
    const p = this.w.focus; this.t = (this.t || 0) + dt; if ((this.scan = (this.scan ?? 0) - dt) <= 0) { this.scan = 1; this.close = [...this.w.cafes || [], ...this.w.markets || []].filter(c => c.ok && Math.hypot(c.x - p.x, c.z - p.z) < this.reach + 10); for (const c of this.close) c.all ||= this.fill(c); }
    const show = []; for (const c of this.close) for (const m of c.all || []) { const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d < this.reach && !(d > 30 && dx * me.fx + dz * me.fz < -12)) show.push([d, m, dx, dz]); } this.draw(show, dt);
  }
}
