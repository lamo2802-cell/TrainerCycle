// What people have painted on the road for the riders, as on every famous climb: cheers, a 312 for the big ride round the
// island, arrows, hearts. On the steep stretches only, to be read on the way up, and half worn away by the cars. Where they
// are is made up, and the same every time.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

const WORDS = ['VAMOS', 'ÀNIM!', '312', 'FORÇA', 'VENGA', 'ALLEZ', 'AMUNT', 'GO GO', '♥', '↑', 'UP UP', 'PUTJA'], COLS = 2, ROWS = 6, STEP = .5, AT = [[0, .09], [1.5, .075], [2.9, .045]];
const hash = (a, k) => { let h = Math.imul(Math.round(a), 374761393) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const crown = x => { const a = Math.abs(x); for (let i = 1; i < 3; i++) if (a <= AT[i][0]) return AT[i - 1][1] + (AT[i][1] - AT[i - 1][1]) * (a - AT[i - 1][0]) / (AT[i][0] - AT[i - 1][0]); return .045; };

// the words, written with a wide brush by somebody in a hurry
function picture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1536; const x = c.getContext('2d'), W = 512, H = 256; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1536); x.strokeStyle = x.fillStyle = '#fff'; x.lineJoin = x.lineCap = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
  WORDS.forEach((w, i) => {
    const X = (i % 2 + .5) * W, Y = (Math.floor(i / 2) + .5) * H; x.save(); x.translate(X, Y); x.lineWidth = 26;
    if (w === '♥') { x.beginPath(); x.moveTo(0, 84); x.bezierCurveTo(-150, -10, -92, -106, 0, -40); x.bezierCurveTo(92, -106, 150, -10, 0, 84); x.stroke(); }
    else if (w === '↑') { x.beginPath(); x.moveTo(0, 92); x.lineTo(0, -84); x.moveTo(-74, -10); x.lineTo(0, -88); x.lineTo(74, -10); x.stroke(); }
    else { const L = [...w], g = 440 / Math.max(3.4, L.length); x.font = '600 176px "Arial Narrow", Arial, sans-serif'; x.lineWidth = 9; L.forEach((l, k) => { const r = e => hash(i * 31 + k * 7, e) - .5; x.save(); x.translate((k - (L.length - 1) / 2) * g + r(1) * 8, r(2) * 20 + 4); x.rotate(r(3) * .16); x.scale(Math.min(1, g / (x.measureText(l).width + 16)), 1 + r(4) * .12); x.fillText(l, 0, 0); x.strokeText(l, 0, 0); x.restore(); }); }
    x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.flipY = false; return t;
}

const VS = `in vec4 info; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vI; void main(){ vP=position; vN=normal; vU=uv; vI=info; gl_Position=projectionMatrix*toEye(vP); }`;
const FS = COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vI; uniform sampler2D uT;
void main(){ vec2 p=vP.xz; float d=distance(vP,uCam),a=texture(uT,vU).r; float wear=vnoise(p*9.)*.45+vnoise(p*37.)*.35+fbm2(p*1.3)*.5; a*=1.-smoothstep(vI.w,vI.w+.28,wear)*(1.-.5*smoothstep(25.,70.,d)); if(a<.42) discard;
  vec3 n=normalize(vN); if(n.y<0.) n=-n; vec3 c=vI.rgb*(.72+.4*vnoise(p*14.)); vec3 L=groundL(p,1.); outColor=vec4(haze(shade(c,n,normalize(uCam-vP),.72,0.,L.x*castShadow(vP,n),mix(1.,L.y,.8))*daylight(vP),vP),1.); }`;

export function paintRoad(route, stream, scene) {
  const marks = [], W = Math.round(240 / route.step); let next = 200;
  for (let i = W; i < route.n - W; i += 5) {
    const s = i * route.step; if (s < next) continue; const g = (route.p[i + W >> 0][1] - route.p[i - W][1]) / (2 * W * route.step); if (Math.abs(g) < .042) continue;
    const up = Math.sign(g), k = Math.round(route.p[i][0] * 3 + route.p[i][2]), many = hash(k, 1) < .3 ? 3 : hash(k, 1) < .6 ? 2 : 1; next = s + 190 + 520 * hash(k, 2);
    for (let j = 0; j < many; j++) { const c = s + j * (5 + 2 * hash(k, 20 + j)) * up; if ([-3, 0, 3].some(e => { const q = Math.round((c + e) / route.step); return route.tunnelAt(c + e, 4) || route.round(c + e, 6) || route.again(c + e) || route.town?.[q] || route.unmid?.[q] || route.narrow(c + e) || route.turnings?.[q] || route.open && (route.open[q * 2] || route.open[q * 2 + 1]); })) continue;
      const word = Math.floor(hash(k, 30 + j) * WORDS.length), small = WORDS[word].length < 2, half = hash(k, 40 + j) < .45 || small, w = small ? 1.9 : half ? 2.1 : 4.3, x = half ? 1.42 * (hash(k, 50 + j) < .7 ? 1 : -1) * up : 0; marks.push({ s: c, up, word, w, x, l: small ? 2.2 : half ? 2.3 : 3.5, c: hash(k, 60 + j), worn: .50 + .30 * hash(k, 70 + j) }); }
  }
  if (!marks.length) return marks; let m = null; const t = { x: 0, y: 0, z: 0 }, material = () => m ||= mat({ uniforms: { uT: { value: picture() } }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: VS, fragmentShader: FS });
  for (let a = 0; a < marks.length;) { // the ones that are close together make one piece
    let b = a + 1; while (b < marks.length && Math.abs(marks[b].s - marks[a].s) < 60) b++; const list = marks.slice(a, b), c = route.at(list[0].s, {}); a = b;
    stream.add({ x: c.x, z: c.z, r: 230, into: scene, *make() {
      const P = [], T = [], E = [], I = []; for (const q of list) { const u0 = q.word % COLS / COLS, v0 = Math.floor(q.word / COLS) / ROWS, xs = [...new Set([-q.w / 2, q.w / 2, ...[-1.5, 0, 1.5].map(v => v - q.x).filter(v => Math.abs(v) < q.w / 2 - .02)])].sort((a, b) => a - b), n = Math.ceil(q.l / STEP), col = q.c < .68 ? [.60, .60, .57] : q.c < .84 ? [.60, .46, .06] : [.20, .36, .52], base = P.length / 3;
        for (let j = 0; j <= n; j++) { const s = q.s + (j / n - .5) * q.l, r = route.at(s, t); for (const v of xs) { const x = q.x + v; P.push(r.x - r.fz * x, r.y + crown(x) + .010, r.z + r.fx * x); T.push(u0 + (.5 + v / q.w * q.up) / COLS, v0 + (.5 - (j / n - .5) * q.up) / ROWS); E.push(...col, q.worn); } }
        const w = xs.length; for (let j = 0; j < n; j++) for (let k = 0; k < w - 1; k++) { const o = base + j * w + k; I.push(o, o + 1, o + w, o + 1, o + w + 1, o + w); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(E, 4)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, material()); o.renderOrder = 1.2; return o; } });
  }
  return marks;
}
