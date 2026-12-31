// Takes a photograph of the rider during a ride: one extra picture from a camera of its own, at the size it is wanted, and
// then the ride's own picture again before the screen shows anything. Returns a canvas, or null when there is no good spot.
import * as THREE from './lib/three.module.min.js';

// Where the camera can stand: metres ahead of the rider (behind: minus), metres towards the middle of the road, height,
// and how much less we like it. All of them are over the road, so no wall, hedge or house comes between
const FRONT = [[5.0, 2.3, 1.25, 0], [5.4, .7, 1.2, .02], [4.9, -.8, 1.25, .03], [4.0, 3.2, 1.25, .05]], BACK = [[-5.0, 2.2, 1.9, 0], [-5.4, .8, 1.9, .02], [-5.0, -.7, 1.9, .04], [-4.2, 3.2, 1.7, .05]];
// what has to be in the picture when the rider is near it: x, z, from how far, how high to look. The camera then stands on the other side of the rider
const SEE = { 'land/': [[-3441.6, 2237.4, 75], [24123.8, -14295.9, 190]], 'land-broughton/': [[144.6, -2974, 70]] }; // the garage at Coll de sa Batalla, the lighthouse; St Mary's
const ROUND = [-5, -3.6, -2, 0, 2, 3.6, 5].flatMap(a => [-2.4, -1.2, 1, 3.2, 4.4].map(b => [a, b, 1.4, 0])).filter(([a, b]) => Math.hypot(a, b) > 3.4);

// how much stands in the way of the view in a direction: the highest angle of the ground, and the trees
function shut(w, x, y, z, dx, dz) {
  let up = -1, trees = 0; for (const d of [12, 22, 35, 55, 90, 150, 260, 420]) { const px = x + dx * d, pz = z + dz * d; up = Math.max(up, (w.terrain.height(px, pz) - y) / d); if (d < 100) trees += (w.plants?.look(px, pz)?.t || 0) / d * 12; }
  return Math.max(-.12, up) + trees * .12;
}

// everybody else on the road, as [x, z, how near is too near, rider]
function crowd(ride) { const l = [ride.others, ride.tandem, ride.group].flatMap(g => g?.all || []).concat(ride.crit?.field || [], ride.solo?.field || []).filter(m => m.root?.visible).map(m => { const e = m.root.matrix.elements; return [e[12], e[14], 3.7, m]; }); for (const c of ride.life?.traffic?.all || []) if (c.x) l.push([c.x, c.z, 4.5]); return l; }
// those who are right before the camera, or between it and the rider
const before = (all, c, P, l) => all.filter(([x, z, r]) => { const ux = (P.x - c.x) / l, uz = (P.z - c.z) / l, a = (x - c.x) * ux + (z - c.z) * uz, b = Math.abs((x - c.x) * uz - (z - c.z) * ux), far = Math.hypot(x - c.x, z - c.z); return far < 1.3 || far < r && a > -.6 || a > 0 && a < l - .5 && b < 1; });

export function takePhoto(ride, { width = 1080, height = 1350, from = 'front' } = {}) {
  if (!ride.lost && !ride.still) { ride.dt = 0; ride.place(); } // the rider where they are at this moment, not at the last picture
  const w = ride.w, R = w.route, d = ride.dir, m = ride.rider.root.matrix.elements, P = new THREE.Vector3(m[12], m[13], m[14]); if (ride.lost || ride.still || ride.spin || ride.back?.u > -14 || w.tunnels.some(t => t.inside(P, 10))) return null;
  const all = crowd(ride), see = (SEE[R.place.land] || []).find(q => Math.hypot(q[0] - P.x, q[1] - P.z) < q[2]);
  let best = null; for (const [ahead, side, up, less] of see ? ROUND : from === 'back' ? BACK : FRONT) {
    const a = R.lane(ride.s + ahead * d, d, {}), off = R.hand * (ride.lat - side), c = new THREE.Vector3(a.x - a.fz * d * off, 0, a.z + a.fx * d * off); c.y = Math.max(a.y, w.terrain.height(c.x, c.z) - .2) + up;
    const dx = P.x - c.x, dz = P.z - c.z, l = Math.hypot(dx, dz) || 1, near = before(all, c, P, l), score = near.reduce((n, q) => n + (q[3] ? .15 : 1), 0) + (see ? 1 - ((see[0] - P.x) * dx + (see[1] - P.z) * dz) / l / Math.hypot(see[0] - P.x, see[1] - P.z) : shut(w, P.x, P.y + 1, P.z, dx / l, dz / l) + less); if (!best || score < best.score) best = { c, score, near };
  }
  const gone = best.near.map(q => q[3]?.root).filter(Boolean); // riders who would fill the picture step out of it
  const cam = w.camera, fov = cam.fov, most = w.q.maxPixels, out = document.createElement('canvas'); out.width = width; out.height = height;
  try {
    for (const o of gone) o.visible = false; w.q.maxPixels = Math.max(most, width * height); w.scale = 1; w.lift = 0; cam.fov = see ? 54 : 41; w.resize(width, height, 1);
    cam.position.copy(best.c); cam.up.set(0, 1, 0); const L = P.clone(); if (see) { /* turn a little that way, with the rider still well in it */ const x = P.x - best.c.x, z = P.z - best.c.z, a = Math.atan2(see[1] - best.c.z, see[0] - best.c.x) - Math.atan2(z, x), t = Math.max(-.17, Math.min(.17, Math.atan2(Math.sin(a), Math.cos(a)) * .5)); L.x = best.c.x + x * Math.cos(t) - z * Math.sin(t); L.z = best.c.z + x * Math.sin(t) + z * Math.cos(t); } cam.lookAt(L.x, L.y + .52, L.z); w.fresh(); w.draw(ride.t); out.getContext('2d').drawImage(ride.canvas, 0, 0, width, height);
  } finally { // everything back as it was, and that on the screen
    for (const o of gone) o.visible = true; w.q.maxPixels = most; cam.fov = fov; ride.resize(); ride.camera(0); w.fresh(); w.draw(ride.t); ride.seen = ride.late = 0; ride.last = performance.now();
  }
  return out;
}
