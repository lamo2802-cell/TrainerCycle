// The land, loaded in pieces. The island sits on one fixed grid: detailed tiles (576 m, 2.25 m cells) along the roads
// and wide tiles (3.5 km, 13.5 m cells) for the hills around them. Two windows of tiles follow the rider. Each window is
// one set of textures that wraps round, so moving on only replaces the row of tiles that has been left behind.
import * as THREE from './lib/three.module.min.js';
import { U } from './glsl.js';
import { Decoder, gunzip } from './decode.js';

const CELLS = 256, RIM = 258;

class Tiles { // hands decoding to a worker, or does it here if workers are not allowed
  constructor(args) {
    this.n = 0; this.wait = new Map(); this.local = new Decoder(...args);
    this.up = new Promise(done => {
      const fall = () => { if (this.w) { this.w.terminate(); this.w = null; } done(); for (const [, p] of this.wait) this.here(p); this.wait.clear(); };
      try { this.w = new Worker(new URL('./tiles-worker.js', import.meta.url), { type: 'module' }); this.w.onerror = fall; this.w.onmessage = ({ data: m }) => { if (m.ready) return done(); const p = this.wait.get(m.id); this.wait.delete(m.id); if (p) m.error ? p.bad(new Error(m.error)) : p.ok(m.t); }; this.w.postMessage({ init: args }); setTimeout(done, 2500); } catch (_) { this.w = null; done(); }
    });
  }
  here(p) { this.local[p.kind](p.i, p.j).then(p.ok, p.bad); }
  async get(kind, i, j) { await this.up; return new Promise((ok, bad) => { const p = { kind, i, j, ok, bad }; if (!this.w) return this.here(p); const id = ++this.n; this.wait.set(id, p); this.w.postMessage({ id, kind, i, j }); }); }
  close() { this.w?.terminate(); }
}

class Window { // a square of tiles around the rider, kept in wrap-around textures
  constructor(land, kind, res, slots, part, tex) { Object.assign(this, { land, kind, res, slots, part, tex }); this.size = CELLS / part * res; this.span = slots * this.size; this.lo = null; this.held = new Map(); this.reach = 0; this.file = res * CELLS; }
  // part: how many slots one file fills along each side
  update(x, z) {
    const s = this.slots, a = x / this.size - s / 2, b = z / this.size - s / 2;
    if (this.lo && Math.abs(a - this.lo[0]) < .62 && Math.abs(b - this.lo[1]) < .62) return false;
    this.lo = [Math.round(a), Math.round(b)]; this.want = new Set();
    const [i0, j0] = this.lo, f = v => Math.floor(v / this.part), list = [];
    for (let j = f(j0); j <= f(j0 + s - 1); j++) for (let i = f(i0); i <= f(i0 + s - 1); i++) { const k = i + '_' + j; this.want.add(k); list.push([Math.hypot((i + .5) * this.file - x, (j + .5) * this.file - z), i, j, k]); }
    for (const k of this.held.keys()) if (!this.want.has(k)) this.held.delete(k);
    list.sort((p, q) => p[0] - q[0]); const jobs = []; let fresh = false;
    for (const [, i, j, k] of list) { const h = this.held.get(k); if (!h) { this.held.set(k, { i, j }); jobs.push(this.land.fetch(this, i, j, k)); } else if (h.t) { this.place(h); } fresh = true; }
    this.pending = Promise.all(jobs); return fresh;
  }
  // which of a file's slots are inside the window and not on the graphics card yet
  place(h) {
    const p = this.part, n = CELLS / p, [i0, j0] = this.lo, s = this.slots; h.up ||= new Map();
    for (const [k, v] of h.up) if (v.x < i0 || v.y < j0 || v.x >= i0 + s || v.y >= j0 + s) h.up.delete(k);
    for (let b = 0; b < p; b++) for (let a = 0; a < p; a++) { const x = h.i * p + a, y = h.j * p + b, k = b * p + a; if (x < i0 || y < j0 || x >= i0 + s || y >= j0 + s || h.up.has(k)) continue; const v = { x, y, left: this.tex.length }; h.up.set(k, v); for (const q of this.tex) this.land.queue.push({ w: this, h, v, q, a, b, n }); }
  }
  // how far from the rider the window is complete
  measure(x, z) {
    const [i0, j0] = this.lo, s = this.size, e = this.span; let r = Math.min(x - i0 * s, z - j0 * s, i0 * s + e - x, j0 * s + e - z);
    for (const h of this.held.values()) for (let b = 0; b < this.part; b++) for (let a = 0; a < this.part; a++) { const i = h.i * this.part + a, j = h.j * this.part + b; if (i < i0 || j < j0 || i >= i0 + this.slots || j >= j0 + this.slots || h.up?.get(b * this.part + a)?.left === 0) continue; r = Math.min(r, Math.hypot(Math.max(0, i * s - x, x - (i + 1) * s), Math.max(0, j * s - z, z - (j + 1) * s))); }
    return r;
  }
  tile(x, z) { return this.held.get(Math.floor(x / this.file) + '_' + Math.floor(z / this.file))?.t; }
  height(t, x, z) { const f = this.file, u = (x - Math.floor(x / f) * f) / this.res + .5, v = (z - Math.floor(z / f) * f) / this.res + .5, i = Math.min(RIM - 2, u | 0), j = Math.min(RIM - 2, v | 0), a = u - i, b = v - j, k = j * RIM + i, d = t.r; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + RIM] * (1 - a) + d[k + RIM + 1] * a) * b; }
}

export class Land {
  static async open(folder, renderer, aniso, lite) { // lite: the photo at half size
    const l = new Land(); l.r = renderer; l.queue = []; l.arrive = []; const m = l.info = await fetch(folder + 'land.json').then(r => { if (!r.ok) throw new Error('land ' + r.status); return r.json(); });
    l.tiles = new Tiles([new URL(folder, location.href).href, m.step, m.off, m.near.res, m.far.res, lite ? CELLS / 2 : CELLS]); l.have = new Set(m.near.tiles);
    const bin = async f => gunzip(new Uint8Array(await fetch(folder + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); })));
    const [bd, bk] = await Promise.all([bin('bounds.bin'), bin('back.bin')]); l.back = bk; l.pyramid(new Int16Array(bd.buffer, bd.byteOffset, bd.byteLength >> 1), m.bounds);
    const mk = (n, float, o = {}) => { const t = new THREE.DataTexture(float ? new Float32Array(n * n) : new Uint8Array(n * n * 4), n, n, float ? THREE.RedFormat : THREE.RGBAFormat, float ? THREE.FloatType : THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = float ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; t.magFilter = float ? THREE.NearestFilter : THREE.LinearFilter; t.generateMipmaps = !float; t.anisotropy = float ? 1 : aniso; t.needsUpdate = true; renderer.initTexture(t); t.image.data = null; t.n = n; return t; };
    const set = (u, t) => { U[u].value = t; return t; };
    l.near = new Window(l, 'near', m.near.res, 8, 1, [{ k: 'H', t: set('uNearH', mk(2048, 1)) }, { k: 'N', t: set('uNearN', mk(2048)) }, { k: 'L', t: set('uNearL', mk(2048)) }, { k: 'S', t: set('uNearS', mk(1024)), half: 1 }, { k: 'C', t: set('uNearC', mk(lite ? 1024 : 2048)), half: lite }]);
    l.far = new Window(l, 'far', m.far.res, 8, 2, [{ k: 'H', t: set('uFarH', mk(1024, 1)) }, { k: 'N', t: set('uFarN', mk(1024)) }, { k: 'L', t: set('uFarL', mk(1024)) }, { k: 'S', t: set('uFarS', mk(1024)) }, { k: 'A', t: set('uAlb', mk(1024)) }]);
    U.uGrid.value.set(1 / l.near.span, 1 / l.far.span, 2048, 1024); return l;
  }
  // lowest and highest ground in squares, for skipping what is out of view
  pyramid(b, m) {
    const { w, h } = m, n = w * h; let lo = new Float32Array(n), hi = new Float32Array(n); for (let i = 0; i < n; i++) { lo[i] = b[i] / 4 - 14; hi[i] = b[n + i] / 4 + 14; } this.pyr = [{ w, h, lo, hi }]; this.bx = m;
    while (this.pyr[this.pyr.length - 1].w > 2) { const p = this.pyr[this.pyr.length - 1], W = Math.ceil(p.w / 2), H = Math.ceil(p.h / 2), a = new Float32Array(W * H).fill(1e9), c = new Float32Array(W * H).fill(-1e9); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const k = (y >> 1) * W + (x >> 1), q = y * p.w + x; a[k] = Math.min(a[k], p.lo[q]); c[k] = Math.max(c[k], p.hi[q]); } this.pyr.push({ w: W, h: H, lo: a, hi: c }); }
  }
  range(x, z, s, out) {
    const m = this.bx, l = Math.min(this.pyr.length - 1, Math.max(0, Math.ceil(Math.log2(s / m.res)))), p = this.pyr[l], c = m.res * (1 << l), i0 = Math.max(0, Math.floor((x - m.x) / c)), i1 = Math.min(p.w - 1, Math.floor((x + s - m.x) / c)), j0 = Math.max(0, Math.floor((z - m.z) / c)), j1 = Math.min(p.h - 1, Math.floor((z + s - m.z) / c)); let a = 1e9, b = -1e9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * p.w + i; if (p.lo[k] < a) a = p.lo[k]; if (p.hi[k] > b) b = p.hi[k]; }
    if (a > b) { a = -60; b = 0; } out[0] = a; out[1] = b; return out;
  }
  async fetch(w, i, j, k) {
    const f = this.info.far, kind = w.kind === 'far' ? 'far' : this.have.has(k) ? 'near' : 'fill'; let t = null;
    const fi = w.kind === 'far' ? i : Math.floor(i / 6), fj = w.kind === 'far' ? j : Math.floor(j / 6); if (kind !== 'near' && (fi < f.i0 || fj < f.j0 || fi >= f.i0 + f.ni || fj >= f.j0 + f.nj)) return;
    try { t = await this.tiles.get(kind, i, j); } catch (e) { console.warn('land tile', k, e.message); if (w.want.has(k)) { w.held.delete(k); this.missed = (this.missed || 0) + 1; w.retry = performance.now() + 5000; } return; }
    const h = w.held.get(k); if (!h) return; if (kind === 'near') this.tread(t, i * w.file, j * w.file); h.t = t; w.place(h); if (w.kind === 'near') this.arrive.push([i * w.file, j * w.file, w.file]);
  }
  // car parks and paths count as road: no loose rock and no bumps on them. this.flat: plans as { x0, x1, z0, z1, in(x, z) }
  tread(t, X, Z) { for (const f of this.flat || []) for (const [d, n, c] of [[t.L, 256, 2], [t.S, 128, 0]]) { const r = 576 / n, i0 = Math.max(0, Math.floor((f.x0 - X) / r)), i1 = Math.min(n - 1, Math.ceil((f.x1 - X) / r)), j0 = Math.max(0, Math.floor((f.z0 - Z) / r)), j1 = Math.min(n - 1, Math.ceil((f.z1 - Z) / r)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (f.in(X + (i + .5) * r, Z + (j + .5) * r)) d[(j * n + i) * 4 + c] = 0; } }
  // one small upload at a time; budget is the number of tile textures this frame may send
  upload(budget) {
    const g = this.r.getContext(), st = this.r.state; let n = 0;
    while (n < budget && this.queue.length) {
      const j = this.queue.shift(), { w, h, v, q, a, b } = j; if (w.held.get(h.i + '_' + h.j) !== h || h.up.get(b * w.part + a) !== v) continue; n++;
      const c = q.half ? j.n / 2 : j.n, W = q.half ? CELLS / 2 : CELLS, s = w.slots, x = ((v.x % s) + s) % s * c, y = ((v.y % s) + s) % s * c, fl = q.k === 'H', d = h.t[q.k];
      st.activeTexture(g.TEXTURE0); st.bindTexture(g.TEXTURE_2D, this.r.properties.get(q.t).__webglTexture); this.flags(g); g.pixelStorei(g.UNPACK_ROW_LENGTH, W); g.pixelStorei(g.UNPACK_SKIP_PIXELS, a * c); g.pixelStorei(g.UNPACK_SKIP_ROWS, b * c);
      g.texSubImage2D(g.TEXTURE_2D, 0, x, y, c, c, fl ? g.RED : g.RGBA, fl ? g.FLOAT : g.UNSIGNED_BYTE, d); g.pixelStorei(g.UNPACK_ROW_LENGTH, 0); g.pixelStorei(g.UNPACK_SKIP_PIXELS, 0); g.pixelStorei(g.UNPACK_SKIP_ROWS, 0);
      v.left--; if (!fl) (this.stale ||= new Set()).add(q.t);
    }
    if (!n && this.stale?.size) for (const t of this.stale) { st.activeTexture(g.TEXTURE0); st.bindTexture(g.TEXTURE_2D, this.r.properties.get(t).__webglTexture); g.generateMipmap(g.TEXTURE_2D); this.stale.delete(t); if (budget < 50) break; }
    return n;
  }
  flags(g) { g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); }
  // everything around a point, used before the ride starts and after a jump
  async settle(x, z, onStep) { this.far.update(x, z); this.near.update(x, z); const all = [this.far, this.near], total = all.reduce((a, w) => a + w.held.size, 0); const t = setInterval(() => onStep?.(all.reduce((a, w) => a + [...w.held.values()].filter(h => h.t).length, 0) / total), 120); await Promise.all(all.map(w => w.pending)); clearInterval(t); while (this.upload(400)); this.upload(400); this.follow(x, z, 1); }
  follow(x, z, dt) {
    const now = performance.now(); for (const w of [this.far, this.near]) { if (w.retry && now > w.retry) { w.retry = 0; w.lo = null; } w.update(x, z); } this.upload(1);
    const a = Math.min(1880, this.near.measure(x, z)), b = Math.min(5800, this.far.measure(x, z)), u = U.uReach.value, k = Math.min(1, dt * .8); // draw in at once, widen gently
    const n = a < u.y ? a : u.y + (a - u.y) * k, f = b < u.z ? b : u.z + (b - u.z) * k; u.set(Math.max(1, n * .80), Math.max(2, n), Math.max(3, f));
  }
  ready(x, z) { return !!this.near.tile(x, z); }
  height(x, z) { const n = this.near.tile(x, z); if (n) return this.near.height(n, x, z); const f = this.far.tile(x, z); return f ? this.far.height(f, x, z) : -20; }
  // light (sun, sky, distance to the road) and cover (rock, trees, soil) at a point, 0..255
  sample(x, z, o) {
    let w = this.near, t = w.tile(x, z), n = 128; if (!t) { w = this.far; t = w.tile(x, z); n = 256; } if (!t) return null;
    const u = x / w.file - Math.floor(x / w.file), v = z / w.file - Math.floor(z / w.file), s = (Math.min(n - 1, v * n | 0) * n + Math.min(n - 1, u * n | 0)) * 4, a = Math.min(254.99, Math.max(0, u * 256 - .5)), b = Math.min(254.99, Math.max(0, v * 256 - .5)), i = a | 0, j = b | 0, p = a - i, q = b - j, k = (j * 256 + i) * 4, L = t.L, bl = c => (L[k + c] * (1 - p) + L[k + 4 + c] * p) * (1 - q) + (L[k + 1024 + c] * (1 - p) + L[k + 1028 + c] * p) * q;
    o.near = w === this.near; o.sun = L[k]; o.sky = L[k + 1]; o.d = o.near ? bl(2) / 255 * 40 : 40; o.r = t.S[s] / 255; o.t = t.S[s + 1] / 255; o.so = t.S[s + 2] / 255; o.paved = L[k + 3] / 255; const g = t.S[s + 3] - 128; o.lawn = Math.max(0, g / 127); o.sand = Math.max(0, -g / 128); return o;
  }
  close() { this.tiles.close(); }
}
