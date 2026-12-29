// Adverts by the road for shops that do not exist, each with a joke on the name of a village near Broughton. The crit has
// them on its barriers as well. Names were looked up on 29 December 2026 and no such firm was found.
import * as THREE from './lib/three.module.min.js';

const INK = '#14181d', FONT = '"Overpass", "Arial Narrow", Arial, sans-serif', HEAVY = 'Oswald, "Arial Narrow", Arial, sans-serif';
export const LOCAL = [ // name, line under it, board, letters, second colour, the village it stands by
  ['LOOK WHAT THE CAT BROUGHTON', 'Pet taxi. No mice', '#f6ead2', '#6b2f14', '#c8791c', 'Broughton'],
  ['BROUGHTON TO YOU BY…', 'Deliveries. We forget who by', '#0b4f8a', '#fff', '#ffd23a', 'Broughton'],
  ['A BRIGG TOO FAR', 'Taxis. Wrawby is extra', '#16181c', '#ffd23a', '#fff', 'Brigg'],
  ['BRIGG HEADS', 'Hats. XL and up', '#b3131b', '#fff', '#ffd84d', 'Brigg'],
  ['ARM WRESSLING', 'Tuesdays. Bring your own arm', '#1d2f52', '#f3ead2', '#c9a24a', 'Wressle'],
  ['WRAWBY, SORRY', 'Apology cards for every occasion', '#fbe3ea', '#a3134f', '#d0217a', 'Wrawby'],
  ['IT’S WORLABY FINE', 'Garage. That noise is normal', '#f2c230', INK, '#b3131b', 'Worlaby'],
  ['BONBY NIGHT', 'Fireworks. All year, sorry dogs', '#1a1238', '#ffb43a', '#ff5a1f', 'Bonby'],
  ['SAXBY ALL SAXOPHONES', 'Lessons. Neighbours moved out', '#0e7c86', '#fff', '#ffd84d', 'Saxby All Saints'],
  ['HORKSTOW WE GO AGAIN', 'Hill repeats club. Knees not included', '#e4572e', '#fff', '#ffe08a', 'Horkstow'],
  ['APPLEBY CRUMBLE', 'Bakers and builders', '#2f6b3a', '#fff', '#d6e8a0', 'Appleby'],
  ['SCAWBY LATE', 'Alarm clocks. Open from noonish', '#f4f4f2', '#0b4f8a', '#d3212c', 'Scawby'],
  ['HIBALD, STOW IT!', 'Self storage. And manners', '#4a1030', '#f7dfc0', '#e08a3a', 'Hibaldstow'],
  ['REDBOURNE AGAIN', 'Second-hand sofas. Third-hand cushions', '#7b2347', '#ffe9ef', '#ffb3c7', 'Redbourne'],
  ['CLEATHAM & SONS', 'Window cleaners. We cleatham good', '#e9f4fb', '#0b4f8a', '#2a9fd6', 'Cleatham'],
  ['KIRTON CALL', 'Blinds. It’s Kirtons for draughts', '#3a1d5c', '#fff', '#ffd23a', 'Kirton in Lindsey'],
  ['MANTON MAN', 'Hands-off handyman', '#ddd6c4', INK, '#b3131b', 'Manton'],
  ['HOWSHAM I DRIVING?', 'Driving school. Please don’t ring', '#f7f8f8', '#c1121c', '#c1121c', 'Howsham'],
  ['KELSEY SEE THE SEA?', 'Optician. No, that’s Cadney', '#0b1f3a', '#fff', '#5bc0de', 'South Kelsey'],
  ['CADNEY BE BOTHERED', 'Gym. Closed today', '#ff8a4c', INK, INK, 'Cadney'],
  ['MESSINGHAM ABOUT', 'Boats. Mostly floating', '#0b6f94', '#fff', '#ffe08a', 'Messingham'],
  ['GUNNESS WORLD RECORDS', 'Slowest pint pulled, 3 years running', '#1b1310', '#f3ead2', '#c9a24a', 'Gunness'],
  ['ALKBOROUGH A TENNER', 'Loans between friends', '#f6ead2', '#2f6b3a', '#2f6b3a', 'Alkborough'],
  ['WINTERTON IS COMING', 'Big coats. Bigger coats', '#dfe9f0', '#1d2f52', '#0b8794', 'Winterton'],
  ['ELSHAM ELSEWHERE', 'Travel agent. Anywhere but uphill', '#ffd84d', '#0b4f8a', '#d3212c', 'Elsham'],
  ['WHAT A LOAD OF WOOTTON', 'Logs. Split while you wait', '#5a3a1e', '#f7dfc0', '#e08a3a', 'Wootton'],
  ['HORKSTOW LAGER', 'Brewed uphill. Goes down easily', '#0f3d2a', '#f3d27a', '#d9a441', 'Horkstow'],
  ['BURNHAM TOAST', 'Breakfasts. Well done', '#f4f4f2', '#7a2b0c', '#e4572e', 'Burnham'],
];
// one board, w by h, on a canvas
export function paint(x, a, i, w, h) {
  const fit = (t, px, W, f) => { do { x.font = f.replace('$', px); px -= 2; } while (x.measureText(t).width > W && px > 10); }, say = (t, X, Y, px, W, col, f = `700 $px ${HEAVY}`) => { fit(t, px, W, f); x.fillStyle = col; x.fillText(t, X, Y); }, [n, t, bg, fg, two] = a, k = h / 190;
  x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = two; if (i % 3 === 0) x.fillRect(0, h - 14 * k, w, 14 * k); else if (i % 3 === 1) { x.fillRect(0, 0, 18 * k, h); x.fillRect(w - 18 * k, 0, 18 * k, h); } else { x.lineWidth = 8 * k; x.strokeStyle = two; x.strokeRect(12 * k, 12 * k, w - 24 * k, h - 24 * k); }
  const words = n.split(' '); if (h / w > .4 && n.length > 11 && words.length > 1) { let c = 1, best = 99; for (let j = 1; j < words.length; j++) { const l = Math.max(words.slice(0, j).join(' ').length, words.slice(j).join(' ').length); if (l < best) { best = l; c = j; } } for (const [j, t] of [words.slice(0, c), words.slice(c)].entries()) say(t.join(' '), w / 2, (47 + j * 58) * k, 62 * k, w - 50 * k, fg); say(t, w / 2, 154 * k, 33 * k, w - 50 * k, fg, `600 $px ${FONT}`); return; }
  if (h / w > .4) { say(n, w / 2, 76 * k, 80 * k, w - 50 * k, fg); say(t, w / 2, 148 * k, 33 * k, w - 50 * k, fg, `600 $px ${FONT}`); return; }
  say(n, w / 2, 76 * k, 100 * k, w - 90 * k, fg); say(t, w / 2, 148 * k, 48 * k, w - 90 * k, fg, `600 $px ${FONT}`);
}

const W = 2.6, H = 1.3;
// one for each village on the ride, on the left before it, and a second one for those who come the other way
export function makeAdverts(world, kit) {
  const { route, stream, land } = world; if (route.circuit) return; const end = route.length, spots = [], q = {}, taken = [], st = route.step, G = (x, z) => land.height(x, z);
  for (const [i, a] of LOCAL.entries()) { const at = route.places.filter(p => p.name === a[5] || a[5] === 'South Kelsey' && p.name === 'North Kelsey'); let k = 0; for (const p of at) for (const d of i % 2 ? [-1, 1] : [1, -1]) { if (k > 1 || world.had.has('ad' + i + d)) continue;
    const far = a[5] === 'Broughton' ? 620 : 420, base = p.s - d * far; // where the ride begins in the village it stands on the way out
    for (let n = 0; n < 60; n++) { const s = (base < 60 || base > end - 60 ? p.s + d * far : base) + d * (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 14; if (s < 60 || s > end - 60 || route.again(s) || taken.some(t => Math.abs(t - s) < 90) || (world.signsAt?.[d] || []).some(t => Math.abs(t - s) < 26)) continue;
      const j = Math.round(s / st), side = -d, hw = route.hw[j]; route.at(s, q); if (route.mouth[side < 0 ? 0 : 1].subarray(Math.max(0, j - 6), j + 7).some(Boolean)) continue;
      // it stands a little turned to those who ride up; the far end is further from the road
      const off = hw + (route.kerb[j] ? 2.3 : 1.35), fx = q.fx * d, fz = q.fz * d, rx = -q.fz * side, rz = q.fx * side, P = [q.x + rx * off, q.z + rz * off], c = Math.cos(.42), e = Math.sin(.42), u = [rx * c + fx * e, rz * c + fz * e], E = t => [P[0] + u[0] * t, P[1] + u[1] * t];
      if ([0, .8, 1.6, W].some(t => { const m = E(t); return kit.near(m[0], m[1]) || world.inside?.(m[0], m[1], -.6) || world.bare(m[0], m[1]) || world.blocked(m[0], m[1], .12); })) continue;
      taken.push(s); world.had.add('ad' + i + d); k++; spots.push({ i, E, u, high: route.kerb[j], n: [rx * e - fx * c, rz * e - fz * c] }); const m = E(W / 2), kk = Math.floor(m[0] / 8) * 65536 + Math.floor(m[1] / 8), S = world.strips; for (const [off2, r] of [[0, .7], [-1.6, .9], [-3.4, .9], [-5.2, .9], [-7, .9], [-8.8, .9]]) { const X = m[0] - fx * -off2, Z = m[1] - fz * -off2; if (!S.has(kk)) S.set(kk, []); S.get(kk).push([X, Z, u[0], u[1], -r, r, W / 2 + 2]); } break; } } }
  if (!spots.length) return; const used = [...new Set(spots.map(s => s.i))], rows = Math.ceil(used.length / 2), c = document.createElement('canvas'), hc = 256; c.width = 1024; c.height = Math.max(4, rows * hc); const x = c.getContext('2d'); used.forEach((i, n) => { x.save(); x.beginPath(); x.rect(n % 2 * 512, (n >> 1) * hc, 512, hc); x.clip(); x.translate(n % 2 * 512, (n >> 1) * hc); paint(x, LOCAL[i], i, 512, hc); x.restore(); });
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.anisotropy = 4; const mat = kit.boardMat(tex); (world.adverts ||= []).push(...spots.map(s => [LOCAL[s.i][0], ...s.E(W / 2)]));
  for (const s of spots) { const m = s.E(W / 2); stream.add({ x: m[0], z: m[1], r: 480, ground: 1, into: kit.solid, *make() { s.y = Math.max(G(...s.E(0)), G(...s.E(W))) + (s.high ? 1.9 : .72); /* over the garden walls and fences */ const M = new kit.Mesher(4), B = new kit.Mesher(4), O = new THREE.Group(), n = used.indexOf(s.i), e = 1.5, u0 = (n % 2 * 512 + e) / 1024, u1 = (n % 2 * 512 + 512 - e) / 1024, v0 = ((n >> 1) * hc + e) / c.height, v1 = ((n >> 1) * hc + hc - e) / c.height, A = s.E(0), Z = s.E(W), [L, R] = [Z, A], p = (t, y) => [t[0], y, t[1]];
    B.quad(p(L, s.y), p(R, s.y), p(R, s.y + H), p(L, s.y + H), [u0, v1], [u1, v1], [u1, v0], [u0, v0], [.75, 0, 0, 0]); const [nx, nz] = s.n; for (const t of [.25, W - .25]) { const q = s.E(t), g = [q[0] - nx * .06, 0, q[1] - nz * .06]; kit.post(M, g, G(q[0], q[1]) - .4, s.y + H + .06, .045, [11, .6, 0, 0]); } yield; O.add(new THREE.Mesh(M.geo(), kit.hm), new THREE.Mesh(B.geo(), mat)); return O; } }); }
}
