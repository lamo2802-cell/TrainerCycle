// What grows around Broughton: oak, ash and hawthorn, trimmed hedges along the roads and fields, wheat and barley, and the
// long grass, nettles and cow parsley of a country verge. It draws with the same machinery as plants.js.
import * as THREE from './lib/three.module.min.js';
import { drain } from './stream.js';
import { mode } from './glsl.js';
import { GOLD, YOUNG, rape } from './ground-britain.js';
import { Plants as Base, V, rng, h2, Build, puff, tuft } from './plants.js';

// a spreading broadleaved tree: a trunk that forks, and clumps of leaf round the outside of a domed crown
function broad(seed, { H, W, trunk, cells, clumps, leaf, base = .30, open = 0 }) {
  const R = rng(seed), B = new Build(), lean = V((R() - .5) * .06 * H, 0, (R() - .5) * .06 * H), fork = V(lean.x * .4, H * base, lean.z * .4), crown = V(lean.x, H * (base + (1 - base) * .48), lean.z);
  B.limb([V(0, -.7, 0), V(0, .25, 0), fork.clone().multiplyScalar(.5), fork, fork.clone().add(V(0, trunk, 0))], [trunk * 1.75, trunk * 1.15, trunk * .92, trunk * .82, trunk * .3], 0, 12, .11, .25); const n = 6; const tips = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * .7, up = .30 + R() * .42, e = V(lean.x + Math.cos(a) * W * .34, H * (base + (1 - base) * up), lean.z + Math.sin(a) * W * .34), m = fork.clone().lerp(e, .5).add(V(Math.cos(a) * .2, H * .05, Math.sin(a) * .2)); B.limb([fork, m, e], trunk * .55, trunk * .14, 6); tips.push(e); }
  B.limb([fork, crown.clone().add(V(R() - .5, 0, R() - .5)), V(lean.x, H * .86, lean.z)], trunk * .7, trunk * .1, 6);
  for (let i = 0; i < clumps; i++) { const y = 1 - 1.72 * (i + .5) / clumps, s = Math.sqrt(Math.max(.05, 1 - y * y)), a = i * 2.4 + R() * .6, k = .70 + R() * .30, c = V(lean.x + Math.cos(a) * s * W * .5 * k, crown.y + y * H * (1 - base) * .50 * k, lean.z + Math.sin(a) * s * W * .5 * k); if (R() < open) continue; puff(B, R, c, W * (.125 + R() * R() * .15), 30, leaf, cells, crown, W * .5, .72, .6, .55); }
  return { geo: B.geo(), h: H * 1.08, r: W * .62 };
}
// the same tree in winter: boughs that fork twice, and sprays of twigs all round the outside of the crown
function bareTree(seed, { H, W, trunk, base = .30 }, few) {
  const R = rng(seed), B = new Build(), lean = V((R() - .5) * .06 * H, 0, (R() - .5) * .06 * H), fork = V(lean.x * .4, H * base, lean.z * .4), crown = V(lean.x, H * (base + (1 - base) * .42), lean.z), rim = (a, y) => { const s = Math.sqrt(Math.max(.04, 1 - y * y)); return V(crown.x + Math.cos(a) * s * W * .5, crown.y + y * H * (1 - base) * .56, crown.z + Math.sin(a) * s * W * .5); };
  B.limb([V(0, -.7, 0), V(0, .25, 0), fork.clone().multiplyScalar(.5), fork], trunk * 1.25, trunk * .8, 9); const spray = (p, d, size, k = 1) => { const up = d.clone().add(V((R() - .5) * .5, .18 + R() * .25, (R() - .5) * .5)).normalize(); for (let i = 0; i < k; i++) { const rt = V(R() - .5, R() - .5, R() - .5).cross(up).normalize(), w = size * (.8 + R() * .4); B.card(p.clone().addScaledVector(up, -w * .30), up, rt, w, w, 10, d.clone().add(V(0, .3, 0)).normalize(), .8 + R() * .2, .25); } };
  const n = 8, kids = few ? 5 : 8, sz = W * (few ? .30 : .235); for (let i = 0; i < n; i++) { const top = i === n - 1, a = i * 2.4 + R() * .6, y = top ? .8 : -.42 + 1.05 * i / n, e = crown.clone().lerp(rim(a, y), top ? .55 : .52), m = fork.clone().lerp(e, .5).add(V((R() - .5) * .5, -H * .015, (R() - .5) * .5)); B.limb([fork, m, e], trunk * (top ? .6 : .48), trunk * .20, 6);
    for (let k = 0; k < kids; k++) { const b = a + (k / (kids - 1) - .5) * 2.1 + (R() - .5) * .4, z = Math.max(-.62, Math.min(.98, y + (R() - .45) * .95)), from = m.clone().lerp(e, .35 + .65 * R()), q = rim(b, z), o = crown.clone().lerp(q, .74 + R() * .18), j = from.clone().lerp(o, .5).add(V((R() - .5) * .6, H * .02 * R(), (R() - .5) * .6)); B.limb([from, j, o], trunk * .15, trunk * .035, few ? 3 : 4); const d = o.clone().sub(j).normalize(); spray(o, d, sz, 2); spray(j.clone().lerp(o, .4), d.clone().add(V((R() - .5) * 1.4, R() * .6, (R() - .5) * 1.4)).normalize(), sz * .85, 1); } }
  return { geo: B.geo(), h: H * 1.12, r: W * .64 };
}
// two metres of hedge, one metre high before it is scaled: flat on top where the flail has been, ragged below
function hedgeBit(seed, wild, bare) {
  const R = rng(seed), B = new Build(), crown = V(0, .55, 0); for (let i = 0; i < 7; i++) B.limb([V((i - 3) * .32 + (R() - .5) * .2, -.25, (R() - .5) * .2), V((i - 3) * .32 + (R() - .5) * .4, .3, (R() - .5) * .3), V((i - 3) * .32 + (R() - .5) * .5, .7, (R() - .5) * .4)], .022, .008, 4);
  for (let i = 0; i < (bare ? 96 : 170); i++) { const x = (R() - .5) * 2.3, f = R(), top = f > .62, sd = R() > .5 ? 1 : -1, y = top ? .80 + R() * (wild ? .30 : .10) : .05 + R() * .80, z = top ? (R() - .5) * .75 : sd * (.26 + R() * .16), d = top ? V((R() - .5) * .5, 1, (R() - .5) * .5) : V((R() - .5) * .6, .25 + R() * .5, sd); d.normalize(); let up = d.clone().multiplyScalar(.7).add(V((R() - .5) * .8, .6, (R() - .5) * .5)).normalize(), rt = V(R() - .5, R() - .5, R() - .5).cross(up).normalize(); if (!bare && !top && i % 4) { const g = d.clone().add(V((R() - .5) * .9, (R() - .5) * .8, (R() - .5) * .9)).normalize(); up = V((R() - .5) * 1.2, .9, (R() - .5) * 1.2); up.addScaledVector(g, -up.dot(g)).normalize(); rt = up.clone().cross(g).normalize(); } const w = bare ? .40 + R() * .20 : .27 + R() * .15; B.card(V(x, y, z).addScaledVector(up, -w * .55), up, rt, w, w, (bare ? [11, 11, 11, 11, 11, 11, 6] : [2, 3, 2, 3, 2, 3, 6, 0])[Math.floor(R() * (bare ? 7 : 8))], d.add(V(0, .2, 0)).normalize(), Math.min(1, .34 + y * .62), .25); }
  return { geo: B.geo(), h: 1.32, r: 1.32 };
}
// stems with flat white flower heads, or broad leaves, for the verge
const sprig = (seed, cells, n, w, h) => tuft(seed, cells, n, w, h);

// a round bale of straw on its side
function bale(seed) {
  const R = rng(seed), B = new Build(), r = .64 + R() * .04, x = [-.62, -.615, -.56, .56, .615, .62]; B.limb(x.map(v => V(v, r * .95, 0)), [.02, r * .95, r, r, r * .95, .02], 0, 16);
  for (let i = 0; i < B.p.length; i += 3) { const k = i / 51 | 0; if (k < 2 || k > 3) { B.n[i] = k < 2 ? -1 : 1; B.n[i + 1] = B.n[i + 2] = 0; const q = i / 3; B.u[q * 2] = k % 5 ? 2.2 : 0; B.u[q * 2 + 1] = q % 17 / 16; /* wound up, as the baler leaves it */ } B.e[i + 1] = Math.min(1, .5 + B.p[i + 1] * .55); } return { geo: B.geo(), h: r * 2, r: .95 };
}

// A field of wheat is only drawn plant by plant close to the rider, so each plant takes on the colour that the ground gives
// the field (ground-britain.js), fully so where the plants end: nobody should see where that is. None stand
// where the field was brown earth.
const field = (near, crop) => /* glsl */` { vec2 q=vP.xz; float w=nearW(q); vec3 t=mix(texture(uAlb,farUV(q)).rgb,texture(uNearC,nearUV(q)).rgb,w); t=t*t*(t*.2+.8); float l=max(dot(t,vec3(.3,.6,.1)),.004); ${crop ? 'if((t.g-t.r*.82)/max(t.r+t.g,.004)*5.+.1<.35+.3*vT.x) discard;' : ''} vec3 g=mix(vec3(.052,.088,.026),vec3(.090,.112,.040),fbm2(q*.037+4.)); g*=clamp(l*1.05/dot(g,vec3(.3,.6,.1)),.62,1.55)*mix(vec3(1.),mix(t/l,vec3(1.),${crop ? '.78' : '.45'}),.55);${crop ? ' g*=.90;' : ''}
      float a=dot(col,vec3(.3,.6,.1)); g*=vec3(1.42,1.16,1.3); col=mix(mix(col,g*a/.085,${near.toFixed(2)}),g*mix(1.,a/.085,.35),smoothstep(uFar*.25,uFar*.75,vD)); }`;
// The long grass of the verge has the colour that the ground gives it (`green` in ground-britain.js), so that the two read as one.
const sward = /* glsl */` { vec2 q=vP.xz; vec3 g=mix(vec3(.060,.092,.022),vec3(.096,.118,.034),smoothstep(.3,.7,fbm2(q*.037+4.)+(fbm2(q*.21)-.5)*.4));
#ifdef WINTER
 g*=vec3(1.02,.84,.92);
#endif
 float w=nearW(q); vec3 t=mix(texture(uAlb,farUV(q)).rgb,texture(uNearC,nearUV(q)).rgb,w); t=t*t*(t*.2+.8); float l=max(dot(t,vec3(.3,.6,.1)),.004); g=mix(g,g*clamp(l*1.05/dot(g,vec3(.3,.6,.1)),.62,1.55)*mix(vec3(1.),mix(t/l,vec3(1.),.45),.55),smoothstep(6.,14.,L.z*40.)*.85); float a=dot(col,vec3(.3,.6,.1)); col=mix(col,g*clamp(a/.085,.45,1.6)*(1.02+.30*vT.x),.72)*mix(.78,1.10,smoothstep(.0,.30,vP.y-groundH(q)));
#ifdef LITE
#ifdef WINTER
 col*=vec3(.64,.84,.70);
#else
 col*=.72;
#endif
#endif
 }`;
const STEP = 1.55, ASIDE = [0, .3, -.3, .6, -.6, .9, -.9, 1.3, -1.3, 1.8, -1.8];
// The wheels of the sprayer always take the same way round the edge of a field; the ground shows the same two lines (ground-britain.js)
const wheel = d => { const u = ((d - 15) % 24 + 24) % 24; return Math.abs(u - 1) < .32 || Math.abs(u - 3) < .32; };
// cow parsley and ears of wheat go into the two empty squares of the leaf picture
// in winter twigs go there: 10 a spray for the ends of the boughs, 11 the thicket of a hedge
function twigs(world) {
  const t = world.tex.leaf, n = t.image.width / 4, c = Object.assign(document.createElement('canvas'), { width: n * 2, height: n }), x = c.getContext('2d'), R = rng(77); x.lineCap = 'round';
  const line = (a, b, e, f, w, tone, on) => { for (const [k, al] of [[2.2, .26], [1, 1]]) { x.strokeStyle = `rgba(${tone},${al})`; x.lineWidth = Math.max(w * k, k); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + e) / 2 + on * (f - b) * .12, (b + f) / 2 - on * (e - a) * .12, e, f); x.stroke(); } };
  const grow = (a, b, ang, len, w, deep) => { const e = a + Math.sin(ang) * len, f = b - Math.cos(ang) * len, g = 104 + R() * 44, tone = [g, g * .90, g * .80].map(Math.round).join(); line(a, b, e, f, w, tone, R() - .5); if (!deep) return; const k = deep > 2 ? 5 : 3; for (let i = 0; i < k; i++) { const u = .30 + .70 * (i + R() * .6) / k, s = i % 2 ? 1 : -1; grow(a + (e - a) * u, b + (f - b) * u, ang + s * (.35 + R() * .5), len * (.38 + R() * .22), w * .58, deep - 1); } };
  x.save(); x.beginPath(); x.rect(2, 2, n - 4, n - 4); x.clip(); grow(n * .5, n * .995, 0, n * .56, n * .011, 3); grow(n * .5, n * .9, -.55, n * .46, n * .007, 2); grow(n * .5, n * .88, .6, n * .46, n * .007, 2); x.restore();
  x.save(); x.beginPath(); x.rect(n + 2, 2, n - 4, n - 4); x.clip(); for (let i = 0; i < 17; i++) grow(n + n * (.14 + .72 * R()), n * (.72 + .28 * R()), (R() - .5) * 1.3, n * (.30 + R() * .24), n * .010, 2); x.restore();
  const s = new THREE.CanvasTexture(c); s.flipY = false; s.premultiplyAlpha = false; s.generateMipmaps = false; s.minFilter = THREE.LinearFilter; s.colorSpace = t.colorSpace; world.renderer.initTexture(t); world.renderer.copyTextureToTexture(s, t, null, new THREE.Vector2(n * 2, n * 2)); s.dispose();
}
async function herbs(world) {
  const t = world.tex.leaf, n = t.image.width / 4, r = await fetch(new URL('land-broughton/herbs.webp', import.meta.url)); if (!r.ok) return;
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: n * 2, resizeHeight: n }), s = new THREE.Texture(b); s.flipY = false; s.generateMipmaps = false; s.minFilter = THREE.LinearFilter; s.colorSpace = t.colorSpace; s.needsUpdate = true;
  world.renderer.initTexture(t); world.renderer.copyTextureToTexture(s, t, null, new THREE.Vector2(n * 2, n * 2)); s.dispose(); world.herbs = true;
}
export class Plants extends Base {
  constructor(world) { if (mode.winter) twigs(world); super(world, me => me.kinds()); if (!mode.winter) herbs(world).then(() => { // the flat pictures of the flowers have to be taken again, now that there are flowers
    for (const L of this.layers) if (L.edge) { const old = L.atlas; this.photograph(L); L.cardU.uAt.value = L.atlas[0].texture; L.cardU.uAn.value = L.atlas[1].texture; old.forEach(t => t.dispose()); } }).catch(() => {}); }
  kinds() {
    const { q } = this, D = q.plants, tree = q.level >= 2 ? 80 : q.level ? 52 : q.lite ? 28 : 32, bush = q.level >= 2 ? 46 : q.level ? 30 : 16, far = [650, 1000, 1500, 1900][q.level], short = c => (1 - c.w) * (1 - c.ar) * (1 - c.u);
    drain(this.lines(this.w.things)); const wood = c => c.d > 5.6 ? c.w : 0, OAK = [0, 0, 1], ASH = [4, 5], cold = mode.winter; if (cold) this.bareLimit = '.32';
    const oak = [broad(3, { H: 11, W: 11.5, trunk: .34, cells: OAK, clumps: 46, leaf: 1.0 }), broad(12, { H: 9.5, W: 9, trunk: .27, cells: OAK, clumps: 38, leaf: .92 })], ash = [broad(7, { H: 13, W: 9, trunk: .27, cells: ASH, clumps: 40, leaf: 1.08, base: .34, open: .08 }), broad(19, { H: 11.5, W: 7.5, trunk: .22, cells: ASH, clumps: 34, leaf: 1.0, base: .28 })];
    if (cold) { const few = !q.level; oak.splice(0, 2, bareTree(3, { H: 11, W: 11.5, trunk: .34 }, few), bareTree(12, { H: 9.5, W: 9, trunk: .27 }, few)); ash.splice(0, 2, bareTree(7, { H: 13, W: 9, trunk: .27, base: .34 }, few), bareTree(19, { H: 11.5, W: 7.5, trunk: .22, base: .28 }, few)); }
    const G = [.56, .58, .47], F = [.70, .72, .55], open = c => c.u < .4 && c.d > c.hw + .9;
    const list = [
      { name: 'oak', reach: 4.2, models: oak, gap: 7.6, r0: tree, r1: far, cell: 64, tint: G, trans: .75, bark: '.105,.094,.076', size: r => .62 + r * .5, want: (c, r) => wood(c) * .92 * (r < .55 ? 1 : 0), cast: 1 },
      { name: 'ash', reach: 3.4, models: ash, gap: 7.6, r0: tree, r1: far, cell: 64, off: 3.8, tint: [.60, .60, .47], trans: .8, bark: '.130,.120,.100', size: r => .6 + r * .5, want: (c, r) => wood(c) * .9 * (r > .45 ? 1 : 0), cast: 1 },
      { name: 'standard oak', at: 'oak', models: oak.map(m => ({ ...m })), gap: 9, r0: tree, r1: far, cell: 64, tint: G, trans: .75, bark: '.105,.094,.076', cast: 1 },
      { name: 'standard ash', at: 'ash', models: ash.map(m => ({ ...m })), gap: 9, r0: tree, r1: far, cell: 64, tint: [.60, .60, .47], trans: .8, bark: '.130,.120,.100', cast: 1 },
      { name: 'hedge', at: 'hedge', models: [hedgeBit(5), hedgeBit(23), hedgeBit(41, 1)], gap: 4.6, r0: bush * 1.15, r1: [320, 520, 800, 1100][q.level], cell: 32, tint: F, trans: .6, cast: 1 },
      { name: 'understorey', reach: 1.6, models: [hedgeBit(61, 1)], gap: 3.4 / Math.sqrt(D), r0: bush * .8, r1: [90, 160, 240, 320][q.level], cell: 32, off: 1.7, tint: [.68, .70, .55], trans: .6, size: r => .8 + r * 1.1, want: c => c.d > 5.2 ? c.w * .42 : 0, cast: 1 },
      { name: 'crop', models: [tuft(51, [11, 9, 11, 9], 4, .95, .86), tuft(57, [9, 11, 11], 4, .9, .84)], gap: .62 / Math.sqrt(D), r0: [16, 26, 40, 52][q.level], r1: 0, cell: 8, off: .3, tint: [.70, 1.10, .62], blend: field(.45, 1), trans: 1, size: r => .82 + r * .22, want: c => c.d > 6.4 && c.ar > .5 && c.edge > 1.6 && !wheel(c.d) ? c.gr * 1.3 : 0 },
      { name: 'verge', models: [tuft(31, [9, 7, 9], 3, 1.04, .62), tuft(37, [7, 9, 8], 3, 1.0, .56)], gap: .38 / Math.sqrt(D), r0: [12, 22, 34, 44][q.level], r1: 0, cell: 8, off: .2, tint: [.80, 1.10, .62], blend: sward, trans: 1, size: r => .42 + r * .72, want: c => c.d < c.hw + .35 ? 0 : c.u > .45 ? 0 : c.d < 7.5 ? (c.d < c.hw + .8 ? .62 : 1) * (1 - c.w * .5) : short(c) * .30 },
      // mown grass on lawns and village greens, blade by blade close by; the ground carries the colour on from there
      { name: 'lawn', lawn: 1, models: [tuft(91, [9, 7], 2, .54, .34), tuft(97, [7, 9], 2, .50, .30)], gap: .34 / Math.sqrt(D), r0: [0, 11, 18, 25][q.level], r1: 0, cell: 8, off: .1, tint: [.42, .80, .37], trans: .45, size: r => .62 + r * .5, want: (c, r) => c.u > .8 && c.paved < .07 && c.d > c.hw + .3 ? .96 : 0 },
      { name: 'cow parsley', models: [tuft(71, [10], 3, .85, .98), tuft(77, [10], 2, .8, 1.08)], edge: .9, gap: .95 / Math.sqrt(D), r0: [16, 30, 48, 64][q.level], r1: [110, 170, 250, 320][q.level], cell: 8, off: .5, tint: [1.0, 1.12, .92], trans: .8, size: r => .55 + r * .55, want: c => open(c) && c.d < 8 ? (c.d > c.hw + 1.7 ? .62 : .12) * c.patch : open(c) && c.edge < 1.5 ? .3 * c.patch : 0, cast: 1 },
      { name: 'nettles', models: [sprig(73, [6, 3], 3, .5, .5), sprig(79, [3, 6], 3, .55, .55)], gap: 1.0 / Math.sqrt(D), r0: [12, 22, 34, 46][q.level], r1: 0, cell: 8, off: .3, tint: [.64, .72, .5], trans: .9, size: r => .4 + r * .6, want: c => open(c) && c.edge < 1.5 ? .5 : open(c) && c.d < 8 && c.d > c.hw + 2 ? .12 * (1 - c.patch) : 0, cast: 1 },
      { name: 'garden shrub', at: 'shrub', models: [hedgeBit(83, 1), sprig(85, [6, 3, 2], 4, 1.2, 1.1)], gap: 3, r0: bush, r1: [90, 160, 240, 320][q.level], cell: 32, tint: [.68, .74, .6], trans: .6, cast: 1 },
    ];
    // autumn: oaks go gold and russet, ashes yellow, hawthorn brown and dark red
    for (const L of list) L.fall = { oak: ['.155,.068,.018', '.205,.130,.026', .85], ash: ['.260,.205,.030', '.170,.155,.028', .95], hedge: ['.120,.052,.022', '.135,.105,.026', .62], understorey: ['.120,.060,.022', '.150,.115,.028', .70], 'garden shrub': ['.125,.050,.022', '.120,.105,.028', .30] }[L.name.replace('standard ', '')];
    // spring: may blossom on the hawthorn, a fruit tree or a wild cherry here and there, and leaves that are still fresh
    for (const L of list) { const n = L.name.replace('standard ', ''); L.bloom = { hedge: ['.52,.53,.45', .62, 1], understorey: ['.50,.51,.43', .6, .6], 'garden shrub': ['.52,.24,.40', .75, .35] }[n] || (L.name === 'standard ash' ? ['.66,.60,.60', 1, .14] : null); L.fresh = { oak: '1.0,1.20,.85', ash: '.90,1.12,.90', hedge: '1.10,1.10,.85' }[n]; }
    // the wheat through the year: short in spring, golden in high summer; then straw in bales, and little left in flower on the verge
    const wheat = list.find(L => L.name === 'crop'), tone = ([a, b]) => ` { if(textureLod(uNearS,nearUV(vP.xz),4.).b<.36) discard; float a0=dot(col,vec3(.3,.6,.1));${wheat.blend} vec2 q=vP.xz; vec3 g=mix(${a},${b},smoothstep(.3,.7,fbm2(q*.037+4.)+(fbm2(q*.21)-.5)*.3)); col=g*mix(clamp(a0/.085,.35,1.6),1.,smoothstep(uFar*.35,uFar*.9,vD)*.6); }`;
    if (mode.crop === 'YOUNG') Object.assign(wheat, { models: list.find(L => L.name === 'verge').models, blend: tone(YOUNG), size: r => .50 + r * .16 }); if (mode.crop === 'YOUNG' && !this.w.route.ride.track) { // the cow parsley picture with yellow heads makes rape
      const f = wheat.want; wheat.want = (c, r) => rape(c.x, c.z) ? 0 : f(c, r); list.push({ name: 'rape', models: [tuft(171, [10], 3, .92, .62), tuft(177, [10], 3, .86, .68)], gap: .60 / Math.sqrt(D), r0: [14, 24, 36, 48][q.level], r1: 0, cell: 8, off: .3, tint: [1, 1, 1], trans: .7, size: r => 1.05 + r * .25, want: c => c.d > 6.4 && c.ar > .5 && c.edge > 1.6 && !wheel(c.d) && rape(c.x, c.z) ? 1 : 0,
        blend: ` { if(textureLod(uNearS,nearUV(vP.xz),4.).b<.36) discard; float a0=dot(col,vec3(.3,.6,.1)),y=smoothstep(.45,.75,col.b/max(col.g,.01)); col=mix(col*vec3(.9,1.1,.8),vec3(.60,.47,.012)*clamp(a0*2.6,.45,1.35),y); }` }); }
    if (mode.crop === 'RIPE') { const f = wheat.want, o = {}, sown = (x, z) => this.w.land.sample(x, z, o) && o.so > .5; Object.assign(wheat, { trans: .7, blend: tone(GOLD), want: (c, r) => !this.w.route.ride.track || f(c, r) && [[3, 3], [-3, -3], [3, -3], [-3, 3]].every(([u, v]) => sown(c.x + u, c.z + v)) ? f(c, r) : 0 }); } // gold shows up beside the concrete of a circuit: none astray
    if (mode.crop === 'RIPE' || mode.crop === 'STUBBLE') { const c = list.find(L => L.name === 'cow parsley'), f = c.want; c.want = (c, r) => mode.fall ? 0 : f(c, r) * .3; }
    if (mode.crop === 'STUBBLE') { list.splice(list.indexOf(wheat), 1); if (!mode.fall) list.push({ name: 'bale', models: [bale(3), bale(8)], gap: 21.6, r0: bush * 1.4, r1: [180, 300, 460, 600][q.level], cell: 108, reach: 1.2, tint: [1, 1, 1], trans: 0, bark: '.34,.26,.13', size: r => .95 + r * .12, cast: 1, want: c => c.ar > .5 && c.edge > 1.6 && c.d > 15 ? this.baled(c) : 0 }); }
    // a motor circuit is mown: short grass, and no wheat, flowers or nettles beside the track
    if (this.w.route.ride.track) for (const L of list) { if (L.name === 'verge') L.size = r => .16 + r * .22; if (L.name === 'oak' || L.name === 'ash') { const f = L.want; L.want = (c, r) => c.d < 45 ? 0 : f(c, r); } if (L.name === 'cow parsley' || L.name === 'nettles' || L.name === 'crop') { const f = L.want; L.want = (c, r) => c.d < (L.name === 'crop' ? 13.5 : 20) ? 0 : f(c, r); } }
    if (!cold) return q.level ? list : list.filter(L => L.name !== 'crop' && L.name !== 'rape'); // too few ears to pass for a field; the ground shows it
    // winter: twigs keep their own colour, the wheat has only just come up, the grass is short and dull, and what flowers or stings has died down
    const of = n => list.find(L => L.name === n), dull = { oak: 1, ash: 1, 'standard oak': 1, 'standard ash': 1 }; for (const L of list) if (dull[L.name]) Object.assign(L, { tint: [1, 1, 1], trans: 0, edge_: .30 });
    Object.assign(of('hedge'), { models: [hedgeBit(5, 0, 1), hedgeBit(23, 0, 1), hedgeBit(41, 1, 1)], tint: [1.02, .92, .74], trans: .1 }); Object.assign(of('understorey'), { models: [hedgeBit(61, 1, 1)], tint: [1, .92, .78], trans: .1 }); of('garden shrub').tint = [.5, .56, .46];
    Object.assign(of('crop'), { size: r => .26 + r * .10 }); Object.assign(of('verge'), { tint: [.62, .74, .50] }); Object.assign(of('lawn'), { tint: [.36, .60, .34], size: r => .46 + r * .34 }); if (!this.w.route.ride.track) of('verge').size = r => .34 + r * .48; const track = this.w.route.ride.track; of('verge').trans = .45; if (track) Object.assign(of('verge'), { trans: .3, size: r => .26 + r * .36 }); /* the rows of young wheat there are in the ground itself */ if (mode.snow) { const g = of('verge'), f = g.want, z = g.size; g.size = r => z(r) * .8; g.want = (c, r) => f(c, r) * .35; } /* most of the grass is under it */ return list.filter(L => L.name !== 'cow parsley' && L.name !== 'nettles' && L.name !== 'crop' && !(mode.snow && L.name === 'lawn'));
  }
  // another road was laid from a junction: take in the hedges and trees that came with it
  *steps(x, z, grown) {
    if (this.rg) yield* this.roads(this.w.routes[this.w.routes.length - 1]); yield* this.widen(this.w.routes[this.w.routes.length - 1]); for (const H of this.w.later.splice(0)) yield* this.lines(H); const rg = this.rg; this.join(x, z, grown); this.rg = rg;
  }
  // hedges and single trees come from the map of the ride: points along every line, sorted into squares of the ground
  *lines(H) {
    const at = this.pts ||= { hedge: new Map(), oak: new Map(), ash: new Map(), shrub: new Map() }, put = (k, size, x, z, s, rot, v) => { const C = size, key = Math.floor(x / C) * 65536 + Math.floor(z / C); let a = at[k].get(key); if (!a) at[k].set(key, a = []); a.push(x, z, s, rot, v); for (const L of LS) if (L.at === k) L.cells.delete(key); }, near = this.near ||= new Map(), LS = (this.layers || []).filter(L => L.at);
    let seed = this.seed || 1, n = 0; for (const [kind, h, trees, c] of H.h || []) { if (++n % 60 === 0) yield; if (kind !== 0) continue; let left = 0; for (let i = 0; i < c.length - 2; i += 2) { const dx = c[i + 2] - c[i], dz = c[i + 3] - c[i + 1], l = Math.hypot(dx, dz), rot = Math.atan2(dz, dx); for (let s = left; s < l; s += STEP) { const x = c[i] + dx * s / l, z = c[i + 1] + dz * s / l, n = seed++, r = h2(n, 3, 1), g = h2(Math.floor(n / 9), 5, 2); near.set(Math.floor(x / 2) * 262144 + Math.floor(z / 2), 1); if (g < .035) continue; put('hedge', 32, x, z, h * (.90 + r * .20), rot, r); if (r * 1.55 / 1 < trees * STEP / 1.55) { const o = h2(n, 9, 4); put(o < .5 ? 'oak' : 'ash', 64, x + (r - .5), z, .5 + h2(n, 7, 7) * .5, o * 6, o * 2 % 1); } } left = Math.max(0, left + Math.ceil((l - left) / STEP) * STEP - l); } }
    for (const [x, z, s] of H.g || []) { const n = seed++; put('shrub', 32, x, z, s, h2(n, 2, 2) * 6, h2(n, 9, 4)); }
    for (const [x, z, k] of H.t || []) { const n = seed++, o = h2(n, 9, 4); put(o < .4 ? 'oak' : 'ash', 64, x, z, k || .45 + h2(n, 7, 7) * .5, o * 6, o * 2 % 1); } this.seed = seed;
  }
  cell(L, i, j, li) {
    // white flowers show from far off, so they are drawn a long way out; most squares there have neither a road nor a hedge
    if (L.edge && !L.cells.has(i * 65536 + j)) { const C = L.cell, o = this.w.land.sample((i + .5) * C, (j + .5) * C, this.e ||= {}); let far = !o || o.d > 8 + C; for (let v = -1; far && v <= C / 2; v++) for (let u = -1; u <= C / 2; u++) if (this.near.has((i * C / 2 + u) * 262144 + j * C / 2 + v)) { far = false; break; } if (far) { const c = new Float32Array(0); L.cells.set(i * 65536 + j, c); return c; } }
    if (!L.at) return super.cell(L, i, j, li); const key = i * 65536 + j; let c = L.cells.get(key); if (c) return c; const out = [], p = this.pts[L.at].get(key) || [], h = L.at === 'hedge';
    // nothing grows into a building, over a pavement or a lane, or through a wall: a piece of hedge moves aside a little, or is left out
    const w = this.w, low = h || L.at === 'shrub', free = (x, z, s, rx, rz) => this.roadDist(x, z) > (low ? this.halfAt(x, z) + .4 + .55 * s : 5) && !w.inside?.(x, z, low ? -.5 : -2.5) && !w.blocked?.(x, z, low ? .55 * s : .4) && !(h && (w.blocked?.(x + rx * .7 * s, z + rz * .7 * s, .25) || w.blocked?.(x - rx * .7 * s, z - rz * .7 * s, .25)));
    for (let k = 0; k < p.length; k += 5) { let x = p[k], z = p[k + 1], s = p[k + 2]; const rx = Math.cos(p[k + 3]), rz = Math.sin(p[k + 3]); if (low && w.hides?.(x, z, .5 * s)) s = Math.min(s, .55); else if (!low && w.hides?.(x, z, 1)) continue;
      const o = (h ? ASIDE : [0]).find(o => free(x - rz * o, z + rx * o, s, rx, rz)); if (o === undefined) continue; x -= rz * o; z += rx * o; const y = w.terrain.height(x, z); if (y < .9) continue; out.push(x, y - (h ? .05 : .1), z, s, h ? -p[k + 3] : p[k + 3], p[k + 4], 0, p[k + 4] * 7.7 % 1); }
    c = new Float32Array(out); L.cells.set(key, c); return c;
  }
  *widen(R) { if (this.wide) for (let i = 0; i < R.n; i++) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v && i % 1500 === 0) yield; const p = R.p[i], k = (Math.floor(p[0] / 12) + u) * 65536 + Math.floor(p[2] / 12) + v; if ((this.wide.get(k) || 0) < R.hw[i]) this.wide.set(k, R.hw[i]); } }
  // half the width of the tarmac nearest to a point
  halfAt(x, z) {
    if (!this.wide) { this.wide = new Map(); for (const R of this.w.routes) drain(this.widen(R)); }
    return this.wide.get(Math.floor(x / 12) * 65536 + Math.floor(z / 12)) || 2.9;
  }
  look(x, z) {
    const o = super.look(x, z), w = this.w; o.u = o.lawn; o.w = o.t; o.ar = o.so; o.hw = this.halfAt(x, z); o.edge = 9; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (this.near.has(Math.floor(x / 2 + u) * 262144 + Math.floor(z / 2 + v))) o.edge = 1; o.gr = 1; o.x = x; o.z = z; return o;
  }
  // whether there was green wheat here on the picture from May (`gr` in ground-britain.js)
  wheat(x, z) {
    const w = this.w.land.near; for (const [u, v] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) { const t = w.tile(x + u, z + v); if (!t) return false; const n = Math.sqrt(t.C.length / 4), f = a => Math.floor((a / w.file - Math.floor(a / w.file)) * n), k = (f(z + v) * n + f(x + u)) * 4, c = [0, 1].map(i => { const a = t.C[k + i] / 255; return a * a * (a * .2 + .8); }); if ((c[1] - c[0] * .82) / Math.max(c[0] + c[1], .004) * 5 + .1 < .5) return false; }
    return true;
  }
  // straw lies in bales in some of the fields that had wheat
  baled({ x, z }) { return h2(Math.floor(x / 380), Math.floor(z / 380), 77) < .2 || !this.wheat(x, z) ? 0 : .8; }
  // for the tractor: whether a place is in the way, with bales on it, rape in flower or wheat that is ripe
  kept(x, z) { return mode.crop === 'YOUNG' ? !this.w.route.ride.track && rape(x, z) : mode.crop === 'RIPE' ? this.wheat(x, z) : mode.crop === 'STUBBLE' && !mode.fall && !!this.baled({ x, z }); }
}
