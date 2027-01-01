// Makes the small relief of each place for the opening of TrainerCycle World (../world-intro.js) from the wide land tiles:
// the heights under the place's map picture, n x n points, stored like the land tiles (heights() in decode.js).
// Run again when the land or the window of a map changes: node world3d/make-relief.mjs
import fs from 'node:fs'; import zlib from 'node:zlib';
import { PLACES } from './route-info.js'; import { heights } from './decode.js';
const here = new URL('.', import.meta.url).pathname, N = 320, RIM = 258, OFF = -60, STEP = .05;
for (const p of new Set(Object.values(PLACES))) {
  const dir = here + (p.land || 'land/'), m = JSON.parse(fs.readFileSync(dir + 'land.json')), F = m.far.res * 256, have = new Map();
  const tile = (i, j) => { const k = i + '_' + j; if (!have.has(k)) { const f = `${dir}f/${k}.bin`; let h = null; if (fs.existsSync(f)) { const b = fs.readFileSync(f), n = b.readUInt32LE(0); h = heights(unzip(b.subarray(16, 16 + n)), RIM, m.step, m.off); } have.set(k, h); } return have.get(k); };
  const unzip = b => b[0] === 0x1f ? zlib.gunzipSync(b) : b, bk = m.back, back = (() => { try { return unzip(fs.readFileSync(dir + 'back.bin')); } catch (_) { return null; } })();
  const deep = p.map.size * p.map.h / p.map.w, west = p.map.west || 0, a = (p.map.size + west) / (N - 1), c = deep / (N - 1), q = new Uint16Array(N * N); let top = 0, missing = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // the average of a few points, so that no single crag decides
    let s = 0, n = 0; for (const u of [-.3, 0, .3]) for (const v of [-.3, 0, .3]) { const X = p.map.x - west + (x + u) * a, Z = p.map.z + (y + v) * c, i = Math.floor(X / F), j = Math.floor(Z / F), t = tile(i, j); if (!t) continue; const g = Math.min(256, (X - i * F) / m.far.res + .5) | 0, h = Math.min(256, (Z - j * F) / m.far.res + .5) | 0; s += Math.max(0, t[h * RIM + g]); n++; }
    if (!n) missing++; const h = n ? s / n : 0; top = Math.max(top, h); q[y * N + x] = Math.round((h - OFF) / STEP);
  }
  const out = Buffer.alloc(N * N * 2); for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const d = q[i] - (x ? q[i - 1] : 0) - (y ? q[i - N] : 0) + (x && y ? q[i - N - 1] : 0), z = ((d << 1) ^ (d >> 31)) & 0xffff; out[i] = z & 255; out[N * N + i] = z >> 8; }
  const back2 = heights(out, N, STEP, OFF); let worst = 0; for (let i = 0; i < N * N; i++) worst = Math.max(worst, Math.abs(back2[i] - (q[i] * STEP + OFF)));
  const file = p.map.file.replace(/^data\/(map-)?(.*)\.webp$/, 'data/relief-$2.bin'), z = zlib.gzipSync(out, { level: 9 }); fs.writeFileSync(here + file, z);
  console.log(p.name, file, Math.round(z.length / 1024) + ' KB', 'top', Math.round(top) + ' m', 'outside the land', missing, 'error', worst.toFixed(3));
}
