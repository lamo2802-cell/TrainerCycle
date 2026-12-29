// The freewheel, tooth by tooth on the sound card's own thread. Each click is a real one, cut from a recording of a freewheel
// (data/freewheel.bin: freesound.org/people/stib/sounds/494328, free of rights), and is always played at its own speed. Only the
// time between them follows the wheel, so it slows as smoothly as the wheel does. (Never play a loop of clicks faster and slower:
// its colour slides with the speed and jumps back at the next loop, and that is what a gear box sounds like.)
const TEETH = 36;

registerProcessor('freewheel', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'turns', defaultValue: 0, minValue: 0, maxValue: 40, automationRate: 'k-rate' }, { name: 'gain', defaultValue: 0, minValue: 0, maxValue: 2, automationRate: 'k-rate' }]; }
  constructor(o) {
    super(); const { clicks, tone = 1, seed = 4711 } = o.processorOptions, [n, len] = clicks; this.seed = seed; this.g = 0; this.n = 0; this.on = [];
    // to this sound card's rate, once; tone below 1 is a deeper hub
    const step = 44100 / sampleRate * tone, size = Math.floor((len - 1) / step); this.clicks = Array.from({ length: n }, (_, k) => Float32Array.from({ length: size }, (_, i) => { const x = i * step, j = Math.floor(x), a = 2 + k * len + j; return (clicks[a] + (clicks[a + 1] - clicks[a]) * (x - j)) / 32768; }));
    // no two teeth are cut quite alike: which click each has, how hard it lands, how early or late
    this.teeth = Array.from({ length: TEETH }, () => [Math.floor(this.r() * n), .75 + .25 * this.r(), .12 * (this.r() - .5)]); this.wait = this.r();
  }
  r() { return (this.seed = this.seed * 16807 % 2147483647) / 2147483647; }
  process(_, [[out]], p) {
    const gain = p.gain[0], turns = p.turns[0]; if (gain < 1e-4 && this.g < 1e-4) { this.g = 0; this.on.length = 0; return true; }
    const step = turns * TEETH / sampleRate, soft = 1 / (1 + turns * TEETH / 260) ** .5, up = (gain - this.g) / out.length;
    for (let i = 0; i < out.length; i++) if ((this.wait -= step) <= 0) { const k = this.n = (this.n + 1) % TEETH, [c, v, late] = this.teeth[k]; this.on.push({ c: this.clicks[c], i: -i, v: v * (.85 + .15 * this.r()) * soft }); this.wait += Math.max(.5, 1 + this.teeth[(k + 1) % TEETH][2] - late + .12 * (this.r() - .5)); }
    for (const h of this.on) { const { c, v } = h; for (let i = Math.max(0, -h.i), e = Math.min(out.length, c.length - h.i); i < e; i++) out[i] += c[h.i + i] * v; h.i += out.length; }
    this.on = this.on.filter(h => h.i < h.c.length); for (let i = 0; i < out.length; i++) out[i] *= this.g += up;
    return true;
  }
});
