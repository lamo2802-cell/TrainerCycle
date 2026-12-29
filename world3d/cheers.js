// What the crowd at the race sounds like: recordings of real people (data/crowd.mp3, made by source/crowd/real/crowd.py; all CC0).
// Short pieces of clapping and cheering, never the same twice running, that begin when they like and die away by themselves.
// There is no steady sound under them: that became a drone.
const CHEER = [[.1, 4.7], [4.92, 4.7]], CLAP = [[9.75, 5], [14.88, 4.7], [19.7, 4.5], [24.32, 2.95], [27.4, 1.95]]; // where each begins, how long it is
export class Cheers {
  constructor() { this.clap = this.cheer = .2; this.was = 0; this.file = fetch(new URL('data/crowd.mp3', import.meta.url)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); }
  // snd: the ride's Sound, or null while it is off. near: 0 to 1, how much of a crowd there is here; pan: which side it stands on
  update(snd, near, pan, dt) {
    if (!snd) return; const A = snd.a, n = A.currentTime, r = Math.random;
    if (this.snd !== snd) { this.snd = snd; this.buf = null; this.file.then(f => f && A.decodeAudioData(f.slice(0))).then(b => { if (this.snd === snd) this.buf = b; }).catch(() => {});
      this.bus = A.createGain(); this.bus.gain.value = 0; this.far = A.createBiquadFilter(); this.far.type = 'lowpass'; this.far.Q.value = .3; this.far.frequency.value = 3000; this.bus.connect(this.far); this.far.connect(snd.out); this.pan = snd.pan(this.far); }
    if ((this.stale = (this.stale || 0) - dt) < 0) { this.stale = .05; this.bus.gain.setTargetAtTime(LOUD * near ** 1.2, n, .3); this.far.frequency.setTargetAtTime(2600 + 7000 * near, n, .4); this.pan?.pan.setTargetAtTime(pan, n, .4); }
    this.fresh = (this.fresh ?? 0) - dt; if (!this.buf || near < .06) { this.was = near; return; }
    // they cheer as you come up to them, and now and then after that
    if (near > .3 && this.was <= .3 && this.fresh < 0) this.cheer = Math.min(this.cheer, .3 * r()); this.was = near;
    if ((this.clap -= dt) < 0) { this.play(CLAP, 'c', .55 + .45 * r()); this.clap = (1.3 + 1.9 * r()) / (.45 + .55 * near); }
    if ((this.cheer -= dt) < 0) { this.play(CHEER, 'h', .8 + .35 * r()); this.cheer = 3.6 + 5 * r(); this.fresh = 3; }
  }
  play(L, key, loud) {
    const A = this.snd.a, r = Math.random; let k; do k = Math.floor(r() * L.length); while (L.length > 2 && k === this[key]); this[key] = k; const [at, len] = L[k], from = r() * Math.min(1.2, len * .25), s = A.createBufferSource(), g = A.createGain(), n = A.currentTime + .02;
    s.buffer = this.buf; s.playbackRate.value = .93 + .14 * r(); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(loud, n + .25); s.connect(g); g.connect(this.bus); s.start(n, at + from, len - from); s.onended = () => g.disconnect(); this.said = (this.said || 0) + 1;
  }
}
const LOUD = .085;
