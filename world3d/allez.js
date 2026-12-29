// "Allez! Allez!": what people shout at a rider on a climb. Ten voices in data/allez.mp3, made by source/crowd/allez.py:
// they call when they like, over one another, from the side they stand on, and never in time.
const CALLS = [[0.08, 1.59], [1.79, 1.3], [3.21, 1.17], [4.5, 1.81], [6.43, 1.23], [7.78, 1.59], [9.49, 1.27], [10.88, 1.58], [12.58, 1.77], [14.47, 1.48]]; // where each begins, how long it is
export class Allez {
  constructor() { this.wait = .4; this.last = []; this.file = fetch(new URL('data/allez.mp3', import.meta.url)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); }
  // snd: the ride's Sound, or null while it is off. near: 0 to 1, how much of a crowd there is on the climb; pan: which side
  update(snd, near, pan, dt) {
    if (!snd) return; if (this.snd !== snd) { this.snd = snd; this.buf = null; this.file.then(f => f && snd.a.decodeAudioData(f.slice(0))).then(b => { if (this.snd === snd) this.buf = b; }).catch(() => {}); }
    if (!this.buf || near < .08 || (this.wait -= dt) > 0) return; const r = Math.random, A = snd.a, n = A.currentTime; this.wait = (.5 + 1.3 * r()) / (.45 + near);
    let k; do k = Math.floor(r() * CALLS.length); while (this.last.includes(k)); this.last = [k, ...this.last].slice(0, 4);
    const close = .35 + .65 * r() ** 1.5, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), [at, len] = CALLS[k]; s.buffer = this.buf; s.playbackRate.value = .94 + .13 * r(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = 1500 + 3200 * close * Math.min(1, near * 1.3);
    g.gain.value = LOUD * close * near ** .8; s.connect(f); f.connect(g); g.connect(snd.out); snd.pan(g, Math.max(-.85, Math.min(.85, pan + (r() - .5) * .7))); s.start(n + .02, at, len); s.onended = () => { g.disconnect(); }; this.said = (this.said || 0) + 1;
  }
}
const LOUD = .16;
