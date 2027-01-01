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

// A strength session again: every exercise you did, one after the other, with its sets ticked off.
// moves: [{ name, img, sets, best }]: img an address or '', best: a new best was set on it
export function strengthFilm(moves){
  moves = moves.slice(0, 15); if (!moves.length) return null; const el = document.createElement('div'); el.className = 'fin-moves'; el.innerHTML = '<style>'
    + '.fin-moves{ position:absolute; left:0; right:0; margin:0 auto; top:38vh; bottom:7vh; display:flex; flex-wrap:wrap; align-content:center; justify-content:center; gap:var(--g); }'
    + '.fin-moves > div{ position:relative; width:var(--s); border-radius:calc(var(--s)*.09); overflow:hidden; background:#171D25; opacity:0; transform:translateY(30px) scale(.7); transition:opacity .22s ease-out, transform .45s cubic-bezier(.3,1.6,.5,1); }'
    + '.fin-moves > .on{ opacity:1; transform:none; } .fin-moves > .best::after{ content:""; position:absolute; inset:0; border:2px solid #E8B93D; border-radius:inherit; }'
    + '.fin-moves img{ display:block; width:100%; aspect-ratio:1; object-fit:cover; } .fin-moves p{ margin:0; aspect-ratio:1; display:flex; align-items:center; justify-content:center; padding:8%; text-align:center; font-size:calc(var(--s)*.13); font-weight:700; line-height:1.2; }'
    + '.fin-moves span{ display:flex; justify-content:center; flex-wrap:wrap; gap:calc(var(--s)*.035); padding:calc(var(--s)*.05) 6% calc(var(--s)*.075); } .fin-moves i{ width:calc(var(--s)*.07); height:calc(var(--s)*.07); border-radius:50%; background:#2A323D; transition:background .15s, transform .25s cubic-bezier(.3,2,.5,1); transform:scale(.6); } .fin-moves i.on{ background:#45D6C4; transform:none; } .fin-moves .best i.on{ background:#E8B93D; } .fin-moves{ transition:opacity .8s; } .fin-in .fin-moves{ opacity:.6; } .fin-in .fin-moves span, .fin-in .fin-moves > .best::after{ opacity:0; transition:opacity .4s; }</style>';
  // as large as fits: a tile is a picture with a row of dots under it
  const W = innerWidth * .92, H = innerHeight * .55, g = Math.max(8, Math.min(W, H) * .03); let s = 0, rows = 1; for (let c = 1; c <= moves.length; c++){ const r = Math.ceil(moves.length / c), fit = Math.min((W - g * (c - 1)) / c, (H - g * (r - 1)) / r / 1.22); if (fit > s){ s = fit; rows = r; } }
  s = Math.floor(Math.min(s, innerHeight * .4, 420)); const cols = Math.ceil(moves.length / rows);   // even rows: 5 and 4, not 7 and 2
  el.style.setProperty('--s', s+'px'); el.style.setProperty('--g', g+'px'); el.style.width = Math.ceil(cols * s + (cols - 1) * g + 1)+'px';
  const tiles = moves.map(m => { const d = document.createElement('div'), word = () => { const p = document.createElement('p'); p.textContent = m.name; return p; }; if (m.best) d.className = 'best'; if (m.img){ const i = new Image(); i.alt = ''; i.onerror = () => i.replaceWith(word()); i.src = m.img; d.append(i); } else d.append(word()); const dots = document.createElement('span'); dots.innerHTML = '<i></i>'.repeat(Math.min(8, m.sets)); d.append(dots); el.append(d); return [d, [...dots.children]]; });
  return { el, close(){}, frame(p){ const at = p * (tiles.length + .6); tiles.forEach(([d, dots], i) => { d.classList.toggle('on', at > i); dots.forEach((e, j) => e.classList.toggle('on', at > i + .35 + j / dots.length * .6)); }); } };
}
