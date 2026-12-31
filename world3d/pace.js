// How fast a rider goes for the power they put in, on the road and in the estimate of how long a ride takes. No 3D code here.
const G = 9.81;
// one step of dt seconds at this power and slope. air: how much of the wind is left, less than 1 behind other riders
export function stepSpeed(v, watts, grade, mass, dt, limit = 25, brake = 3.2, air = 1) {
  const n = Math.max(1, Math.ceil(dt / .25)), h = dt / n, sl = Math.sin(Math.atan(grade)), cs = Math.cos(Math.atan(grade));
  for (let i = 0; i < n; i++) { const drive = Math.max(0, watts) * .975 / Math.max(v, 1.2), a = (drive - mass * G * (sl + .004 * cs) - .5 * 1.2 * .32 * air * v * v) / (mass * 1.02); v = Math.max(0, v + a * h); if (v > limit) v = Math.max(limit, v - brake * h); }
  if (watts > 5 && v < .9) v = .9; return v;
}
// the power it takes to go at speed v and gain `gain` metres a second every second
export const wattsFor = (v, grade, mass, air = 1, gain = 0) => { const sl = Math.sin(Math.atan(grade)), cs = Math.cos(Math.atan(grade)); return (mass * G * (sl + .004 * cs) + .5 * 1.2 * .32 * air * v * v + mass * 1.02 * gain) * Math.max(v, 1.2) / .975; };
// seconds from a to b along a route at a steady power. Nobody brakes for bends while pedalling, see bends() in ride.js
export function rideTime(route, a, b, watts, mass, air = 1) {
  const d = b < a ? -1 : 1, ds = 10, o = {}; let v = 6, t = 0;
  for (let s = a; (b - s) * d > 0; s += ds * d) {
    const dt = ds / Math.max(v, .9); t += dt; v = stepSpeed(v, watts, route.at(s, o).grade * d, mass, dt, 25, 3.2, air);
  }
  return t;
}
