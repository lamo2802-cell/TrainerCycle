// What you hear, all of it made here: the click of the freewheel, chain, tyres, wind, birds, cicadas, sea and the riders
// near you. The bike comes first: the wind stays under it at any speed.
const TEETH = 40, WHEEL = 2.11, STEP = 1.1; // clicks in a turn of the wheel, metres in a turn, from one loop's speed to the next
const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const buffer = (A, n, f) => { const b = A.createBuffer(1, Math.max(1, Math.round(n)), A.sampleRate); f(b.getChannelData(0), A.sampleRate); return b; };
const add = (d, at, x) => { at = Math.round(at); for (let i = 0; i < x.length; i++) d[(at + i) % d.length] += x[i]; };
const norm = (d, to) => { let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m) for (let i = 0; i < d.length; i++) d[i] *= to / m; };

// one click of a pawl: a hard tick, and the hub shell that rings with it
const click = (sr, r, f = 1) => { const n = Math.round(sr * .016), o = new Float32Array(n); for (const [q, a, t] of [[1480, .30, .0042], [2730, .75, .0034], [4180, 1, .0024], [6350, .55, .0015], [8800, .28, .0009]]) { const w = q * f * 2 * Math.PI / sr, p = r() * 6; for (let i = 0; i < n; i++) o[i] += a * Math.sin(w * i + p) * Math.exp(-i / sr / t); } for (let i = 0; i < sr * .0007; i++) o[i] += (r() * 2 - 1) * .9 * (1 - i / sr / .0007); return o; };

// Birds, each a function of time that gives what is heard: [seconds, sample(t, i)]. Tones are kept in phase while they glide
const song = (A, len, notes, { air = 0, seed = 3, echo = .16 } = {}) => buffer(A, (len + .5) * A.sampleRate, (d, sr) => {
  const r = rng(seed); for (const [at, dur, f0, f1, amp = 1, wob = 0, rate = 0, harm = 0] of notes) { let p = 0; const n = Math.round(dur * sr), s = Math.round(at * sr); for (let i = 0; i < n && s + i < d.length; i++) { const u = i / n, f = f0 + (f1 - f0) * u + wob * Math.sin(2 * Math.PI * rate * i / sr); p += 2 * Math.PI * f / sr; const e = Math.sin(Math.PI * Math.min(1, u * 1.0)) ** .7; d[s + i] += e * amp * (Math.sin(p) + harm * Math.sin(2 * p) + harm * .6 * Math.sin(3 * p) + air * (r() * 2 - 1)); } }
  for (const [t, g] of [[.043, echo], [.097, echo * .7], [.171, echo * .5]]) { const k = Math.round(t * sr); for (let i = d.length - 1; i >= k; i--) d[i] += d[i - k] * g; } norm(d, .5); });
const BIRDS = {
  sparrow: (A, r) => { const n = 3 + Math.floor(r() * 4), l = []; let t = 0; for (let i = 0; i < n; i++) { const f = 3300 + r() * 900; l.push([t, .035, f, f + 1300, .8], [t + .035, .05, f + 1300, f - 500, 1]); t += .19 + r() * .16; } return song(A, t, l); },
  tit: (A, r) => { const l = [], f = 4100 + r() * 500, n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) l.push([i * .31, .11, f + 900, f + 860, 1], [i * .31 + .14, .13, f, f - 40, .8]); return song(A, n * .31, l); },
  blackbird: (A, r) => { const l = []; let t = 0, f = 1700 + r() * 500; for (let i = 0; i < 6; i++) { const q = 1500 + r() * 1200, d = .12 + r() * .2; l.push([t, d, f, q, 1, r() < .4 ? 70 : 0, 28, .06]); f = q; t += d * (.95 + r() * .4); } for (let i = 0; i < 6; i++) { const q = 3600 + r() * 2200; l.push([t, .045, q, q * (.8 + r() * .5), .35]); t += .055; } return song(A, t, l, { echo: .24 }); },
  pigeon: A => song(A, 3.6, [0, 1.75].flatMap(o => [[o, .20, 455, 470, .7], [o + .27, .44, 505, 480, 1], [o + .76, .33, 480, 465, .8], [o + 1.20, .16, 470, 465, .6], [o + 1.42, .26, 465, 440, .6]].map(n => [...n, 5, 22, .12])), { air: .07, echo: .12 }),
  lark: (A, r) => { const l = []; let t = 0; while (t < 6) { const f = 2700 + r() * 2600, n = 2 + Math.floor(r() * 5), g = f * (.8 + r() * .5); for (let i = 0; i < n; i++) { l.push([t, .042, f, g, .5 + .5 * Math.sin(t)]); t += .055; } t += r() * .03; } return song(A, 6, l, { echo: .06 }); },
  rook: (A, r) => { const l = [], n = 2 + Math.floor(r() * 2); for (let i = 0; i < n; i++) for (const [k, a] of [[1, .5], [2, .9], [3, 1], [4, .6], [5, .4]]) l.push([i * .55, .30, 330 * k, 285 * k, a, 14 * k, 63]); return song(A, n * .55, l, { air: .12, echo: .22 }); },
  finch: (A, r) => { const l = []; let t = 0; for (let i = 0; i < 9; i++) { const f = 3400 + r() * 2600; l.push([t, .05, f, f * (.85 + r() * .4), .5 + r() * .5]); t += .07 + r() * .05; } return song(A, t, l); },
  hoopoe: A => song(A, 1, [[0, .15, 560, 545, 1, 0, 0, .1], [.24, .15, 560, 545, 1, 0, 0, .1], [.48, .16, 560, 540, 1, 0, 0, .1]], { air: .04, echo: .25 }),
};
// who sings where: in trees and gardens, or over open fields
const PLACES = { britain: { trees: ['blackbird', 'tit', 'pigeon', 'sparrow', 'tit', 'pigeon'], open: ['lark', 'rook', 'lark', 'sparrow'], gap: 8 }, south: { trees: ['finch', 'tit', 'hoopoe', 'blackbird'], open: ['finch', 'sparrow', 'lark'], gap: 12 } };

export class Sound {
  constructor({ british = false, context } = {}) {
    const A = this.a = context || new (window.AudioContext || window.webkitAudioContext)(), sr = A.sampleRate, r = this.r = rng(7919); A.resume?.().catch?.(() => {});
    this.out = A.createGain(); this.out.gain.value = 1.2; const lim = A.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 4; lim.attack.value = .004; lim.release.value = .16; this.out.connect(lim); lim.connect(A.destination);
    // noise, white and brown: brown falls off towards the top as moving air does
    const white = buffer(A, sr * 4, d => { for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; }), brown = buffer(A, sr * 5, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = v * .985 + (r() * 2 - 1) * .13; d[i] = v; } for (let i = 0; i < sr / 4; i++) { const t = i / (sr / 4), j = d.length - 1 - i; d[j] = d[j] * t + d[Math.round(sr / 4) - i] * (1 - t); } norm(d, .8); });
    const loop = (buf, ...fs) => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; let n = s; const f = fs.map(([type, hz, q, db]) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; if (db) b.gain.value = db; n.connect(b); n = b; return b; }); const g = A.createGain(); g.gain.value = 0; n.connect(g); g.connect(this.out); s.start(0, r() * buf.duration); return { s, f, g: g.gain, node: g }; };
    this.wind = loop(brown, ['highpass', 170, .5], ['lowpass', 300, .3]); this.tyre = loop(white, ['bandpass', 620, .55], ['lowpass', 2100, .4]); this.sea = loop(brown, ['lowpass', 620, .3]); this.swish = loop(white, ['bandpass', 1500, .7]);
    this.pan = (n, x = 0) => { if (!A.createStereoPanner) { n.connect(this.out); return null; } const p = A.createStereoPanner(); p.pan.value = x; try { n.disconnect(); } catch (_) {} n.connect(p); p.connect(this.out); return p; }; this.side = this.pan(this.swish.node);
    // the chain: a soft whirr that swells a little with each leg. Never a click for every tooth: 70 even clicks a second are
    // the sound of an engine, and it revs with the legs. Eight turns of the cranks long at 90 a minute, so nothing seems to repeat
    const turn = 60 / 90, chain = buffer(A, sr * turn * 8, d => { for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * (.8 + .2 * Math.sin(i / sr / turn * 4 * Math.PI)); norm(d, .7); });
    this.chain = loop(chain, ['bandpass', 3100, .8], ['lowpass', 5200, .4]);
    // the freewheel: a loop for each speed, so that no click ever comes late; one plays, and gives way softly to the next
    this.loops = this.wheel(r); const hub = f => { const h = { g: A.createGain(), f, k: -1, on: null }; h.pan = this.pan(h.g); return h; }; this.mine = hub(1); this.theirs = hub(.87);
    if (british) this.cic = null; else { this.cic = loop(buffer(A, sr * 2, d => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (r() * 2 - 1) * (.6 + .25 * Math.sin(2 * Math.PI * 6 * t) + .15 * Math.sin(2 * Math.PI * .5 * t)); /* a shimmer: a faster, even beat would drone */ } }), ['bandpass', 5100, 5]); }
    this.air = PLACES[british ? 'britain' : 'south']; this.made = {}; this.sing = 2; this.gust = 0; this.free = 0; this.was = 1; this.click = buffer(A, sr * .05, d => { const c = click(sr, r, .62); add(d, 0, c); add(d, sr * .011, c.map(x => x * .5)); norm(d, .8); });
  }
  wheel(r) {
    const o = [], A = this.a, sr = A.sampleRate; for (let i = 0; i < 38; i++) { const rate = 13 * STEP ** i, tips = Array.from({ length: TEETH }, () => .68 + .32 * r()), len = Math.max(1, Math.round(rate * .8 / TEETH)) * TEETH, a = rate ** -.30;
      const b = buffer(A, sr * len / rate, d => { const c = [0, 1, 2].map(() => click(sr, r, .985 + .03 * r())), two = Math.min(.0055, .36 / rate) * sr; for (let k = 0; k < len; k++) { const v = a * tips[k % TEETH], at = k * d.length / len, x = c[k % 3]; add(d, at, x.map(q => q * v)); add(d, at + two, x.map(q => q * v * .45)); } }); o.push({ rate, b }); } return o;
  }
  // rate: clicks a second, gain: 0 for silent
  spin(h, rate, gain, n) {
    const A = this.a, off = () => { if (!h.on) return; const { s, g } = h.on; g.gain.setTargetAtTime(0, n, .018); s.stop(n + .15); s.onended = () => g.disconnect(); h.on = null; h.k = -1; }; if (gain <= 0) return off();
    const x = Math.log(Math.max(rate / h.f, 5) / this.loops[0].rate) / Math.log(STEP), k = Math.max(0, Math.min(this.loops.length - 1, Math.round(x))); if (!h.on || k !== h.k && Math.abs(x - h.k) > .6) { off(); const s = A.createBufferSource(), g = A.createGain(); s.buffer = this.loops[k].b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(gain, n, .018); s.playbackRate.value = rate / this.loops[k].rate; s.connect(g); g.connect(h.g); s.start(n, this.r() * s.buffer.duration); h.on = { s, g }; h.k = k; return; }
    h.on.g.gain.setTargetAtTime(gain, n, .04); h.on.s.playbackRate.setTargetAtTime(Math.max(.3, Math.min(1.7, rate / this.loops[h.k].rate)), n, .05);
  }
  bird(n, trees) {
    const l = trees > .3 || this.r() < .2 ? this.air.trees : this.air.open, name = l[Math.floor(this.r() * l.length)], set = this.made[name] ||= []; if (set.length < 3) set.push(BIRDS[name](this.a, this.r)); const A = this.a, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), far = .25 + .75 * this.r(); s.buffer = set[Math.floor(this.r() * set.length)]; s.playbackRate.value = (name === 'pigeon' || name === 'hoopoe' || name === 'rook' ? .95 : .72) + .08 * this.r(); /* the small birds sing lower than real ones: high notes are piercing from a phone */ f.type = 'lowpass'; f.frequency.value = 1500 + 2300 * far; g.gain.value = (name === 'pigeon' ? .10 : name === 'hoopoe' ? .06 : name === 'lark' ? .035 : .06) * far; s.connect(f); f.connect(g); g.connect(this.out); this.pan(g, this.r() * 1.7 - .85); s.start(n); s.onended = () => g.disconnect();
  }
  // o: v: metres a second, cad, watts, trees and sea: how near, 0 to 1, moving, shelter: 0 to 1, near: { v, coast, pan } riders beside you, pass: { gain, pan } somebody coming by
  update(o, dt) {
    const n = this.a.currentTime, to = (p, x, t = .25) => p.setTargetAtTime(x, n, t), { v, cad = 0 } = o, k = v / 10; if ((this.stale = (this.stale ?? 0) - dt) > 0) return; this.stale = .045; dt = .045;
    this.gust += ((this.r() - .5) * .9 - this.gust * .35) * dt; const push = 1 + Math.max(-.35, Math.min(.35, this.gust * 1.6));
    to(this.wind.g, Math.min(.16, .012 + .062 * k ** 1.6) * push * (1 - .4 * (o.shelter || 0)), .5); to(this.wind.f[1].frequency, 210 + 190 * Math.min(2, k), .5);
    to(this.tyre.g, Math.min(.05, .034 * Math.min(1, v / 2) * (.35 + .65 * k)), .2); to(this.tyre.f[0].frequency, 420 + 240 * k, .3); to(this.sea.g, (o.sea || 0) * (.10 + .05 * Math.sin((this.t = (this.t || 0) + dt) * .8)), .6); if (this.cic) to(this.cic.g, (o.trees || 0) * .03, .8);
    // pedalling: the chain. Not pedalling: the freewheel, at once
    const on = cad > 14, hub = v / WHEEL * TEETH; to(this.chain.g, on ? (.013 + .008 * Math.min(1, (o.watts || 0) / 320)) * Math.min(1, cad / 45) : 0, on ? .12 : .03); if (on) to(this.chain.s.playbackRate, Math.max(.35, Math.min(1.5, cad / 90)), .1);
    const coast = !on && v > .7 ? 1 : 0; this.spin(this.mine, hub, coast * (.10 + .05 * Math.max(0, 1 - this.free / 6)), n); if (this.free > .5 && on && v > .7) { const s = this.a.createBufferSource(), g = this.a.createGain(); s.buffer = this.click; g.gain.value = .22; s.connect(g); g.connect(this.out); s.start(n); } this.free = coast ? this.free + dt : 0; // the pawls bite when you pedal again
    const e = o.near; this.spin(this.theirs, e ? e.v / WHEEL * TEETH * .9 : 5, e ? e.coast * .07 : 0, n); if (e && this.theirs.pan) to(this.theirs.pan.pan, e.pan, .3);
    const p = o.pass; to(this.swish.g, p ? p.gain * .10 : 0, .08); if (p && this.side) to(this.side.pan, p.pan, .1);
    if (o.moving !== false && (this.sing -= dt) < 0) { this.sing = this.air.gap * (.4 + 1.3 * this.r()); this.bird(n + .05, o.trees || 0); }
  }
  close() { this.a.close(); }
}
