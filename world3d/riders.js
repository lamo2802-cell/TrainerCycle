// Who rides: faces, builds and jersey designs, so that no two riders in a bunch look alike. No 3D code.
const mixer = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;

// skin: multiplies the skin picture; how often each comes up; which hair goes with it
const SKIN = [[[1.24, 1.26, 1.30], 5, 'light'], [[1.08, 1.05, 1.02], 5, 'light'], [[.92, .86, .78], 3, 'dark'], [[.62, .52, .43], 2, 'black'], [[.36, .285, .235], 2, 'black'], [[.23, .175, .15], 1, 'black']];
const HAIR = { light: [[.30, .19, .085], [.16, .085, .04], [.24, .085, .03], [.055, .033, .02], [.22, .21, .20]], dark: [[.035, .022, .015], [.055, .033, .02], [.02, .015, .012]], black: [[.010, .009, .008], [.014, .010, .009]] };
const LENS = [[.10, .09, .13, .62, .34, .14], [.05, .06, .07, .16, .30, .42], [.05, .05, .055, .16, .16, .17], [.12, .05, .05, .62, .16, .08], [.05, .08, .06, .16, .46, .24]]; // glasses: straight on, and at the edge

// The person with this number: always the same one. bulk: weight against an ordinary rider's (1), if it is known
export function person(seed, sex = 'male', bulk) {
  const r = mixer(Math.imul(seed + 1, 7919)), pick = a => a[Math.floor(r() * a.length)]; let u = r() * SKIN.reduce((s, k) => s + k[1], 0), k = SKIN.find(q => (u -= q[1]) < 0) || SKIN[0];
  const w = bulk ? Math.max(-1, Math.min(1, (bulk - 1) * 9)) : r() * 1.7 - .8, old = r(); // -1 slight, 1 heavy
  return { tone: k[0], hair: old > .85 ? [.24, .235, .23] : pick(HAIR[k[2]]), beard: sex === 'male' ? r() < .42 ? lerp(.55, 1, r()) : r() * .3 : (r(), 0), lens: pick(LENS), glove: r() < .72 ? 1 : 0,
    build: [Math.max(0, w) ** 1.6 * (.022 + .022 * r()), w * .0075, w * .0065], size: lerp(.955, 1.035, r()) + w * .008 }; // belly, arms and legs, chest and back, in metres; height
}

// Designs of a jersey, drawn in rider.js: one of these for each club
export const DESIGN = { band: 0, hoops: 1, sash: 2, sleeves: 3, halves: 4, chevrons: 5, fade: 6, pinstripe: 7, chequer: 8, quarters: 9, shards: 10, centre: 11 };
// a ready-made kit out of colours and a design, with whatever goes with it
export function outfit(seed, { jersey, accent, third, design = 0, bib }) {
  const r = mixer(Math.imul(seed + 3, 104729)), pick = a => a[Math.floor(r() * a.length)], W = [.80, .80, .79], K = [.022, .022, .025]; const frame = pick([K, K, [.70, .71, .70], [.42, .03, .03], [.03, .10, .30], [.10, .11, .12], [.03, .18, .16], [.46, .30, .05], jersey]);
  return { jersey, accent, third: third || accent, design, bib: bib ?? r() < .5, plain: 1, bibs: [.012, .013, .016], sock: pick([W, W, K, jersey, accent]), shoe: pick([W, W, K, K, accent]), helmet: pick([W, K, K, jersey, accent]), frame, frame2: pick([frame, frame, K, W, accent]) };
}
// anybody who is out on a bicycle: a club, or something from the shop
const SHOP = [[[.62, .06, .05], [.82, .82, .80]], [[.72, .50, .06], [.03, .03, .04]], [[.045, .20, .46], [.82, .82, .80]], [[.70, .70, .68], [.05, .12, .40]], [[.02, .02, .025], [.55, .56, .56]], [[.45, .10, .32], [.82, .82, .80]], [[.75, .26, .04], [.03, .03, .04]], [[.06, .34, .38], [.82, .82, .80]], [[.09, .13, .07], [.62, .55, .34]], [[.03, .05, .13], [.72, .28, .30]], [[.40, .43, .45], [.75, .26, .04]], [[.30, .08, .07], [.70, .62, .48]]];
export function anyone(seed, sex) { const r = mixer(Math.imul(seed + 5, 15485863)), [jersey, accent] = SHOP[Math.floor(r() * SHOP.length)]; return { ...outfit(seed, { jersey, accent, design: Math.floor(r() * 12), third: r() < .5 ? accent : [.80, .80, .79] }), who: person(seed, sex) }; }

// How somebody sits: on the hoods or down on the drops, and when they look round. m keeps what belongs to one rider.
// hard: effort against what they can hold for an hour; v: metres a second; tow: 0..1 how much shelter; race: hunting for speed
export function ways(m, dt, t, { hard = .7, v = 0, tow = 0, race = false, sprint = false, bend = 0, busy = false, still = false }) {
  const k = m.k0 ??= m.i ?? m.k ?? 0, mood = Math.sin(t * .083 + k * 2.4) * .6 + Math.sin(t * .031 + k * 1.1) * .4; let want = m.down ? 1 : 0;
  const keen = (sprint ? 9 : 0) + (hard - .95) * 1.6 + (v - (race ? 10.2 : 12)) * .22 + mood * .75 - tow * .55; if (busy || v < 4.5) want = 0; else if (keen > .30) want = 1; else if (keen < -.15) want = 0; m.down = want;
  m.low = (m.low ?? 0) + Math.max(-dt / .85, Math.min(dt / .85, want - (m.low ?? 0))); // under a second from one to the other
  // a look round: over the shoulder now and then, and more often with somebody close behind
  if (m.peek === undefined) { m.peek = -1; m.next = 5 + k * 3.7 % 17; m.head = 0; m.side = 1; m.far = .5; }
  if (m.peek < 0) { if ((m.next -= dt) < 0) { m.peek = 0; m.side = Math.sin(t * 3.1 + k) > 0 ? 1 : -1; m.far = race && Math.sin(t + k * 5) > -.2 ? .95 : .5; m.next = (race ? 8 : 14) + (Math.sin(t * 7.7 + k * 3) + 1) * 9; } } else if ((m.peek += dt) > 1.5) m.peek = -1;
  const p = m.peek < 0 ? 0 : Math.sin(Math.min(1, m.peek / 1.5) * Math.PI) ** .7, to = still ? 0 : p * m.side * m.far * (1 - .8 * Math.min(1, Math.abs(bend) * 4)) + .045 * Math.sin(t * .9 + k * 1.7) + bend * .55; m.head += (to - m.head) * Math.min(1, dt * 7);
  return m;
}
// Is the rider sprinting? A sprint is a quick acceleration, not a high power: who builds up slowly or holds high watts stays
// in the saddle. p is power over FTP. Compared with the last few seconds the power has to leap, and by less when the legs speed up too
export function jumps(m, dt, p, cad) {
  m.p ??= p; m.c ??= cad; const rise = p - Math.max(.4, m.p), legs = m.c > 50 ? Math.max(0, Math.min(25, cad - m.c)) / 25 : 0;
  if (!m.up) { if (p > 1.2 && rise > .5 && rise + legs > 1) { m.up = true; m.top = p; m.t = 0; } }
  else { m.t += dt; if (p > m.top * 1.05) { m.top = p; m.t = 0; } if (p < m.top * .7 || p < 1.1 || m.t > 12) m.up = false; } // down when it fades, or after 12 seconds with nothing more to come
  const k = Math.min(1, dt / 4); m.p += (p - m.p) * k; if (cad > 40) m.c += (cad - m.c) * k; return !!m.up; // legs that start again after coasting are not speeding up
}
export const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
