// The opening of TrainerCycle World, and the picture while a ride loads. Both are the real land of the place, from its heights
// (world3d/data/relief-*.bin, made by world3d/make-relief.mjs) and its map picture, with the roads lit up across it.
//   opening()    once a visit: the land rises out of the dark, every road is drawn, and the view drops into the start page
//   new Loader() after Ride: your own road is drawn as far as the loading has come, with its climbs by name
// Plain WebGL2, no three.js, so it is there long before the 3D world is. Without WebGL2 the words and the cover picture remain.
import { gunzip, heights } from './world3d/decode.js';

const N = 320, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// at: what the opening looks at, in metres; from: where it starts and ends, in degrees clockwise from south; up: heights drawn so many times too high; step: metres between contours
const LOOK = {
  mallorca:{ at:[-1000, -1000], wide:25000, from:[222, 190], up:2.4, step:100, sea:1, light:1.9 },
  broughton:{ at:[-1500, -500], wide:17000, from:[-38, -8], up:9, step:10, sea:0, light:2 },
  blyton:{ at:[-8800, 9600], wide:2600, from:[-40, -10], up:6, step:2, sea:0, light:1.9 },
  silverstone:{ at:[-60, 200], wide:2900, from:[-40, -10], up:6, step:2, sea:0, light:1.9 }
};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

const LAND = `uniform sampler2D uH; uniform vec4 uBox; uniform float uUp, uRise;
vec2 cell(vec2 p){ return ((p - uBox.xy) / uBox.zw * ${N - 1}. + .5) / ${N}.; }
float high(vec2 p){ return texture(uH, cell(p)).r; }`;
const GROUND_V = `#version 300 es
precision highp float; ${LAND} uniform mat4 uM; out vec2 vP;
void main(){ ivec2 c = ivec2(gl_VertexID % ${N}, gl_VertexID / ${N}); vP = uBox.xy + vec2(c) / ${N - 1}. * uBox.zw; gl_Position = uM * vec4(vP.x, texelFetch(uH, c, 0).r * uUp * uRise, vP.y, 1.); }`;
const GROUND_F = `#version 300 es
precision highp float; ${LAND} uniform sampler2D uMap; uniform vec4 uPic; uniform vec3 uEye, uSun; uniform vec2 uMid; uniform float uWave, uFar, uCam, uStep, uSea, uLight, uTime; in vec2 vP; out vec4 o;
void main(){
  vec2 k = (vP - uBox.xy) / uBox.zw, e = vec2(uBox.z / ${N}., 0.); float h = high(vP), far = distance(uEye, vec3(vP.x, h * uUp, vP.y));
  vec3 n = normalize(vec3((high(vP - e.xy) - high(vP + e.xy)) * uUp, 2. * e.x, (high(vP - e.yx) - high(vP + e.yx)) * uUp)); float lit = max(0., dot(n, uSun));
  vec2 m = (vP - uPic.xy) / uPic.zw; float water = uSea * (1. - smoothstep(.3, 3., h));
  vec3 pic = mix(mix(mix(vec3(.17, .235, .215), vec3(.44, .4, .37), smoothstep(60., 700., h)), vec3(.055, .115, .155), water), texture(uMap, m).rgb, smoothstep(0., .02, m.x));
  vec3 day = pic * uLight * mix(vec3(.42, .54, .76), vec3(1.3, 1.1, .88), lit); day = day / (1. + .42 * day * day);
  vec2 w = vP / uFar; w += .05 * vec2(sin(w.y * 9. + uTime * .5), sin(w.x * 7. - uTime * .4)); float glint = sin(w.x * 57. + sin(w.y * 31. + uTime) * 2.2 + uTime * .8) * sin(w.y * 93. + sin(w.x * 27. - uTime * .7) * 2.6); day += water * (vec3(.01, .03, .05) + vec3(.012, .03, .038) * smoothstep(.1, 1., glint));
  float c = h / uStep, d = fwidth(c), line = (1. - smoothstep(0., 1.4, abs(fract(c - .5) - .5) / max(d, 1e-4))) * (1. - smoothstep(.25, .8, d)) * (1. - water);
  float r = distance(vP, uMid) / uFar, front = uWave * 2.4, seen = smoothstep(front, front - .45, r), edge = exp(-pow((r - front + .1) / .1, 2.)) * step(.001, uWave) * (1. - smoothstep(1.9, 2.4, uWave * 2.4));
  vec3 ink = vec3(.27, .84, .77), col = day * seen + ink * line * (.55 * edge + .32 * (1. - seen) * smoothstep(front + .5, front, r) + .05) + ink * edge * .13;
  col = max(col, vec3(.05, .07, .095) * (1. - seen)); vec2 q = min(k, 1. - k); float a = smoothstep(0., mix(.1, .24, water), min(q.x, q.y)) * (1. - smoothstep(1.5, 2.9, far / uCam)); o = vec4(col * a, a);
}`;
const ROAD_V = `#version 300 es
precision highp float; ${LAND} uniform mat4 uM; uniform vec2 uPx; uniform float uWide, uLift; in vec3 aA, aB; out float vT, vS;
vec4 at(vec3 p){ return uM * vec4(p.x, (high(p.xy) * uUp + uLift) * uRise, p.y, 1.); }
void main(){
  vec4 a = at(aA), b = at(aB); float end = float(gl_VertexID >> 1), side = float(gl_VertexID & 1) * 2. - 1.; vT = mix(aA.z, aB.z, end); vS = side;
  if (a.w < 1. || b.w < 1.){ gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 d = (b.xy / b.w - a.xy / a.w) * uPx; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.); vec4 p = mix(a, b, end);
  p.xy += (vec2(-d.y, d.x) * side + d * (end * 2. - 1.) * .35) * uWide / uPx * p.w; gl_Position = p; }`;
const ROAD_F = `#version 300 es
precision highp float; uniform vec4 uInk; uniform float uTo, uGlow; in float vT, vS; out vec4 o;
void main(){ if (vT > uTo) discard; float s = abs(vS), head = exp(-(uTo - vT) * 90.) * step(uTo, .9999), a = uInk.a * (uGlow > .5 ? pow(1. - s, 2.) * (.5 + head) : smoothstep(1., .55, s)); o = vec4(mix(uInk.rgb, vec3(1.), head * .8) * a, a); }`;

// the land of a place, drawn from wherever the camera is put
export class Relief {
  constructor(canvas, place, base){
    this.c = canvas; this.place = place; this.key = place.map.file.replace(/^data\/(map-)?(.*)\.webp$/, '$2'); this.look = LOOK[this.key] || LOOK.mallorca; this.roads = []; this.rise = this.wave = 1; this.time = 0; this.sun = unit([-.5, .5, -.6]);
    const gl = this.gl = canvas.getContext('webgl2', { antialias:true, premultipliedAlpha:true, powerPreference:'high-performance' }); if (!gl) throw new Error('no WebGL2');
    const m = place.map; this.pic = [m.x, m.z, m.size, m.size * m.h / m.w]; const west = m.west || 0; this.box = [m.x - west, m.z, m.size + west, this.pic[3]]; /* the land, a little wider than its picture where a road asks for it */ this.base = base; this.M = new Float32Array(16);
  }
  async load(){
    const m = this.place.map, gl = this.gl, get = async f => { const r = await fetch(this.base+f); if (!r.ok) throw new Error(f+' '+r.status); return r; };
    const [h, img] = await Promise.all([get('data/relief-'+this.key+'.bin').then(r => r.arrayBuffer()).then(b => gunzip(new Uint8Array(b))).then(b => heights(b, N, .05, -60)), get(m.file).then(r => r.blob()).then(createImageBitmap)]);
    if (this.gone) return; this.h = h; this.ground = this.program(GROUND_V, GROUND_F); this.line = this.program(ROAD_V, ROAD_F);
    const tex = (unit, set) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); set(); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); };
    tex(0, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, N, N, 0, gl.RED, gl.FLOAT, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); });
    tex(1, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }); img.close();
    const q = new Uint32Array((N - 1) * (N - 1) * 6); let o = 0; for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++){ const i = y * N + x; q[o++] = i; q[o++] = i + N; q[o++] = i + 1; q[o++] = i + 1; q[o++] = i + N; q[o++] = i + N + 1; }
    this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, q, gl.STATIC_DRAW); gl.bindVertexArray(null); this.count = o; this.ok = true;
  }
  program(v, f){
    const gl = this.gl, p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]){ const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'aA'); gl.bindAttribLocation(p, 1, 'aB'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;){ const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u };
  }
  // pts: [x, y, z] every two metres along a road, in the order it is ridden
  road(pts, { mine = false } = {}){
    const gl = this.gl, every = Math.max(1, Math.min(30, Math.round(pts.length / 400))), p = pts.filter((_, i) => i % every === 0 || i === pts.length - 1), d = new Float32Array(p.length * 3); p.forEach((q, i) => d.set([q[0], q[2], i / (p.length - 1)], i * 3));
    const r = { mine, n:p.length - 1, to:0, va:gl.createVertexArray() }; gl.bindVertexArray(r.va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    for (const i of [0, 1]){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 12, i * 12); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); this.roads.push(r); return r;
  }
  height(x, z){ const [X, Z, w, d] = this.box, i = clamp(Math.round((x - X) / w * (N - 1)), 0, N - 1), j = clamp(Math.round((z - Z) / d * (N - 1)), 0, N - 1); return this.h ? this.h[j * N + i] * this.look.up * this.rise : 0; }
  // looking at a point: from which side (degrees), how steeply down, and how many metres round it must fit. lift moves it up or down the screen
  aim(x, z, from, down, wide, lift = 0){
    const c = this.c, dpr = Math.min(devicePixelRatio || 1, this.sharp || 1.5), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr); if (c.width !== w || c.height !== h){ c.width = w; c.height = h; }
    const asp = w / Math.max(1, h), t = Math.tan(19 * Math.PI / 180), far = wide / t / Math.min(1, asp * 1.05), a = from * Math.PI / 180, e = down * Math.PI / 180, at = [x, this.height(x, z), z];
    const eye = [x + Math.sin(a) * Math.cos(e) * far, at[1] + Math.sin(e) * far, z + Math.cos(a) * Math.cos(e) * far]; eye[1] = Math.max(eye[1], this.height(eye[0], eye[2]) + wide * .08);
    const k = unit(sub(eye, at)), r = unit(cross([0, 1, 0], k)), u = cross(k, r), n = far * .02, f = far * 6, A = (f + n) / (n - f), B = 2 * f * n / (n - f), tr = [-dot(r, eye), -dot(u, eye), -dot(k, eye)], M = this.M;
    for (let i = 0; i < 4; i++){ const R = i < 3 ? r[i] : tr[0], V = i < 3 ? u[i] : tr[1], K = i < 3 ? k[i] : tr[2]; M[i * 4] = R / (t * asp); M[i * 4 + 1] = V / t - lift * K; M[i * 4 + 2] = A * K + (i === 3 ? B : 0); M[i * 4 + 3] = -K; }
    this.eye = eye; this.mid = [x, z]; this.far = far; this.size = [w, h];
  }
  // where a place on the land is on the screen, in parts of its width and height
  seen(x, z){ const y = this.height(x, z), M = this.M, f = i => M[i] * x + M[4 + i] * y + M[8 + i] * z + M[12 + i], w = f(3); return w > 0 ? [f(0) / w * .5 + .5, .5 - f(1) / w * .5] : null; }
  draw(){
    if (!this.ok || this.gone) return; const gl = this.gl, L = this.look, [w, h] = this.size; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const common = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix4fv(u.uM, false, this.M); gl.uniform4fv(u.uBox, this.box); gl.uniform1f(u.uUp, L.up); gl.uniform1f(u.uRise, this.rise); gl.uniform1i(u.uH, 0); return u; };
    let u = common(this.ground); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    gl.uniform1f(u.uCam, this.far); gl.uniform1i(u.uMap, 1); gl.uniform4fv(u.uPic, this.pic); gl.uniform3fv(u.uEye, this.eye); gl.uniform3fv(u.uSun, this.sun); gl.uniform2fv(u.uMid, this.waveAt || this.mid); gl.uniform1f(u.uFar, this.waveFar || this.far); gl.uniform1f(u.uWave, this.wave); gl.uniform1f(u.uStep, L.step); gl.uniform1f(u.uSea, L.sea); gl.uniform1f(u.uLight, L.light); gl.uniform1f(u.uTime, this.time);
    gl.bindVertexArray(this.va); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
    u = common(this.line); gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform2f(u.uPx, w / 2, h / 2); const px = Math.max(1, Math.min(w, h * 1.3) / 800);
    const pass = (r, wide, ink, glow, behind) => { gl.uniform1f(u.uLift, this.far * .0025); gl.uniform1f(u.uWide, wide * px); gl.uniform4fv(u.uInk, ink); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uTo, r.to); if (behind) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(r.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.n); };
    for (const r of this.roads) if (r.to > 0){
      gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); pass(r, r.mine ? 15 : 8, [.27, .84, .77, r.mine ? .75 : .45], 1, false);
      gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (r.mine) pass(r, 2, [.27, .84, .77, .35], 0, true); pass(r, r.mine ? 2.8 : 1.5, r.mine ? [.55, .96, .9, 1] : [.36, .87, .8, .85], 0, false);
    }
    gl.depthMask(true); gl.bindVertexArray(null);
  }
  close(){ this.gone = true; this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
}

// calls back once a picture, with a time that does not leap when the page has been busy
function run(f){ let id = 0, was = 0, t = 0; const go = now => { t += was ? Math.min(.1, (now - was) / 1000) : 0; was = now; id = requestAnimationFrame(go); f(t); }; id = requestAnimationFrame(go); return () => cancelAnimationFrame(id); }

// ---- opening the section ----
// box: #opening in world.html, there from the first picture; roads: a promise of all rides; ride: the one picked last
export function opening(box, { base, place, ride, roads }){
  const all = box.querySelector('canvas'); let stop = () => {}, land = null, over = false; const html = document.documentElement;
  const end = quick => { if (over) return; over = true; removeEventListener('keydown', key, true); box.classList.add('over'); if (quick) box.classList.add('quick'); setTimeout(() => { stop(); land?.close(); box.remove(); html.classList.remove('opening'); }, quick ? 350 : 950); };
  const key = e => { if (e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); end(true); };
  box.addEventListener('click', () => end(true)); addEventListener('keydown', key, true);
  const late = setTimeout(() => end(), 3200); // the land has not come: the words were enough
  (async () => {
    try { land = new Relief(all, place, base); await land.load(); } catch (e){ console.warn('opening', e); return; }
    if (over) return; clearTimeout(late); const L = land.look, lines = []; let to = null; land.waveAt = L.at; land.waveFar = L.wide * 2.2;
    roads.then(rs => { if (over || land.gone) return; for (const r of rs) if (r.place === place && !r.ride.tt) lines.push(land.road(r.p, { mine:r.id === ride })); const m = rs.find(r => r.id === ride); if (m) to = m.at(m.length * .5, {}); }).catch(() => {});
    let lit = null; box.classList.add('on'); setTimeout(() => end(), 5500); /* however slowly it is drawn */ stop = run(t => {
      const dive = ease(2, 3.6, t), k = dive, turn = ease(0, 3.4, t), at = to || { x:L.at[0], z:L.at[1] }; land.time = t; land.rise = ease(.15, 1.7, t); land.wave = ease(0, 2.1, t) * 1.05;
      const s = mix(-.9, .7, turn); land.sun = unit([s, mix(.22, .75, turn), -.55]); if (lines.length && lit === null) lit = Math.max(.75, t); if (lit !== null) lines.forEach((r, i) => { r.to = ease(0, 1, clamp((t - lit - (r.mine ? 0 : .1 + i % 7 * .06)) / 1.35)); });
      land.aim(mix(L.at[0], at.x, k), mix(L.at[1], at.z, k), mix(L.from[0], L.from[1], turn), mix(56, 26, ease(0, 3.6, t)), L.wide * mix(1.15, 1, turn) * mix(1, .16, k), mix(.34, .2, k)); land.draw(); if (t > 2.95) end();
    });
  })();
}

// ---- while a ride loads ----
// route: what is ridden; start: where, in metres along the road; dir: 1 or -1; title and facts: the words
export class Loader {
  constructor({ base, route, start, dir, title, facts }){
    const b = this.box = document.createElement('div'); b.className = 'wi wi-load'; b.setAttribute('role', 'status'); b.innerHTML = '<canvas aria-hidden="true"></canvas><div class="wi-names" aria-hidden="true"></div><div class="wi-foot"><b></b><span></span><div class="wi-bar"><i></i></div><small></small></div>';
    const [name, sub] = b.querySelector('.wi-foot').children; name.textContent = title; sub.textContent = facts; this.bar = b.querySelector('i'); this.small = b.querySelector('small'); this.p = this.shown = 0; this.progress(0); document.body.append(b); b.offsetWidth; b.classList.add('on');
    this.ready = this.begin(base, route, start, dir).catch(e => console.warn('loader', e)); // without the land the words and the bar do
  }
  progress(p){ this.p = Math.max(this.p, p); const n = Math.round(this.p * 100); this.small.textContent = n < 100 ? 'Loading '+n+'%' : 'Nearly there'; this.bar.style.transform = 'scaleX('+this.p+')'; }
  async begin(base, route, start, dir){
    const land = this.land = new Relief(this.box.querySelector('canvas'), route.place, base); land.sharp = 1; await land.load(); if (this.over) return;
    const P = route.p, i0 = clamp(Math.round(start / route.length * (P.length - 1)), 0, P.length - 2), way = dir > 0 ? P.slice(i0) : P.slice(0, i0 + 1).reverse(), pts = route.circuit || way.length < 3 ? (dir > 0 ? P : P.slice().reverse()) : way, road = land.road(pts, { mine:true });
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, wide = Math.max(land.box[2] * .02, Math.hypot(x1 - x0, z1 - z0) * .5), from = land.look.from[1] + 30, calm = still(), names = this.names(route, land, pts, start, dir);
    land.waveAt = [mx, mz]; land.waveFar = wide * 2.6; let was = 0, heavy = 0; this.box.classList.add('lit'); this.stop = run(t => {
      const dt = t - was; if (dt < (this.out ? 0 : heavy > 8 ? .24 : .03)) return; was = t; if (t > 1 && dt > .09 && heavy < 99) heavy++; /* the graphics chip is needed for the world itself: thirty pictures a second, and four where it has its hands full */ this.shown += (this.p - this.shown) * (1 - Math.exp(-dt * 3)); road.to = Math.max(.004, this.out ? 1 : this.shown); land.time = calm ? 0 : t; land.rise = calm ? 1 : ease(0, 1.1, t); land.wave = calm ? 1 : ease(0, 1.6, t);
      if (this.out) this.outT = Math.min(1, (this.outT || 0) + dt / .8); const k = calm ? 0 : Math.pow(this.outT || 0, 2); land.sun = unit([-.55, .5, -.6]);
      land.aim(mix(mx, pts[0][0], k), mix(mz, pts[0][2], k), from - (calm ? 0 : Math.min(60, t * 2.2)), mix(44, 24, k), wide * mix(1.3, .14, k), .36); land.draw(); names(road.to);
    });
  }
  // the ends of the road and its longest climbs, each shown as the line gets there
  names(route, land, pts, start, dir){
    const box = this.box.querySelector('.wi-names'), L = route.length, along = s => route.circuit ? 0 : (dir > 0 ? (s - start) / (L - start) : (start - s) / start), list = [];
    const add = (name, s, k) => { const t = along(s); if (t < -.001 || t > 1.001 || list.some(o => o.name === name)) return; const p = route.at(s, {}), e = document.createElement('span'); e.textContent = name; box.append(e); list.push({ name, t, k, x:p.x, z:p.z, e }); };
    if (!route.circuit && !route.ride.tt){ add(route.ends[dir > 0 ? 1 : 0], dir > 0 ? L : 0, 0); for (const c of route.climbsFor(dir).slice().sort((a, b) => Math.abs(b.b - b.a) - Math.abs(a.b - a.a)).slice(0, 4)) add(c.name, c.b, 1); }
    let size = null; return to => {
      const W = this.box.clientWidth, H = this.box.clientHeight; size ||= list.map(o => o.e.offsetWidth); const put = [];
      list.forEach((o, i) => { const p = land.seen(o.x, o.z), w = size[i]; if (!p){ o.e.className = ''; return; } const x = clamp(p[0] * W, w / 2 + 12, W - w / 2 - 12), y = p[1] * H - 14, hit = y < 40 || y > H * .8 || put.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 + 8 && Math.abs(q[1] - y) < 28); if (!hit) put.push([x, y, w]); o.e.className = !hit && to >= o.t - .002 ? 'on' : ''; o.e.style.transform = 'translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-100%)'; });
    };
  }
  // the world is there: down to the start of the road, and into the ride
  done(){ this.progress(1); this.out = true; this.box.classList.add('over'); setTimeout(() => this.close(), 900); }
  close(){ if (this.over) return; this.over = true; this.stop?.(); this.land?.close(); this.box.remove(); }
}

// ---- the ride again, when it is saved (a scene for finish.js, see finish-film.js) ----
// rows: the recorded points, with lat and lng. The view follows the line from the start, then draws back until all of it is there
export class RideFilm {
  static async make({ base, route, rows }){
    const f = new RideFilm(), put = rows.filter(r => r.lat != null && r.lng != null), step = Math.max(1, Math.floor(put.length / 1500)), pts = put.filter((_, i) => i % step === 0 || i === put.length - 1).map(r => place(route, Number(r.lat), Number(r.lng)));
    if (pts.length < 3) return null; f.el = document.createElement('canvas'); const land = f.land = new Relief(f.el, route.place, base); await land.load(); f.pts = pts; f.line = land.road(pts, { mine:true });
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); f.mid = [(x0 + x1) / 2, (z0 + z1) / 2]; f.wide = Math.max(land.box[2] * .02, Math.hypot(x1 - x0, z1 - z0) * .5); f.head = pts[0].slice(); return f;
  }
  frame(p, t){
    const { land, pts, mid, wide } = this, i = p * (pts.length - 1), a = pts[Math.floor(i)], b = pts[Math.min(pts.length - 1, Math.floor(i) + 1)], k = i % 1, h = this.head; for (const j of [0, 2]) h[j] += (mix(a[j], b[j], k) - h[j]) * (t < .05 ? 1 : .14); // the view comes along a little behind the line
    const back = ease(.45, 1, p); land.time = t; land.waveAt = mid; this.line.to = Math.max(.003, p); land.sun = unit([-.55, .55, -.6]);
    land.aim(mix(h[0], mid[0], back), mix(h[2], mid[1], back), land.look.from[1] + 36 - Math.min(t, 11) * 6, mix(34, 48, back), wide * mix(.42, 1.3, back), mix(-.1, 0, back)); land.waveFar = land.far * 3; land.draw();
  }
  close(){ this.land.close(); }
}
// a latitude and longitude as metres of the world: the other way round from Route.lonlat, by trying and correcting
function place(route, lat, lng){
  let x = route.p[0][0], z = route.p[0][2]; for (let n = 0; n < 4; n++){ const [a, o] = route.lonlat(x, z), c = Math.cos(a * Math.PI / 180); x += (lng - o) * 111320 * c; z -= (lat - a) * 111320; } return [x, 0, z];
}
