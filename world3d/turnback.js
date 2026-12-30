// Turning round in the road: at the end of a road, at home after a loop, or with the button over the ride. The rider brakes, moves over
// to the edge, swings round in a half circle and rides back along the other side. Nothing is hidden or skipped.
// One length measures all of it: u, metres ridden since the half circle began (below 0 on the way to it).
const SPEED = 2.5, BRAKE = 1.35, SIDE = 12; // metres a second in the turn; how hard to brake; metres over which to change sides
const soft = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

export class TurnBack {
  // at: where on the ride to turn. loop: the road from home is also the road back home, so the next lap begins here
  // lead, tail: metres to the first and the last of a group
  constructor(route, at, dir, { loop = false, lat = 1.25, width = 2.35, lead = 0, tail = 0 } = {}) { this.lead = lead; this.tail = tail; this.route = route; this.s = at; this.dir = dir; this.loop = loop; this.lat = lat; this.r = width; this.arc = Math.PI * width; this.u = 0; this.half = false; }
  // how early to begin
  static room(v) { return Math.max(SIDE + 1, (v * v - SPEED * SPEED) / (2 * BRAKE) + 3); }
  // the most speed allowed here
  get cap() { const u = this.u + this.lead, out = this.u - this.arc; return u < 0 ? Math.sqrt(SPEED * SPEED - 2 * BRAKE * u) : out < 0 ? SPEED : out < this.tail ? SPEED + out * .3 : 99; }
  // where someone is who has ridden u: { s, dir, lat, turn: how far round the bicycle points from the way along the road, to the left }
  // Past the middle everything is told in the new direction
  place(u, lat = this.lat, o = {}) {
    const a = Math.max(0, Math.min(Math.PI, u / this.r)), past = u > this.arc / 2, side = u < 0 ? soft(1 + u / SIDE) : u > this.arc ? soft(1 - (u - this.arc) / SIDE) : 1, wide = lat + (this.r - lat) * side, on = Math.max(0, -u), back = Math.max(0, u - this.arc), far = this.r * Math.sin(a);
    let s = this.s + this.dir * (far - on - back); if (past && this.loop) s = this.route.length - s; o.s = s; o.dir = past && !this.loop ? -this.dir : this.dir; o.past = past;
    o.lat = u <= 0 || u >= this.arc ? wide : this.r * Math.cos(a) * (past ? -1 : 1); o.turn = past ? a - Math.PI : a; return o;
  }
  get over() { return this.u > this.arc + SIDE + this.tail; }
}
