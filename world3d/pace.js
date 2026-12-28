// How fast a rider goes for the power they put in, on the road and in the estimate of how long a ride takes. No 3D code here.
const G = 9.81;
// one step of dt seconds at this power and slope
export function stepSpeed(v, watts, grade, mass, dt, limit = 25) {
  const n = Math.max(1, Math.ceil(dt / .25)), h = dt / n, sl = Math.sin(Math.atan(grade)), cs = Math.cos(Math.atan(grade));
  for (let i = 0; i < n; i++) { const drive = Math.max(0, watts) * .975 / Math.max(v, 1.2), a = (drive - mass * G * (sl + .004 * cs) - .5 * 1.2 * .32 * v * v) / (mass * 1.02); v = Math.max(0, v + a * h); if (v > limit) v = Math.max(limit, v - 3.2 * h); }
  if (watts > 5 && v < .9) v = .9; return v;
}
// seconds from a to b along a route at a steady power, slowing down for the bends as the ride does
export function rideTime(route, a, b, watts, mass) {
  const d = b < a ? -1 : 1, ds = 10, o = {}, turn = 4, n = route.n - 1; let v = 6, t = 0;
  for (let s = a; (b - s) * d > 0; s += ds * d) {
    const i = Math.max(0, Math.min(n, Math.round(s / route.step))), f = route.f[i], e = route.f[Math.max(0, Math.min(n, i + turn * d))], k = Math.abs(f[0] * e[1] - f[1] * e[0]) / (turn * route.step);
    const dt = ds / Math.max(v, .9); t += dt; v = stepSpeed(v, watts, route.at(s, o).grade * d, mass, dt, Math.min(18, Math.sqrt(4.4 / Math.max(k, .008))));
  }
  return t;
}
