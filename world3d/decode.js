// Unpacks the land tiles. Runs in a worker where it can (tiles-worker.js), on the page itself where it can't.
const cells = 256, rim = cells + 2;

export async function gunzip(u8) {
  if (u8[0] !== 0x1f || u8[1] !== 0x8b) return u8; // some hosts already undo the gzip on the way down
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
// heights are stored as the difference from their neighbours, low bytes first
export function heights(buf, n, step, off) {
  const N = n * n, q = new Uint16Array(N), h = new Float32Array(N);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const z = buf[i] | (buf[N + i] << 8), d = (z >> 1) ^ -(z & 1);
    q[i] = d + (x ? q[i - 1] : 0) + (y ? q[i - n] : 0) - (x && y ? q[i - n - 1] : 0); h[i] = q[i] * step + off;
  }
  return h;
}
// ground heights and normals without the rim, ready for the graphics card
function surface(r, res) {
  const H = new Float32Array(cells * cells), N = new Uint8Array(cells * cells * 4), s = 1 / (2 * res);
  for (let y = 0, o = 0; y < cells; y++) for (let x = 0, i = (y + 1) * rim + 1; x < cells; x++, i++, o++) {
    H[o] = r[i]; const gx = (r[i + 1] - r[i - 1]) * s, gz = (r[i + rim] - r[i - rim]) * s, l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    N[o * 4] = 127.5 - 126 * gx * l; N[o * 4 + 1] = 127.5 - 126 * gz * l; N[o * 4 + 2] = N[o * 4 + 3] = 255;
  }
  return [H, N];
}
async function pixels(bytes, n) { // n: the size wanted
  const b = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: n, height: n }) : new OffscreenCanvas(n, n), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(b, 0, 0, n, n); b.close(); return new Uint8Array(x.getImageData(0, 0, n, n).data.buffer);
}

// What people have made of the ground travels in the spare fourth channel: paving with the light map; with the cover map
// lawn above the middle value and sand below it.
const plain = (L, S) => { for (let i = 3; i < L.length; i += 4) L[i] = 0; for (let i = 3; i < S.length; i += 4) S[i] = 128; };
function used(L, S, U) {
  for (let i = 0; i < L.length; i += 4) L[i + 3] = U[i];
  const n = cells / 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * 2 * cells + x * 2) * 4, w = cells * 4, m = c => (U[k + c] + U[k + 4 + c] + U[k + w + c] + U[k + w + 4 + c]) / 4; S[(y * n + x) * 4 + 3] = Math.max(0, Math.min(255, 128 + m(1) / 2 - m(2) / 2)); }
}

export class Decoder {
  constructor(base, step, off, nearRes, farRes, photo) { Object.assign(this, { base, step, off, nearRes, farRes, photo }); // photo: cells across the colour of one detailed tile
    this.k = Math.round(farRes / nearRes); this.farCache = new Map(); }
  async open(path) {
    let last; for (let a = 0; a < 3; a++) {
      try { const r = await fetch(this.base + path); if (!r.ok) throw new Error(path + ' ' + r.status); const b = await r.arrayBuffer(), h = new Uint32Array(b, 0, 4), out = []; let o = 16; for (const n of h) if (n) { out.push(new Uint8Array(b, o, n)); o += n; } return out; } catch (e) { last = e; await new Promise(r => setTimeout(r, 400 * (a + 1) ** 2)); }
    }
    throw last;
  }
  far(i, j) {
    const k = i + '_' + j; let p = this.farCache.get(k); if (p) return p;
    p = (async () => { const f = await this.open(`f/${k}.bin`), r = heights(await gunzip(f[0]), rim, this.step, this.off), [L, S, A] = await Promise.all([pixels(f[1], cells), pixels(f[2], cells), pixels(f[3], cells)]); const [H, N] = surface(r, this.farRes); plain(L, S); return { r, H, N, L, S, A }; })();
    this.farCache.set(k, p); p.catch(() => this.farCache.delete(k)); if (this.farCache.size > 30) this.farCache.delete(this.farCache.keys().next().value); return p;
  }
  async near(i, j) {
    const f = await this.open(`n/${i}_${j}.bin`), u = new DataView(f[3].buffer, f[3].byteOffset).getUint32(0, true), r = heights(await gunzip(f[0]), rim, this.step, this.off);
    const [L, S, C, U] = await Promise.all([pixels(f[1], cells), pixels(f[2], cells / 2), pixels(f[3].subarray(4 + u), this.photo), u ? pixels(f[3].subarray(4, 4 + u), cells) : null]); if (U) used(L, S, U); else plain(L, S); const [H, N] = surface(r, this.nearRes); return { r, H, N, L, S, C };
  }
  // away from the road there is no detailed tile, so the wider map is smoothed up to the same size
  async fill(i, j) {
    const k = this.k, F = await this.far(Math.floor(i / k), Math.floor(j / k)), ox = (((i % k) + k) % k) * cells, oy = (((j % k) + k) % k) * cells, r = new Float32Array(rim * rim), L = new Uint8Array(cells * cells * 4), S = new Uint8Array(cells * cells), P = this.photo, C = new Uint8Array(P * P * 4);
    for (let y = 0, o = 0; y < rim; y++) for (let x = 0; x < rim; x++, o++) { const u = (x - .5 + ox) / k + .5, v = (y - .5 + oy) / k + .5, a = Math.min(rim - 2, Math.max(0, u | 0)), b = Math.min(rim - 2, Math.max(0, v | 0)), p = u - a, q = v - b, m = b * rim + a; r[o] = (F.r[m] * (1 - p) + F.r[m + 1] * p) * (1 - q) + (F.r[m + rim] * (1 - p) + F.r[m + rim + 1] * p) * q; }
    const up = (src, n, s, out) => { for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) { const u = Math.max(0, (ox + (x + .5) * s) / k - .5), v = Math.max(0, (oy + (y + .5) * s) / k - .5), a = Math.min(cells - 2, u | 0), b = Math.min(cells - 2, v | 0), p = Math.min(1, u - a), q = Math.min(1, v - b), m = (b * cells + a) * 4, w = cells * 4; for (let c = 0; c < 4; c++) out[o + c] = (src[m + c] * (1 - p) + src[m + 4 + c] * p) * (1 - q) + (src[m + w + c] * (1 - p) + src[m + w + 4 + c] * p) * q; } };
    up(F.L, cells, 1, L); up(F.S, cells / 2, 2, S); up(F.A, P, cells / P, C); const [H, N] = surface(r, this.nearRes); return { r, H, N, L, S, C };
  }
}
