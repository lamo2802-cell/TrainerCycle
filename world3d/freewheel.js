// The freewheel, made click by click on the sound card's own thread. Every tooth is timed from the wheel itself, so it slows as
// smoothly as the wheel does and each click keeps its own colour at any speed. (Loops of clicks, played faster and slower, are
// what a gear box sounds like: the colour slides down with the speed and jumps back up at the next loop.)
const TEETH = 36;
// how the pawls and the shell ring: Hz, how strong, how long (s). Short and high: a tick, not a clack
const RING = [[1720, .14, .0024], [3150, .55, .0019], [4480, 1, .0016], [5900, .7, .0012], [8100, .42, .0008]];

registerProcessor('freewheel', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'turns', defaultValue: 0, minValue: 0, maxValue: 40, automationRate: 'k-rate' }, { name: 'gain', defaultValue: 0, minValue: 0, maxValue: 2, automationRate: 'k-rate' }]; }
  constructor(o) {
    super(); const f = o.processorOptions?.tone || 1; this.seed = o.processorOptions?.seed || 4711; this.g = 0; this.hit = 0; this.edge = 0; this.n = 0;
    this.m = RING.map(([hz, a, t]) => { const w = 2 * Math.PI * hz * f / sampleRate, R = Math.exp(-1 / sampleRate / t); return { c: 2 * R * Math.cos(w), q: R * R, a: a * Math.sin(w), x: 0, y: 0 }; });
    // no two teeth are cut quite alike: how hard each lands, and how early or late
    this.teeth = Array.from({ length: TEETH }, () => [.7 + .3 * this.r(), .10 * (this.r() - .5)]); this.at = this.r(); this.wait = 1;
  }
  r() { return (this.seed = this.seed * 16807 % 2147483647) / 2147483647; }
  process(_, [[out]], p) {
    const gain = p.gain[0], turns = p.turns[0]; if (gain < 1e-4 && this.g < 1e-4) { this.g = 0; return true; }
    const step = turns * TEETH / sampleRate, m = this.m, soft = 1 / (1 + turns * TEETH / 260) ** .5, up = (gain - this.g) / out.length;
    for (let i = 0; i < out.length; i++) {
      let hit = 0; if ((this.wait -= step) <= 0) { const k = this.n = (this.n + 1) % TEETH, [v, late] = this.teeth[k], next = this.teeth[(k + 1) % TEETH][1]; hit = v * (.75 + .25 * this.r()) * soft; this.wait += 1 + next - late + .10 * (this.r() - .5); this.edge = hit; }
      let y = 0; for (let j = 0; j < m.length; j++) { const o = m[j], v = o.c * o.x - o.q * o.y + (hit ? hit * o.a * (.6 + .8 * this.r()) : 0); o.y = o.x; o.x = v; y += v; }
      // the steel edge of each click: a breath of noise, half a thousandth of a second
      if (this.edge > .001) { const w = this.r() * 2 - 1; y += (w - this.hit) * .32 * this.edge; this.hit = w; this.edge *= .955; }
      this.g += up; out[i] = y * this.g * .3;
    }
    return true;
  }
});
