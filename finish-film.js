// The two seconds before the numbers: the whole ride again, as its power from start to finish. Each stretch has the colour of its
// zone, a new best lights up in gold where you rode it. Plain 2D canvas, so an old tablet can do it.
// A scene is { el, frame(p, t), close() }: p is how much of the ride has been played, t seconds since it began.
// The 3D World has one of its own, on the land (RideFilm in world-intro.js).
const ZONES = [[56, '#7A8798'], [76, '#4C8BF5'], [91, '#3DBE7A'], [106, '#E8B93D'], [121, '#F08A3C'], [151, '#E5484D'], [Infinity, '#B14AED']]; // the same as in live.html
const colour = pct => ZONES.find(z => pct < z[0])[1], ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

// samples: the saved rows of the ride; bests: [{ d, name }], new ones, d in seconds. Returns null when there is no power worth showing
export function powerFilm(samples, { ftp = 0, bests = [] } = {}){
  const rows = (samples || []).filter(r => r && r.power !== '' && r.power != null && r.elapsed != null), last = rows.length ? Number(rows[rows.length - 1].elapsed) : 0;
  if (last < 20 || !rows.some(r => Number(r.power) > 0)) return null;
  const el = document.createElement('canvas'), x = el.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight; el.width = W * dpr; el.height = H * dpr;
  const n = Math.max(40, Math.min(200, Math.round(W / 6), Math.floor(last / 2))), sum = new Float64Array(n), cnt = new Float64Array(n); for (const r of rows){ const i = Math.min(n - 1, Math.floor(Number(r.elapsed) / last * n)); sum[i] += Number(r.power) || 0; cnt[i]++; }
  const watts = Array.from(sum, (s, i) => cnt[i] ? s / cnt[i] : 0), near = watts.map((v, i) => (v * 2 + (watts[i - 1] ?? v) + (watts[i + 1] ?? v)) / 4) /* so that one block is one colour */, top = Math.max(...watts, ftp * 1.1), gold = bests.map(b => { const at = bestAt(rows, b.d); return at && [Math.floor(at[0] / last * n), Math.max(Math.floor(at[0] / last * n) + 1, Math.ceil(at[1] / last * n)), b.name]; }).filter(Boolean);
  const base = H * .7, tall = H * (W > H ? .3 : .4) /* clear of the clock */, w = W / n, high = i => 3 + watts[i] / top * tall, lit = i => gold.some(g => i >= g[0] && i < g[1]); let done = false;
  return { el, frame(p){
    if (done) return; done = p >= 1 && this.end > 14; this.end = p >= 1 ? (this.end || 0) + 1 : 0; // a few more pictures, until the last bars stand
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); const head = p * n + this.end * .8;
    for (let i = 0; i < n && i < head; i++){
      const k = ease((head - i) / 9), h = high(i) * k, c = lit(i) ? '#FFEDB5' : colour(near[i] / (ftp || top) * (ftp ? 100 : 110)); x.fillStyle = c; x.globalAlpha = lit(i) ? 1 : .72; x.fillRect(i * w, base - h, Math.max(1, w - 1), h);
      x.globalAlpha = .13; x.fillRect(i * w, base + 3, Math.max(1, w - 1), h * .35); // its reflection in the floor
    }
    // the name of each best, under the stretch it was ridden in, longest first and each on a line of its own
    x.textAlign = 'center'; x.textBaseline = 'top'; const size = Math.max(13, Math.min(W, H) * .024); x.font = '700 '+size+'px Inter, system-ui, sans-serif'; gold.slice().reverse().forEach((g, j) => { const k = ease((head - g[1]) / 10), half = x.measureText(g[2]).width / 2 + 8, y = base + 10 + j * size * 1.9; if (k <= 0) return; x.globalAlpha = k; x.fillStyle = '#FFEDB5'; x.fillRect(g[0] * w, y, (g[1] - g[0]) * w, 2); x.fillText(g[2], Math.max(half, Math.min(W - half, (g[0] + g[1]) / 2 * w)), y + 6 + (1 - k) * 8); });
    x.globalAlpha = 1; if (p >= 1) return; const X = p * W, i = Math.min(n - 1, Math.floor(p * n)), Y = base - high(i), g = x.createRadialGradient(X, Y, 0, X, Y, 46); g.addColorStop(0, 'rgba(231,236,242,.95)'); g.addColorStop(.12, 'rgba(69,214,196,.75)'); g.addColorStop(1, 'rgba(69,214,196,0)'); x.fillStyle = g; x.fillRect(X - 46, Y - 46, 92, 92);
    const l = x.createLinearGradient(0, Y, 0, base); l.addColorStop(0, 'rgba(231,236,242,.9)'); l.addColorStop(1, 'rgba(69,214,196,.1)'); x.fillStyle = l; x.fillRect(X - 1, Y, 2, base - Y);
  }, end:0, close(){} };
}
// where the best stretch of d seconds was: [from, to] in seconds of the ride
function bestAt(rows, d){
  let j = 0, s = 0, best = -1, at = null; for (let i = 0; i < rows.length; i++){
    s += Number(rows[i].power) || 0; while (Number(rows[i].elapsed) - Number(rows[j].elapsed) > d) s -= Number(rows[j++].power) || 0;
    if (Number(rows[i].elapsed) - Number(rows[j].elapsed) >= d * .9 && s / (i - j + 1) > best){ best = s / (i - j + 1); at = [Number(rows[j].elapsed), Number(rows[i].elapsed)]; }
  }
  return at;
}
