// A ride through the 3D world: turns power into speed on the real gradient, follows the road, moves the camera and
// animates the rider. Used by majorca.html (power slider) and live.html (the trainer).
import { createWorld, QUALITY, KITS } from './world.js';
import * as THREE from './lib/three.module.min.js';

export const ROUTE_INFO = { name: 'Sa Calobra', place: 'Majorca' };
export const CAMERAS = [['chase', 'Behind'], ['close', 'Close up'], ['side', 'Side on'], ['front', 'In front'], ['helmet', 'Rider\'s eye'], ['drone', 'Drone']];
const G = 9.81;

// Steady-state physics with inertia: speed after dt seconds at this power on this slope
export function stepSpeed(v, watts, grade, mass, dt, limit = 25) {
  const n = Math.max(1, Math.ceil(dt / .25)), h = dt / n, sl = Math.sin(Math.atan(grade)), cs = Math.cos(Math.atan(grade));
  for (let i = 0; i < n; i++) { const drive = Math.max(0, watts) * .975 / Math.max(v, 1.2), a = (drive - mass * G * (sl + .004 * cs) - .5 * 1.2 * .32 * v * v) / (mass * 1.02); v = Math.max(0, v + a * h); if (v > limit) v = Math.max(limit, v - 3.2 * h); }
  if (watts > 5 && v < .9) v = .9; return v;
}

export function pickQuality() { // a starting point; the frame rate then fine-tunes the resolution
  try {
    const g = document.createElement('canvas').getContext('webgl2'); if (!g) return null; const e = g.getExtension('WEBGL_debug_renderer_info'), n = String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|software/i.test(n)) return 'low'; if (/RTX|Radeon (RX|Pro)|GTX 1[0-9]|Apple M\d/i.test(n)) return 'high'; if (/Adreno.*(6[0-4]\d|5\d\d|[34]\d\d)|Mali-(T|G[1-6]\d\b)|PowerVR/i.test(n)) return 'low'; if (/Adreno|Mali|Apple GPU|Xclipse/i.test(n)) return 'medium'; if (/Iris|Arc|Radeon|GeForce/i.test(n)) return 'medium'; return /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'low' : 'medium';
  } catch (_) { return 'low'; }
}

class Sound { // wind, sea, cicadas and freewheel, all synthesised
  constructor() { const A = this.a = new (window.AudioContext || window.webkitAudioContext)(), b = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.out = A.createGain(); this.out.gain.value = .5; this.out.connect(A.destination);
    const ch = (type, f, q) => { const s = A.createBufferSource(); s.buffer = b; s.loop = true; const l = A.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(l); l.connect(g); g.connect(this.out); s.start(0, Math.random() * 2); return { l, g }; };
    this.wind = ch('bandpass', 420, .5); this.sea = ch('lowpass', 520, .3); this.cic = ch('bandpass', 5200, 7); const o = A.createOscillator(), og = A.createGain(); o.type = 'square'; o.frequency.value = 38; og.gain.value = .5; const am = A.createGain(); am.gain.value = .5; this.cic.g.disconnect(); this.cic.g.connect(am); o.connect(og); og.connect(am.gain); am.connect(this.out); o.start(); this.fw = ch('highpass', 3500, .8); this.next = 0; }
  update(v, trees, sea, coast, t) { const n = this.a.currentTime, s = (p, x) => p.setTargetAtTime(x, n, .4); s(this.wind.g.gain, Math.min(.42, .02 + v * v * .0016)); s(this.wind.l.frequency, 260 + v * 45); s(this.sea.g.gain, sea * (.12 + .07 * Math.sin(t * .8))); s(this.cic.g.gain, trees * .07); if (coast && v > 1) { const rate = Math.min(60, v * 9); while (this.next < n + .1) { this.next = Math.max(this.next, n); this.fw.g.gain.setValueAtTime(.10, this.next); this.fw.g.gain.exponentialRampToValueAtTime(.0008, this.next + .012); this.next += 1 / rate; } } }
  close() { this.a.close(); }
}

export class RideWorld {
  static async create({ canvas, quality, sex = 'male', kit = 'green', partner = false, mass = 84, start = 'port', onProgress }) {
    const r = new RideWorld(); r.canvas = canvas; r.quality = quality && QUALITY[quality] ? quality : pickQuality() || 'low'; r.mass = mass; r.w = await createWorld({ canvas, quality: r.quality, onProgress }); r.rider = await r.w.addRider(sex, kit); if (partner) { r.mate = await r.w.addRider(sex === 'male' ? 'female' : 'male', kit === 'green' ? 'coral' : 'green'); }
    r.L = r.w.route.length; r.dir = start === 'top' ? 1 : -1; r.s = start === 'top' ? 60 : r.L - 60; r.v = 0; r.dist = 0; r.watts = 0; r.cad = 0; r.phase = 1.2; r.stand = 0; r.standWant = 0; r.standT = 0; r.view = 'chase'; r.t = 0; r.tick = 1 / 60; r.owed = 0; r.every = 1; r.gaps = []; r.beat = 0; r.seen = 0; r.late = 0; r.good = 0; r.tried = false; r.lat = 1.25; r.moving = false; r.climbed = 0; r.fade = 1; r.cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), init: false }; r.fps = 60; r.at = {}; r.ahead = {}; r.roll = 0; r.look = 0; r.scale = 1; r.slow = 0; r.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); r.lost = true; r.onLost?.(); }); r.resize(); r._rz = () => r.resize(); window.addEventListener('resize', r._rz); return r;
  }
  resize() { const b = this.canvas.parentElement.getBoundingClientRect(); if (b.width > 1 && b.height > 1) { this.w.scale = this.scale; this.w.lift = this.lift || 0; this.w.resize(b.width, b.height); } }
  // what the rider is doing now. moving=false holds them still (paused)
  set({ watts, cadence, moving }) { if (watts != null) this.watts = watts; if (cadence != null) this.cad = cadence; if (moving != null) this.moving = moving; }
  get grade() { return this.w.route.at(this.s, this.at).grade * this.dir; }
  get altitude() { return Math.max(0, this.w.route.at(this.s, this.at).y); }
  // how far to the top of the climb, or null when it's behind
  get toSummit() { const top = 2588; const d = (this.s - top) * -this.dir; return d > 0 ? d : null; }
  bendLimit() { let k = 0; for (let d = 4; d < 45; d += 8) { const a = this.w.route.at(this.s + d * this.dir, this.ahead), x = a.fx, z = a.fz; const b = this.w.route.at(this.s + (d + 8) * this.dir, this.ahead); k = Math.max(k, Math.abs(x * b.fz - z * b.fx) / 8); } return Math.min(18, Math.sqrt(4.4 / Math.max(k, .008))); }
  advance(dt) {
    const g = this.grade; if (this.moving) { this.v = stepSpeed(this.v, this.watts, g, this.mass, dt, this.bendLimit()); } else this.v = Math.max(0, this.v - 2.5 * dt);
    const d = this.v * dt; this.dist += d; if (g > 0) this.climbed += d * g; this.s += d * this.dir;
    if (!this.turn && (this.s < 45 && this.dir < 0 || this.s > this.L - 45 && this.dir > 0)) this.turn = 1;
    if (this.turn) { this.turn -= dt * 1.1; if (this.turn < .5 && !this.turned) { this.dir *= -1; this.s = Math.min(this.L - 50, Math.max(50, this.s)); this.turned = true; this.cam.init = false; } if (this.turn <= 0) { this.turn = 0; this.turned = false; } } this.fade = this.turn ? Math.min(1, Math.abs(this.turn - .5) * 2.6) : Math.min(1, this.fade + dt);
    // pedals: follow the cadence, coast when it drops away
    const c = this.moving ? this.cad : 0; this.cadS = (this.cadS ?? c) + (c - (this.cadS ?? c)) * Math.min(1, dt * 3); this.phase += this.cadS / 60 * 2 * Math.PI * dt; this.standT -= dt; if (this.standT <= 0) { const up = this.standWant; this.standWant = !up && g > .055 && this.cadS > 35 && this.cadS < 84 && Math.random() < (g > .085 ? .65 : .35) ? 1 : 0; this.standT = this.standWant ? 9 + Math.random() * 9 : 16 + Math.random() * 26; } if (this.cadS < 30) this.standWant = 0; this.stand += (this.standWant - this.stand) * Math.min(1, dt * 1.8);
    const a = this.w.route.at(this.s, this.at), x = a.fx, z = a.fz, b = this.w.route.at(this.s + 6 * this.dir, this.ahead), k = (x * b.fz - z * b.fx) * this.dir / 6 * this.dir; const want = Math.max(-.5, Math.min(.5, -Math.atan(this.v * this.v * k / G))) * .85 + Math.sin(this.phase) * .012; this.roll += (want - this.roll) * Math.min(1, dt * 4);
  }
  place() {
    const w = this.w, br = Math.sin(this.t * .7) * .07; w.seat(this.rider, this.s, this.dir, this.lat + br, this.roll); const e = this.stand * this.stand * (3 - 2 * this.stand); { const f = w.route.at(this.s + 16 * this.dir, this.ahead), tn = (this.at.fx * f.fz - this.at.fz * f.fx) * -1, idle = Math.max(0, Math.sin(this.t * .23) * Math.sin(this.t * .071 + 1) - .45) * (this.t % 90 < 45 ? 1 : -1); const want = Math.max(-.55, Math.min(.55, tn * .75 + idle)); this.look += (want - this.look) * .06; }
    const hard = Math.min(1, this.watts / 300), bt = this.t * (1.7 + hard * 1.6), breath = [this.look, .03 * Math.sin(this.t * .37) + .05 * e, (.0025 + .0035 * hard) * Math.sin(bt)]; this.rider.pose(this.phase, this.dist, e, this.roll, breath);
    if (this.mate) { const off = 1.6 + Math.sin(this.t * .11) * 1.5; w.seat(this.mate, Math.min(this.L - 5, Math.max(5, this.s + off * this.dir)), this.dir, this.lat - 1.55 + Math.sin(this.t * .5) * .06, 0); this.mate.pose(this.phase * .97 + 2.1, this.dist + off, 0, this.roll * .95); }
  }
  camera(dt) {
    const m = this.rider.root.matrix.elements, P = new THREE.Vector3(m[12], m[13], m[14]), X = new THREE.Vector3(m[0], 0, m[2]).normalize(); const a = this.w.route.at(this.s + this.dir * 9, this.ahead); const F = new THREE.Vector3(-m[8], 0, -m[10]).normalize(), Fa = new THREE.Vector3(a.fx * this.dir, 0, a.fz * this.dir), pitch = -m[9]; const g = this.grade, c = this.w.camera, p = new THREE.Vector3(), l = new THREE.Vector3(); let fov = 50, stiff = 3.2; const t = this.t;
    const narrow = c.aspect < 1; const mx = F.clone().lerp(Fa, .55).normalize();
    switch (this.view) {
      case 'close': p.copy(P).addScaledVector(mx, -3.1).addScaledVector(X, -.75); p.y += 1.75 - g * 3.1; l.copy(P).addScaledVector(mx, 6); l.y += 1.0 + g * 6; fov = 46; break;
      case 'side': p.copy(P).addScaledVector(X, -4.0).addScaledVector(F, .9 + Math.sin(t * .13) * 1.2); p.y += 1.15; l.copy(P).addScaledVector(F, .35); l.y += .85; fov = 42; break;
      case 'front': p.copy(P).addScaledVector(F, 5.8).addScaledVector(X, -1.9 + Math.sin(t * .1) * .5); p.y += 1.25 + g * 4.6; l.copy(P); l.y += .95; fov = 40; break;
      case 'helmet': p.copy(P).addScaledVector(F, .48); p.y += 1.62 + Math.sin(this.phase * 2) * .006; l.copy(P).addScaledVector(mx, 16); l.y += 1.0 + g * 16; fov = 62; stiff = 14; break;
      case 'drone': { const q = t * .045; p.copy(P).addScaledVector(F, -16 * Math.cos(q)).addScaledVector(X, -19 * Math.sin(q)); p.y += 11 + 4 * Math.sin(t * .07); l.copy(P).addScaledVector(F, 4); l.y += .6; fov = 46; stiff = 1.6; break; }
      default: p.copy(P).addScaledVector(mx, -5.4).addScaledVector(X, -.62); p.y += 2.05 - g * 5.4 * .9; l.copy(P).addScaledVector(mx, 9); l.y += 1.15 + g * 9; fov = 50;
    }
    if (narrow) fov = Math.min(78, fov * 1.32); const C = this.cam; if (!C.init) { C.p.copy(p); C.l.copy(l); C.off = p.clone().sub(P); C.lo = l.clone().sub(P); C.init = true; }
    // smooth the offset from the rider, not the position, so the rider never slides away at speed
    const k = 1 - Math.exp(-dt * stiff); C.off.lerp(p.sub(P), k); C.lo.lerp(l.sub(P), k); c.position.copy(P).add(C.off); C.l.copy(P).add(C.lo); const r = this.view === 'helmet' ? 0 : .55; const gy = this.w.terrain.height(c.position.x, c.position.z) + r; if (c.position.y < gy) c.position.y = gy; if (Math.abs(c.fov - fov) > .05) { c.fov += (fov - c.fov) * Math.min(1, k * 1.5); c.updateProjectionMatrix(); } c.up.set(0, 1, 0); if (this.view === 'helmet') c.up.addScaledVector(X, this.roll * -.45).normalize(); c.lookAt(C.l); this.w.focus.copy(P); this.w.focus.y += .8;
  }
  setView(v) { if (this.view !== v) { this.view = v; this.cam.init = false; } }
  setSound(on) { if (on && !this.snd) { try { this.snd = new Sound(); } catch (_) {} } else if (!on && this.snd) { this.snd.close(); this.snd = null; } }
  // draws one frame. The ride moves by whole screen refreshes, which is how long each picture is really on show;
  // the small difference from the clock is fed back in slowly
  frame(now) {
    if (this.lost) return; const raw = this.last ? (now - this.last) / 1000 : this.tick; this.last = now; let step = raw;
    if (raw < .25) { step = Math.max(1, Math.round(raw / this.tick)) * this.tick; this.owed += raw - step; const pay = this.owed * .03; this.owed -= pay; step += pay; } else this.owed = 0;
    const dt = Math.min(.1, step); this.t += dt; let left = Math.min(step, 5); while (left > 1e-4) { const q = Math.min(.1, left); this.advance(q); left -= q; } this.place(); this.camera(dt); this.w.fade = this.fade; this.w.draw(this.t);
    if (this.snd) { const p = this.at, o = this.w.plants?.look(p.x + 14, p.z + 9); this.snd.update(this.v, o ? Math.min(1, o.t + .12) : 0, Math.max(0, 1 - p.y / 90), this.cadS < 20, this.t); }
    if (raw < 1) this.fps += (1 / raw - this.fps) * .04;
  }
  // An even rhythm looks smoother than a higher but uneven one, so draw on every 1st, 2nd or 3rd screen refresh and
  // change that only when pictures keep arriving late.
  pace(now) {
    const gap = (now - this.was) / 1000; this.was = now;
    // how often the screen refreshes: measured on a few empty frames before the ride starts, later only ever corrected downwards
    if (gap > .004 && gap < .1) { this.gaps.push(gap); if (this.gaps.length > 60) this.gaps.shift(); this.beat++; if (this.beat === 16 || this.beat > 16 && !(this.beat & 31)) { const g = [...this.gaps].sort((a, b) => a - b), lo = g[g.length >> 2], one = g.filter(x => x > lo * .7 && x < lo * 1.4), v = one.reduce((a, b) => a + b, 0) / one.length; if (this.beat === 16 || v < this.tick * 1.1) { if (v < this.tick * .8) { this.every = 0; this.owed = 0; } this.tick = v; } } }
    if (this.beat < 16 && now - (this.began ||= now) < 700) return;
    const base = Math.max(1, Math.round(1 / 60 / this.tick)); if (this.every < base) { this.every = base; this.seen = this.late = 0; } // 60 a second is plenty
    const due = this.last ? Math.round((now - this.last) / 1000 / this.tick) : this.every; if (due < this.every) return;
    if (this.last && due < 20) { this.seen++; if (due > this.every) this.late++; }
    if (this.seen * this.every * this.tick > (this.t < 15 ? 1.5 : 3)) {
      const bad = this.late / this.seen; this.good = bad < .02 ? this.good + 1 : 0; this.seen = this.late = 0;
      if (bad > .05) {
        if (this.scale > .8) { this.scale = Math.max(.8, this.scale * .85); this.resize(); } else if ((this.every + 1) * this.tick < .052) this.every++; else if (this.scale > .6) { this.scale = Math.max(.6, this.scale * .85); this.resize(); }
      } else if (this.good > 8 && this.every > base && !this.tried) { this.tried = true; this.every--; this.good = 0; } // one try at going faster again
    }
    this.frame(now);
  }
  start() { if (this.raf) return; this.last = 0; this.was = 0; const f = n => { this.raf = requestAnimationFrame(f); this.pace(n); }; this.raf = requestAnimationFrame(f); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  profile(n = 200) { const o = []; for (let i = 0; i < n; i++) { const s = this.dir < 0 ? this.L * (1 - i / (n - 1)) : this.L * i / (n - 1); const a = this.w.route.at(s, this.ahead); o.push([a.y, a.grade * this.dir]); } return o; }
  get progress() { return this.dir < 0 ? 1 - this.s / this.L : this.s / this.L; }
  dispose() { this.stop(); this.setSound(false); window.removeEventListener('resize', this._rz); this.w.renderer.dispose(); this.w.renderer.forceContextLoss(); }
}
export { KITS, QUALITY };
