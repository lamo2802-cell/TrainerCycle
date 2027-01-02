// The roads of the town closed for a bike race: steel barriers with advertising boards along the finish, at the corners and
// across the side roads, the arch over the line, straw bales, marshals and bunting. It also says where the crowd stands,
// for crit.js. Every business on the boards is made up; the club and the app are not.
import * as THREE from './lib/three.module.min.js';
import { LOCAL, paint } from './adverts-britain.js';
import { makeTrack } from './blyton-park.js';
import { makeSilverstone } from './silverstone.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

// where, in metres from the line, on which side (1 is the right, the outside of every bend): barriers; and people, how many
// to a metre, how loud, and whether they stand close enough to bang on them
// straw: bales on the inside of the tight corners. strew: a few people on their own in between. head: the arch
const COURSES = {
  crit: {
    head: 'BROUGHTON CRIT', bunting: [[-290, 590], [1250, 1590]],
    rails: [[-80, 62, 1], [-80, 62, -1], [556, 640, 1], [585, 612, -1], [955, 1050, 1], [955, 1050, -1], [1158, 1246, 1], [1190, 1212, -1], [1560, 1610, 1], [1836, 1916, 1], [1866, 1890, -1], [2214, 2302, 1], [2236, 2256, -1]],
    crowd: [[-78, 60, 1, 1, 1, 1], [-78, 60, -1, 1, 1, 1], [558, 638, 1, .9, .7, .2], [958, 1048, 1, .8, .75, .25], [958, 1048, -1, .7, .75, .25], [826, 954, 1, .62, .75, 0], [830, 954, -1, .5, .7, 0], [1160, 1244, 1, .7, .6, .2], [1262, 1336, 1, .4, .5, 0], [1562, 1608, 1, .6, .5, .15], [1722, 1836, 1, .62, .75, 0], [1726, 1836, -1, .5, .7, 0], [1838, 1914, 1, .7, .6, .2], [2216, 2300, 1, .8, .7, .25], [2236, 2256, -1, .8, .7, .1]],
    strew: [[-470, -40, .05], [62, 556, .06], [640, 822, .035], [1050, 1158, .05], [1340, 1560, .03], [1610, 1718, .035]], straw: [[590, 607, -1], [1194, 1208, -1], [1870, 1885, -1], [2243, 2252, -1]],
  },
  // on the airfield most people stay near the clubhouse, between the last corner and the line; a few walk out to the others
  'blyton-crit': {
    head: 'BLYTON PARK CRIT', bunting: [], field: true,
    rails: [[-96, 66, 1], [-96, 66, -1], [126, 168, -1], [262, 294, 1], [840, 882, -1], [2105, 2143, -1]],
    crowd: [[-94, 64, -1, 1, 1, 1], [-92, 64, 1, .55, .9, 1], [128, 166, -1, .8, .7, .2], [264, 292, 1, .4, .45, .1], [843, 877, -1, .7, .65, .2], [2107, 2141, -1, .4, .5, .15]],
    strew: [[170, 200, .04], [570, 620, .02], [770, 835, .03], [1050, 1100, .03], [1870, 2080, .012], [2146, 2190, .05]], straw: [],
  },
  // most people are in the grandstands; the barriers are for the finish and the two places that are best to watch
  'silverstone-crit': {
    head: 'SILVERSTONE CRIT', bunting: [], field: true,
    rails: [[-96, 66, 1], [-96, 66, -1], [962, 1080, -1], [1996, 2080, -1]],
    crowd: [[-94, 64, -1, 1, 1, 1], [-92, 64, 1, .7, .9, 1], [965, 1076, -1, .7, .7, .2], [2000, 2076, -1, .6, .6, .15]],
    strew: [], straw: [],
  },
  // nobody is racing: no arch, no crowd, only the lap board. quiet: leave out all that belongs to a race
  silverstone: { head: 'SILVERSTONE', quiet: true, bunting: [], rails: [], crowd: [], strew: [], straw: [] },
};
const WIDE = 2.35, HIGH = 1.1, EDGE = .14;

// ---- the boards
const INK = '#14181d', FONT = '"Overpass", "Arial Narrow", Arial, sans-serif', HEAVY = 'Oswald, "Arial Narrow", Arial, sans-serif';
const OWN = [ // name, line under it, board, letters, second colour
  ['PUNCTURE & SONS', 'Inner tubes since last Tuesday', '#f2c230', INK, '#b3131b'],
  ['THE SOGGY CHAMOIS', 'Launderette. We’ve smelt worse', '#0e7c86', '#fff', '#ffd84d'],
  ['HUNGER KNOCK BAKERY', 'Eat before you’re hungry', '#f6ead2', '#6b2f14', '#c8791c'],
  ['SLOW PUNCTURE TAXIS', 'We’ll get there. Eventually', '#16181c', '#ffd23a', '#fff'],
  ['DODGY, MECH & DROPT', 'Solicitors. We never drop a case. Just chains', '#1d2f52', '#f3ead2', '#c9a24a'],
  ['MUD, GUARD & GRITT', 'Estate agents. Handy for the wind', '#2f6b3a', '#fff', '#d6e8a0'],
  ['SADDLE SORE SOFAS', 'Sit down. You’ve earned it', '#7b2347', '#ffe9ef', '#ffb3c7'],
  ['HEADWIND HAIR', 'You’ll never need a blow-dry again', '#f4f4f2', '#d0217a', INK],
  ['WOBBLY WHEEL WINE BAR', 'Never drink and draft', '#4a1030', '#f7dfc0', '#e08a3a'],
  ['THE BONK BISTRO', 'All you can eat, five miles too late', '#e4572e', '#fff', '#ffe08a'],
];
const THERE = { // and those that belong to one circuit
  crit: [['TOWN HILL OXYGEN CO.', 'You’ll want us by lap ten', '#e9f4fb', '#0b4f8a', '#d3212c']],
  'blyton-crit': [
    ['PORT FROID FRIDGES', 'So cold they named a corner after us', '#e9f4fb', '#0b4f8a', '#2a9fd6'],
    ['THE WIGGLER WORM FARM', 'Happy worms. They never sit still', '#4b2a1a', '#ffd9a0', '#ff8a4c'],
    ['LASHINGS OF GINGER GEAR', 'Orange kit for adventurous people', '#e4572e', '#fff', '#ffe08a'],
    ['BUNGA BUNGALOWS', 'Single storey. Very tight corners', '#f6ead2', '#2f6b3a', '#c8791c'],
    ['RUNWAY SUCCESS', 'Model agency for quite slow models', '#1a1238', '#fff', '#ffb3c7'],
  ],
  'silverstone-crit': [
    ['PIT STOP PIES', 'Two seconds to buy. An hour to ride off', '#f6ead2', '#6b2f14', '#c8791c'],
    ['BOX, BOX & BOX', 'House removals. We come in every lap', '#16181c', '#ffd23a', '#fff'],
    ['SLIPSTREAM PLUMBING', 'Right behind you, every drip of the way', '#e9f4fb', '#0b4f8a', '#2a9fd6'],
    ['BLUE FLAG COURIERS', 'Kindly let us past', '#16429a', '#fff', '#ffd84d'],
  ],
};
const adsFor = id => [...OWN, ...(THERE[id] || THERE.crit), ...LOCAL];
function sheet(small, head, ADS) {
  const TALL = Math.ceil((ADS.length + 2) / 2) * 194 + 870;
  const c = document.createElement('canvas'), S = c.width = small ? 1024 : 2048, x = c.getContext('2d'), k = S / 2048, cells = {}; c.height = S * TALL / 2048; x.scale(k, k); x.textBaseline = 'middle'; x.textAlign = 'center';
  const cell = (n, X, Y, w, h, draw) => { x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(X, Y); draw(w, h); x.restore(); const e = 1.5; cells[n] = { u0: (X + e) / 2048, u1: (X + w - e) / 2048, v0: (Y + e) / TALL, v1: (Y + h - e) / TALL }; };
  const fit = (t, px, w, f) => { do { x.font = f.replace('$', px); px -= 2; } while (x.measureText(t).width > w && px > 10); }, say = (t, X, Y, px, w, col, f = `700 $px ${HEAVY}`) => { fit(t, px, w, f); x.fillStyle = col; x.fillText(t, X, Y); };
  const band = [[1, 0, 2, 3]], W = 1020, H = 190;
  const logo = (w, h) => { x.fillStyle = '#0b1220'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff5a1f'; x.beginPath(); x.moveTo(0, 0); x.lineTo(120, 0); x.lineTo(60, h); x.lineTo(0, h); x.fill(); say('TRAINERCYCLE', w / 2 + 40, h / 2 + 6, 124, w - 260, '#fff'); };
  const club = (w, h) => { x.fillStyle = '#f7f8f8'; x.fillRect(0, 0, w, h); x.fillStyle = '#0b8794'; x.fillRect(0, h - 44, w, 44); x.fillStyle = INK; x.fillRect(0, h - 58, w, 14); say('BROUGHTON WHEELERS', w / 2, 72, 104, w - 60, INK); say('Come and ride with us on Sunday', w / 2, h - 20, 34, w - 60, '#fff', `700 $px ${FONT}`); };
  const all = [...ADS.map((a, i) => ['ad' + i, (w, h) => paint(x, a, i, w, h)]), ['logo', logo], ['club', club]];
  all.forEach(([n, d], i) => cell(n, (i & 1) * 1026, (i >> 1) * 194, W, H, d)); let Y = Math.ceil(all.length / 2) * 194;
  const chequer = (X, Y, w, h, q) => { for (let j = 0; j * q < h; j++) for (let i = 0; i * q < w; i++) { x.fillStyle = i + j & 1 ? '#fff' : '#111'; x.fillRect(X + i * q, Y + j * q, q, q); } };
  cell('finish', 0, Y, 2048, 260, (w, h) => { x.fillStyle = '#0b1220'; x.fillRect(0, 0, w, h); chequer(0, 0, 260, h, 65); chequer(w - 260, 0, 260, h, 65); say(head, w / 2, 104, 190, 1440, '#fff'); say('START  ·  FINISH', w / 2, 222, 54, 1000, '#ff8a4c'); }); Y += 264;
  cell('back', 0, Y, 2048, 260, (w, h) => { x.fillStyle = '#f7f8f8'; x.fillRect(0, 0, w, h); x.fillStyle = '#0b8794'; x.fillRect(0, h - 40, w, 40); x.fillRect(0, 0, w, 16); x.textAlign = 'center'; say('BROUGHTON WHEELERS', 700, 122, 130, 1240, INK); say('TRAINERCYCLE', 1700, 122, 110, 600, '#d9480f'); }); Y += 264;
  cell('closed', 0, Y, 500, 340, (w, h) => { x.fillStyle = '#c1121c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(12, 12, w - 24, h - 24); say('ROAD', w / 2, 112, 130, w - 60, '#fff', `700 $px ${FONT}`); say('CLOSED', w / 2, 236, 130, w - 60, '#fff', `700 $px ${FONT}`); });
  cell('race', 504, Y, 500, 340, (w, h) => { x.fillStyle = '#f2c230'; x.fillRect(0, 0, w, h); x.strokeStyle = INK; x.lineWidth = 8; x.strokeRect(12, 12, w - 24, h - 24); say('CYCLE RACE', w / 2, 112, 96, w - 60, INK, `700 $px ${FONT}`); say('TODAY', w / 2, 232, 120, w - 60, INK, `700 $px ${FONT}`); });
  for (const [i, m] of [150, 100, 50].entries()) cell('m' + m, 1008 + i * 340, Y, 336, 340, (w, h) => { x.fillStyle = '#ff5a1f'; x.fillRect(0, 0, w, h); say(m, w / 2, h / 2 + 8, 210, w - 40, '#fff'); });
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = small ? 2 : 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { t, cells };
}

// ---- what it is all drawn with. info: how much it shakes when the crowd bangs on it, when, what it is, height above the ground
const VS = `in vec4 info; in vec3 tint; uniform float uBang; out vec3 vP; out vec3 vN; out vec2 vU; flat out float vK; out vec3 vC; void main(){ vP=position; vN=normal; vU=uv; vK=info.z; vC=tint;
  if(info.x>0.){ float t=uTime_*(19.+7.*fract(info.y*3.7))+info.y*40.; vP+=normal*sin(t)*sin(t*.37+info.y*9.)*info.x*info.w*uBang*.030; }
  if(info.z>1.5&&info.z<2.5){ float q=position.x*.8+position.z*.6; vec2 w=vec2(sin(uTime_*3.1+q*1.7)+.6*sin(uTime_*7.3+q*4.),cos(uTime_*2.7+q*1.3)); vP.xz+=w*.045*info.w; vP.y+=.02*info.w*sin(uTime_*5.+q*3.); }
  gl_Position=projectionMatrix*toEye(vP); }`.replace(/uTime_/g, 'uTime').replace('uniform float uBang;', 'uniform float uBang,uTime;');
const BARS = `float tube(float d,float r,float w){ return clamp((r-abs(d))/w+.5,0.,1.)*min(1.,2.*r/w+.4); }
float bars(vec2 u,vec2 w){ float a=max(max(tube(u.x-.03,.019,w.x),tube(u.x-${(WIDE - .05).toFixed(2)},.019,w.x)),max(tube(u.y-.15,.017,w.y),tube(u.y-1.08,.019,w.y))); if(u.y>.15&&u.y<1.08){ float q=(fract(u.x/.115)-.5)*.115; a=max(a,mix(tube(q,.0075,w.x),.13,smoothstep(.03,.08,w.x))); } return u.y<.13&&u.x>.05&&u.x<${(WIDE - .07).toFixed(2)}?0.:a; }`;
const lit = 'vec3 n=normalize(vN),v=normalize(uCam-vP); bool back=dot(n,v)<0.; if(back) n=-n; vec3 L=groundL(vP.xz,1.); float s=L.x*castShadow(vP,n);';
const things = bang => mat({ uniforms: { uBang: bang }, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: COMMON + SHADOW + GROUND + LIGHT + `in vec3 vP; in vec3 vN; in vec2 vU; flat in float vK; in vec3 vC;
void main(){ ${lit} vec3 c=vC; float r=.6; if(vK>2.5&&vK<3.5){ float q=vnoise(vec2(vU.x*9.,vU.y*160.)),e=vnoise(vU*vec2(60.,24.)); c*=.55+.5*q+.35*e; r=.95; } // straw
  if(vK>3.5&&vK<4.5){ float g=fbm2(vP.xz*2.3),h=fbm2(vP.xz*.35+3.),q=vnoise(vP.xz*42.); c*=.62+.5*h+.22*q; c=mix(c,vec3(.060,.052,.045)*(.7+.6*q),smoothstep(.60,.74,g*.75+q*.25)*.8); r=.82; } // paint on the ground, faded and worn through
  if(vK>4.5&&vK<5.5){ float g=fbm2(vP.xz*.8),q=vnoise(vP.xz*17.),e=hash12(floor(vP.xz*31.)); if(vU.x<.15+1.7*g*g+.3*q) discard; c*=.55+.55*g+.45*q; c=mix(c,vec3(.23,.21,.18)*(.6+.6*e),step(.93,e)*.5*smoothstep(24.,6.,distance(uCam,vP))); r=.97; } // gravel and bare earth
  if(vK>5.5){ float q=vnoise(vP.xz*vec2(3.1,2.7)+vP.y*5.),e=abs(vnoise(vP.xz*6.3+vP.yy*vec2(9.,-7.))-.5); c*=.80+.26*q-.30*smoothstep(.09,.0,e); r=.42; } // bales wrapped in plastic, creased
  outColor=vec4(haze(shade(c,n,v,r,0.,s,L.y)+(vK>1.5&&vK<2.5?c*1.45*uBoard*(back?1.2:.6):vec3(0.)),vP),1.); }` });
const steel = bang => { const V = { uniforms: { uBang: bang }, side: THREE.DoubleSide, vertexShader: VS }, m = mat({ ...V, transparent: true, depthWrite: false, fragmentShader: COMMON + SHADOW + GROUND + LIGHT + BARS + `in vec3 vP; in vec3 vN; in vec2 vU;
void main(){ vec2 w=max(fwidth(vU),1e-4); float a=bars(vU,w); if(a<.01) discard; ${lit} outColor=vec4(haze(shade(vec3(.42,.43,.44),normalize(n+vec3(0.,.5,0.)),v,.42,.55,s,L.y),vP),a); }` });
  const d = mat({ ...V, fragmentShader: BARS + 'in vec2 vU; void main(){ if(bars(vU,max(fwidth(vU),1e-4))<.4) discard; outColor=vec4(1.); }' }); return [m, d]; };
const board = (bang, tex) => mat({ uniforms: { uBang: bang, uT: { value: tex } }, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: COMMON + SHADOW + GROUND + LIGHT + `in vec3 vP; in vec3 vN; in vec2 vU; flat in float vK; uniform sampler2D uT;
void main(){ vec3 t=texture(uT,vU).rgb; ${lit} if(back&&vK<.5) t=vec3(.72); vec3 c=t*t*.8; outColor=vec4(haze(shade(c,n,v,.5,0.,s,L.y)+c*.64*uBoard,vP),1.); }` });

class Build { // corners with everything the shaders above want
  constructor() { this.P = []; this.N = []; this.T = []; this.I = []; this.E = []; this.C = []; }
  // four corners in order; info of each, the same for all but the height
  quad(p, uv, [sh, ph, k], hs, col = [1, 1, 1]) { const o = this.P.length / 3, a = p[0], b = p[1], d = p[p.length - 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; p.forEach((q, i) => { this.P.push(...q); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.T.push(...uv[i]); this.E.push(sh, ph, k, hs[i]); this.C.push(...col); }); for (let i = 2; i < p.length; i++) this.I.push(o, o + i - 1, o + i); }
  // a box standing on y, turned so that its length lies along (fx, fz)
  box(x, y, z, fx, fz, l, w, h, col, k = 1) { const at = (u, v, t) => [x + fx * u - fz * v, y + t, z + fz * u + fx * v], a = l / 2, b = w / 2, i = [0, 0, k], o = [0, 0, 0, 0], f = (p, U, V) => this.quad(p, [[0, 0], [U, 0], [U, V], [0, V]], i, o, col); f([at(-a, -b, 0), at(a, -b, 0), at(a, -b, h), at(-a, -b, h)], l, h); f([at(a, b, 0), at(-a, b, 0), at(-a, b, h), at(a, b, h)], l, h); f([at(a, -b, 0), at(a, b, 0), at(a, b, h), at(a, -b, h)], w, h); f([at(-a, b, 0), at(-a, -b, 0), at(-a, -b, h), at(-a, b, h)], w, h); f([at(-a, -b, h), at(a, -b, h), at(a, b, h), at(-a, b, h)], l, w); }
  mesh(m) { if (!this.I.length) return null; const g = new THREE.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); F('position', this.P, 3); F('normal', this.N, 3); F('uv', this.T, 2); F('info', this.E, 4); F('tint', this.C, 3); g.setIndex(this.I); return new THREE.Mesh(g, m); }
}

// the board by the line: which lap it is and how long the last one took
function lapBoard() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; let was = '';
  const show = (lap, last, head = 'LAP') => { if (was === lap + last + head) return; was = lap + last + head; x.fillStyle = '#0a0c10'; x.fillRect(0, 0, 512, 384); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffb000'; x.font = `700 76px ${FONT}`; x.fillText(head, 256, 62); x.font = `700 ${lap > 99 ? 150 : 190}px ${FONT}`; x.fillText(lap, 256, 192); x.font = `700 62px ${FONT}`; x.fillStyle = '#fff'; x.fillText(last ? 'LAST ' + last : 'GOOD LUCK', 256, 330); t.needsUpdate = true; }; show(1, ''); return { t, show };
}

export function* makeCourse(world, kit, street) {
  const { route, stream, land } = world, L = route.length, { rails: RAILS, crowd: CROWD, strew: STREW, straw: STRAW, bunting: BUNTING, head, field, quiet } = COURSES[route.id] || COURSES.crit, bang = { value: 0 }, small = world.q.level < 2, ADS = adsFor(route.id), { t: tex, cells } = sheet(small, head, ADS), M1 = things(bang), [M2, D2] = steel(bang), M3 = board(bang, tex), lapB = lapBoard(), M4 = board({ value: 0 }, lapB.t), rnd = kit.rnd, H = (x, z) => land.height(x, z);
  const hw = s => { const u = route.lap(s) / route.step, i = Math.floor(u); return route.hw[Math.min(route.n - 1, i)]; }, pt = (s, x, y = 0) => { const q = route.at(s, {}); return [q.x - q.fz * x, q.y + y, q.z + q.fx * x, q]; };
  const walk = (s, side) => { const i = Math.min(route.n - 1, Math.round(route.lap(s) / route.step)); return route.kerb[i] && !route.mouth[side < 0 ? 0 : 1][i]; }; // a pavement here
  const foot = (s, side, x) => { const p = pt(s, side * x), g = H(p[0], p[2]); p[1] = x > hw(s) ? walk(s, side) && x < hw(s) + 1.6 ? p[1] + .155 : Math.max(g, p[1] - 1.5) + .03 : p[1] + .05; return p; };
  const course = world.course = { bang, lap: lapB.show, folk: [], hard: [] /* [x, z, x, z, height, half thickness] of barriers and bales, for tools/bales.js */, zones: CROWD.map(([a, b, side, , loud, hit]) => ({ a, b, side, loud, hit })) }, chunks = new Map(), G = (p, r = 420) => { const k = Math.floor(p[0] / 90) + ',' + Math.floor(p[2] / 90); if (!chunks.has(k)) chunks.set(k, { x: p[0], z: p[2], r, more: [] }); return chunks.get(k).more; };
  // straw bales on the inside of the tight corners. They and the barrier behind them stand up on the pavement there, clear of
  // whoever cuts the corner; aside: how much further out than usual
  const aside = (s, side) => { let m = 0; for (const [a, b, sd] of STRAW) if (sd === side) { const d = Math.max(a - s, s - b, 0), t = Math.max(0, 1 - d / 7); m = Math.max(m, t * t * (3 - 2 * t)); } return m * .78; };
  // the sides that have barriers: the list above and every street that comes out onto the circuit
  const sides = { 1: [], [-1]: [] }; for (const [a, b, side] of RAILS) sides[side].push([a, b]); const mouths = [];
  for (const part of route.parts) for (const [s, side, cl, name] of street[part.id]?.side || []) if (cl < 6) { const w = cl < 5 ? 7 : 5.6, m = s > L / 2 + 900 && s > L - 90 ? s - L : s; mouths.push([m, side, cl, w, name]); if (!sides[side].some(([a, b]) => m - w > a && m + w < b)) sides[side].push([m - w, m + w]); }
  const FLAT = mat({ vertexShader: 'void main(){ gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'void main(){ outColor=vec4(1.); }' }); // what lies flat on the ground throws no shadow
  yield; let n = 0; const order = [...ADS.keys()].sort((a, b) => rnd(a, 3) - rnd(b, 3)); let ad = 0;
  for (const side of [1, -1]) {
    const runs = sides[side].sort((p, q) => p[0] - q[0]), all = []; for (const r of runs) { const l = all[all.length - 1]; if (l && r[0] <= l[1] + 3) l[1] = Math.max(l[1], r[1]); else all.push([...r]); }
    for (const [a, b] of all) {
      const line = s => { const o = aside(s, side); return o > .1 ? foot(s, side, hw(s) - EDGE + o) : pt(s, side * (hw(s) - EDGE)); }, zone = CROWD.find(z => z[2] === side && z[1] > a && z[0] < b), close = zone?.[4] === 1; let s = a, p = line(s), k = 0, two = null;
      while (s < b) {
        let e = s + .4, q = line(e); while (Math.hypot(q[0] - p[0], q[2] - p[2]) < WIDE && e < s + 6) { e += .1; q = line(e); } const P0 = p, P1 = q, S = s, m = [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2], i = k++; s = e; p = q; if (route.self(m[0], m[2], Math.round(route.lap(S) / route.step), -.3) || world.inside?.(m[0], m[2], 0)) continue;
        course.hard.push([P0[0], P0[2], P1[0], P1[2], HIGH, .05]);
        // a board covers two barriers; they stand edge to edge along the finish, elsewhere there is one now and then
        const first = i % 2 === 0, want = close || zone && Math.floor(i / 2) % 3 === 1; if (first) two = want && s + 1 < b ? (ad++ % 4 === 1 ? 'logo' : ad % 4 === 0 ? 'club' : 'ad' + order[Math.floor(ad / 2) % order.length]) : null; const c = two && cells[two], half = i & 1, ph = rnd(m[0], m[2]), sh = zone ? .35 + .65 * zone[5] : 0;
        G([m[0], 0, m[2]]).push(B => {
          const fx = (P1[0] - P0[0]) / WIDE, fz = (P1[2] - P0[2]) / WIDE, nx = -fz * -side, nz = fx * -side, up = h => [[P0[0], P0[1] + .03, P0[2]], [P1[0], P1[1] + .03, P1[2]], [P1[0], P1[1] + .03 + h, P1[2]], [P0[0], P0[1] + .03 + h, P0[2]]]; // n: towards the riders
          B.steel.quad(up(HIGH), [[0, 0], [WIDE, 0], [WIDE, HIGH], [0, HIGH]], [sh, ph, 0], [0, 0, 1, 1]); for (const u of [.12, .88]) B.solid.box(P0[0] + (P1[0] - P0[0]) * u, P0[1] + (P1[1] - P0[1]) * u + .02, P0[2] + (P1[2] - P0[2]) * u, nx, nz, .46, .05, .03, [.30, .31, .32]);
          if (c) { const o = .032, y0 = .16, y1 = 1.0, f = (P, y) => [P[0] + nx * o, P[1] + y, P[2] + nz * o], um = (c.u0 + c.u1) / 2; let [l, r] = half ? [um, c.u1] : [c.u0, um]; if (side < 0) { const w = c.u1 - c.u0; [l, r] = half ? [c.u0 + w / 2, c.u0 + w] : [c.u0, c.u0 + w / 2]; } // left to right as the riders see it
            const A = [f(P0, y0), f(P1, y0), f(P1, y1), f(P0, y1)], uv = side < 0 ? [[l, c.v1], [r, c.v1], [r, c.v0], [l, c.v0]] : [[c.u1 - (l - c.u0), c.v1], [c.u1 - (r - c.u0), c.v1], [c.u1 - (r - c.u0), c.v0], [c.u1 - (l - c.u0), c.v0]]; if (side > 0) { A.reverse(); uv.reverse(); } B.board.quad(A, uv, [sh, ph, 0], [y0, y0, y1, y1].slice()[side > 0 ? 'reverse' : 'slice']()); }
        }); if (++n % 60 === 0) yield;
      }
    }
  }
  // the side roads: a sign for whoever comes down them, and somebody in yellow at the bigger ones
  for (const [s, side, cl, w] of mouths) { const x = hw(s) + (cl < 5 ? 1.5 : .8), p = foot(s, side, x), q = p[3]; G(p).push(B => { for (const [u, name] of [[-1.1, 'closed'], [1.1, cl < 5 ? 'race' : null]]) { if (!name) continue; const c = cells[name], X = p[0] + q.fx * u, Z = p[2] + q.fz * u, y = H(X, Z) + .32, nx = -q.fz * side, nz = q.fx * side, a = .55, h = .75, e = v => [X - nz * v, 0, Z + nx * v], at = (v, t) => { const g = e(v); return [g[0], y + t, g[2]]; }; B.board.quad([at(-a, 0), at(a, 0), at(a, h), at(-a, h)], [[c.u1, c.v1], [c.u0, c.v1], [c.u0, c.v0], [c.u1, c.v0]], [0, 0, 0], [0, 0, 0, 0]); for (const v of [-a, a]) B.solid.box(...at(v, -.34), nx, nz, .5, .04, .36, [.08, .08, .08]); } });
    if (cl < 5 || rnd(p[0], p[2]) < .4) { const m = foot(s - 2.2, side, hw(s) + .55), f = m[3]; course.folk.push({ x: m[0], y: m[1], z: m[2], fx: f.fz * side, fz: -f.fx * side, s: s - 2.2, act: 'watch', vest: 1, loud: 0, hit: 0 }); } }
  yield;
  // the bales, and two at each foot of the arch
  for (const [a, b, side] of [...STRAW, ...(quiet ? [] : [[-2.4, 2.4, 1], [-2.4, 2.4, -1]])]) { const arch = a < 0; for (let s = a; s < b; s += 1.12) { const x = hw(s) + (arch ? .12 : .17), p = foot(s, side, x), q = p[3]; course.hard.push([p[0] - q.fx * .52, p[2] - q.fz * .52, p[0] + q.fx * .52, p[2] + q.fz * .52, .85, .23]); G(p).push(B => { for (const y of arch ? [0] : [0, .43]) B.solid.box(p[0] + (rnd(p[0], y) - .5) * .06, p[1] + y, p[2] + (rnd(p[2], y) - .5) * .06, q.fx, q.fz, 1.04, .46, .42, [.62, .47, .19], 3); }); } }
  // ---- the line, the arch over it, the lap board and the last 150 metres
  { const at = (s, x, y) => { const p = pt(s, x, y); return [p[0], p[1], p[2]]; }, w = hw(0), far = G(pt(0, 0), 900); far.push(B => {
    const Q = .3; for (let j = 0; j < 2; j++) for (let x = -w, i = 0; x < w - .02; x += Q, i++) { const x1 = Math.min(w, x + Q), y = v => (route.crown(0, v) ?? .090 - Math.abs(v) * .012) + .018, k = i + j & 1; B.solid.quad([at(j * Q, x, y(x)), at(j * Q, x1, y(x1)), at(j * Q + Q, x1, y(x1)), at(j * Q + Q, x, y(x))].reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, 1], [0, 0, 0, 0], k ? [.68, .68, .67] : [.018, .018, .02]); }
    if (quiet) return; const q = route.at(0, {}), leg = w + .28, y0 = q.y, dark = [.045, .05, .06], orange = [.80, .16, .03]; for (const x of [-leg, leg]) { const p = at(0, x, 0); B.solid.box(p[0], y0 - .4, p[2], q.fx, q.fz, .42, .42, 5.7, dark); B.solid.box(p[0], y0 + .1, p[2], q.fx, q.fz, .46, .46, .9, orange); }
    { const p = at(0, 0, 0); B.solid.box(p[0], y0 + 4.05, p[2], q.fx, q.fz, .40, 2 * leg + .42, 1.25, dark); } const h = 1.14, W = Math.min(2 * leg, h * 2048 / 260), wide = Math.max(W, 2 * leg - .1) / 2;
    for (const [d, c] of [[-1, cells.finish], [1, cells.back]]) { const P = (x, y) => at(d * .215, -x * d, y).map((v, i) => i === 1 ? y0 + y : v); B.board.quad([P(-wide, 4.1), P(wide, 4.1), P(wide, 4.1 + h), P(-wide, 4.1 + h)], [[c.u0, c.v1], [c.u1, c.v1], [c.u1, c.v0], [c.u0, c.v0]], [0, 0, 1], [0, 0, 0, 0]); } });
    const post = (s, side, cell, wd, ht, y, m) => { const p = foot(s, side, hw(s) + .62), q = p[3]; (m ? far : G(p)).push(B => { const X = [-q.fz, q.fx], P = (u, v) => [p[0] + X[0] * u, p[1] + v, p[2] + X[1] * u]; (m ? B.lap : B.board).quad([P(-wd / 2, y), P(wd / 2, y), P(wd / 2, y + ht), P(-wd / 2, y + ht)], cell ? [[cell.u0, cell.v1], [cell.u1, cell.v1], [cell.u1, cell.v0], [cell.u0, cell.v0]] : [[0, 1], [1, 1], [1, 0], [0, 0]], [0, 0, 0], [0, 0, 0, 0]); for (const u of [-wd * .36, wd * .36]) { const g = P(u, 0); B.solid.box(g[0] + q.fx * .05, g[1] - .3, g[2] + q.fz * .05, q.fx, q.fz, .06, .06, y + ht + .2, [.05, .05, .055]); } }); };
    post(5.5, -1, null, 1.7, 1.28, 2.35, 1); if (!quiet) for (const m of [150, 100, 50]) post(-m, 1, cells['m' + m], .95, .96, 1.75); }
  yield;
  // ---- bunting: to and fro between the lamp posts, and straight across by the finish
  const COL = [[.70, .02, .03], [.80, .80, .78], [.02, .07, .34], [.80, .55, .02], [.02, .33, .12], [.75, .20, .02]], TEAL = [[.0, .26, .30], [.80, .80, .78], [.02, .02, .025]], top = 5.35, lamps = (route.lamps || []).filter(l => l), string = (a, b, sag, col) => { const l = Math.hypot(a[0] - b[0], a[2] - b[2]), m = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], n = Math.round(l / .36), at = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * sag * u * (1 - u), a[2] + (b[2] - a[2]) * u], dx = (b[0] - a[0]) / l * .115, dz = (b[2] - a[2]) / l * .115;
    G(m).push(B => { B.wires.sag(a, b, sag, .009, 12); for (let i = 0; i < n; i++) { const p = at((i + .5) / n), c = col[i % col.length]; B.solid.quad([[p[0] - dx, p[1], p[2] - dz], [p[0] + dx, p[1], p[2] + dz], [p[0], p[1] - .30, p[2]]], [[0, 0], [1, 0], [.5, 1]], [0, 0, 2], [0, 0, 1], c); } }); };
  const cyc = lamps.length ? [...lamps, [lamps[0][0] + L, ...lamps[0].slice(1)]] : []; for (let i = 0; i < cyc.length - 1; i++) { const a = cyc[i], b = cyc[i + 1]; if (b[0] - a[0] > 80 || !BUNTING.some(([u, v]) => [0, L].some(o => a[0] >= u + o && a[0] <= v + o))) continue; string([a[2], a[3] + top, a[4]], [b[2], b[3] + top, b[4]], Math.min(1.1, (b[0] - a[0]) * .03), a[0] > 1000 && a[0] < 2000 ? TEAL.concat(COL.slice(0, 3)) : COL); }
  if (!quiet) for (const s of [-66, -52, -38, -24, -11, 13, 27, 41, 55]) { const a = foot(s, -1, hw(s) + .5), b = foot(s, 1, hw(s) + .5); for (const p of [a, b]) G(p).push(B => B.solid.box(p[0], p[1] - .3, p[2], 1, 0, .055, .055, 5.4, [.72, .72, .70])); string([a[0], a[1] + 5.05, a[2]], [b[0], b[1] + 5.05, b[2]], .45, s % 2 ? TEAL : COL); }
  yield;
  // ---- where people stand: two rows behind the barriers, the first against them, and a few along the pavements
  const many = [.4, .6, .9, 1, 1][small && world.q.lite ? 0 : world.q.level + 1], put = (s, side, x, o) => { const p = foot(s, side, x), q = p[3]; if (world.inside?.(p[0], p[2], -.2) || route.self(p[0], p[2], Math.round(route.lap(s) / route.step), .3)) return; course.folk.push({ x: p[0], y: p[1], z: p[2], fx: q.fz * side, fz: -q.fx * side, s, ...o }); };
  for (const [a, b, side, per, loud, hit] of CROWD) for (let r = 0; r < 2; r++) { const gap = (r ? 1.55 : .78) / per / many; for (let s = a + gap * .5, i = 0; s < b; s += gap, i++) { const u = rnd(s + r * 7, side), S = s + (u - .5) * gap * .55; if (!hit && route.mouth[side < 0 ? 0 : 1][Math.min(route.n - 1, Math.round(route.lap(S) / route.step))]) continue; /* not across the end of a street */ put(S, side, hw(S) - EDGE + aside(S, side) + (hit ? 0 : .14) + (r ? 1.12 + u * .3 : .50), { loud, hit: r ? 0 : hit, row: r }); } yield; }
  for (const [a, b, per] of STREW) for (let s = a; s < b; s += 1 / per / Math.max(.6, many)) { const u = rnd(s, 5), side = u < .5 ? 1 : -1, S = s + u * 9; if (!walk(S, side) && !field) continue; for (let k = 0; k < 1 + Math.floor(rnd(s, 9) * 2.6); k++) put(S + k * .72, side, hw(S) + .55 + rnd(S, k) * .3, { loud: .25, hit: 0 }); }
  yield;
  if (route.ride.track) { yield* (route.ride.track === 'grand' ? makeSilverstone : makeTrack)(world, kit, { G, pt, foot, hw, rnd, course, Build, board }); }
  for (const c of chunks.values()) stream.add({ x: c.x, z: c.z, r: c.r, ground: 1, into: kit.solid, *make() {
    const B = { solid: new Build(), flat: new Build(), steel: new Build(), board: new Build(), lap: new Build(), wires: new kit.Wires() }, O = new THREE.Group(); let i = 0; for (const f of c.more) { f(B); if (++i % 12 === 0) yield; }
    for (const [k, m] of [['solid', M1], ['board', M3], ['lap', M4]]) { const o = B[k].mesh(m); if (o) O.add(o); } const p = B.flat.mesh(M1); if (p) { p.userData.depth = FLAT; O.add(p); } const s = B.steel.mesh(M2); if (s) { s.renderOrder = 5; s.userData.depth = D2; O.add(s); } const w = B.wires.mesh(kit.wm); if (w) O.add(w); return O;
  } });
}
