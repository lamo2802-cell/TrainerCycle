// What the crowd holds up: cardboard signs and painted bedsheets with the name of whoever is riding. The name comes from their
// own account and is only drawn on their own screen. Without one the signs cheer for everybody.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, LIGHT } from './glsl.js';
import { circuit } from './circuits.js';

// the first name, fit to paint on a sign; an address or anything odd gives none
export const firstName = t => { const w = String(t || '').trim().split(/\s+/)[0] || ''; return /^[\p{L}][\p{L}\p{M}'’-]{0,13}$/u.test(w) ? w.toUpperCase() : ''; };
export const CARDS = 8, SHEETS = 2;
const PEN = '"Comic Sans MS", "Chalkboard SE", "Marker Felt", "Overpass", sans-serif', CW = 512, CH = 340, SH = 256, TALL = CH * CARDS / 2 + SH * SHEETS;
const CARD = [.80, .53], SHEET = .62; // metres
const words = (n, { king, home }) => n ? { cards: [[['ALLEZ', n + '!'], '#f3efe4', '#c2121c'], [['GO', n, 'GO!'], '#ffd42a', '#15181d'], [[n, '♥'], '#ffffff', '#1b3f94'], [['DIG IN', n + '!'], '#c79a63', '#1a130c'], [[n, 'YOU LEGEND'], '#ff8fb8', '#1a1022'], [['HURRY UP ' + n, 'TEA’S GETTING', 'COLD'], '#f7f5ee', '#12663a'], [['COME ON', n], '#7fd0ee', '#101820'], [[n + ' FOR', 'KING OF', king], '#fff3b0', '#b3130f']], sheets: [['ALLEZ ALLEZ ' + n + '!', '#efece2', '#0b7580'], ['GO ON ' + n + '!', '#f4f2ea', '#b8141d']] }
  : { cards: [[['ALLEZ', 'ALLEZ!'], '#f3efe4', '#c2121c'], [['GO', 'GO', 'GO!'], '#ffd42a', '#15181d'], [['KEEP', 'PEDALLING'], '#ffffff', '#1b3f94'], [['DIG IN!'], '#c79a63', '#1a130c'], [['YOU', 'LEGEND'], '#ff8fb8', '#1a1022'], [['HURRY UP', 'TEA’S GETTING', 'COLD'], '#f7f5ee', '#12663a'], [['COME ON!'], '#7fd0ee', '#101820'], [['NEARLY', 'THERE!', '(IT ISN’T)'], '#fff3b0', '#b3130f']], sheets: [['ALLEZ ALLEZ ALLEZ!', '#efece2', '#0b7580'], ['COME ON ' + home + '!', '#f4f2ea', '#b8141d']] };
function sheet(name, small, at) {
  const c = document.createElement('canvas'), k = small ? .5 : 1; c.width = 1024 * k; c.height = TALL * k; const x = c.getContext('2d'); x.scale(k, k); x.textBaseline = 'middle'; x.textAlign = 'center'; x.lineJoin = 'round'; let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // by hand: every letter stands a little askew
  const say = (t, X, Y, w, h, col) => { x.fillStyle = x.strokeStyle = col; if (t === '♥') { const q = h * .46; x.beginPath(); x.moveTo(X, Y + q); x.bezierCurveTo(X - q * 2.1, Y - q * .3, X - q * .9, Y - q * 1.5, X, Y - q * .45); x.bezierCurveTo(X + q * .9, Y - q * 1.5, X + q * 2.1, Y - q * .3, X, Y + q); x.fillStyle = '#d3122b'; x.fill(); return; }
    let px = h; const gap = 1.05, long = () => { x.font = `700 ${px}px ${PEN}`; let s = 0; for (const l of t) s += x.measureText(l).width * gap * (l === ' ' ? 1.8 : 1); return s; }; let W = long(); if (W > w) { px *= w / W; W = long(); } x.lineWidth = px * .045; let at = X - W / 2; for (const l of t) { const q = x.measureText(l).width * gap * (l === ' ' ? 1.8 : 1); x.save(); x.translate(at + q / 2, Y + (r() - .5) * px * .09); x.rotate((r() - .5) * .13); x.fillText(l, 0, 0); x.strokeText(l, 0, 0); x.restore(); at += q; } };
  const W = words(name, at); W.cards.forEach(([l, bg, col], i) => { const X = (i & 1) * CW, Y = (i >> 1) * CH, H = (CH - 44) / l.length; x.fillStyle = bg; x.fillRect(X, Y, CW, CH); l.forEach((t, j) => say(t, X + CW / 2, Y + 24 + H * (j + .5), CW - 56, Math.min(150, H * .92), col)); });
  W.sheets.forEach(([t, bg, col], i) => { const Y = CH * CARDS / 2 + i * SH; x.fillStyle = bg; x.fillRect(0, Y, 1024, SH); say(t, 512, Y + SH / 2 + 4, 940, 170, col); });
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = small ? 2 : 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
// position: across and up, -.5 to .5, and what it is: 0 the sign, 1 a pole at either end of a sheet. at: the middle of the sign and
// how far it leans over; way: which way it faces, which picture, a chance; how: width and height, how much it flaps
const PLACE = `in vec4 iAt; in vec4 iWay; in vec4 iHow; uniform float uTime; vec3 place(vec3 q,out vec3 n){ bool cloth=iWay.z>=${CARDS}.; vec2 u=q.xy*iHow.xy; float z=0.,d=0.; vec3 F=vec3(iWay.x,0.,iWay.y),R=vec3(iWay.y,0.,-iWay.x);
  if(q.z>.5){ float e=sign(q.x),k=abs(q.x)-.5; u=vec2(e*(iHow.x*.5)+(k-.05)*.35,mix(-.86,iHow.y*.5+.03,q.y+.5)); z=(q.z-1.5)*.03; if(!cloth) u=vec2(0.,-9.); }
  else if(cloth){ float w=1.-4.*q.x*q.x,a=u.x*3.4+uTime*3.1+iWay.w*40.; z=w*(.07*sin(a)+.03*sin(a*2.3+u.y*5.)); d=w*(.07*3.4*cos(a)+.03*7.8*cos(a*2.3+u.y*5.)); u.y-=w*.05; }
  else z=.03*(1.-4.*q.x*q.x)*(iWay.w-.4); // cardboard bends a little
  float c=cos(iAt.w),s=sin(iAt.w); u=mat2(c,s,-s,c)*u; n=normalize(F-R*d); return iAt.xyz+R*u.x+vec3(0.,u.y,0.)+F*z; }`;
export class Placards {
  constructor(w, name, max) {
    const g = new THREE.InstancedBufferGeometry(), P = [], I = [], nx = 10, ny = 2; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push(i / nx - .5, j / ny - .5, 0); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
    for (const e of [-1, 1]) { const o = P.length / 3; for (const y of [-.5, .5]) for (const [k, z] of [[0, 1], [.1, 1], [.1, 2], [0, 2]]) P.push(e * (.5 + k), y, z); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; I.push(o + i, o + j, o + 4 + j, o + i, o + 4 + j, o + 4 + i); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); for (const k of ['iAt', 'iWay', 'iHow']) { const q = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); } g.instanceCount = 0; this.max = max; this.n = 0; this.g = g;
    const uv = `vec4 cell(float k){ return k<${CARDS}.?vec4(mod(k,2.)*.5,floor(k*.5)*${(CH / TALL).toFixed(5)},.5,${(CH / TALL).toFixed(5)}):vec4(0.,${(CH * CARDS / 2 / TALL).toFixed(5)}+(k-${CARDS}.)*${(SH / TALL).toFixed(5)},1.,${(SH / TALL).toFixed(5)}); }`;
    const o = this.o = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, uniforms: { uT: { value: sheet(name, w.q.level < 2, w.route.ride?.tt ? { king: 'THE CLOCK', home: 'LEGS' } : circuit(w.route.id)) } }, vertexShader: PLACE + uv + `out vec3 vP; out vec3 vN; out vec2 vU; flat out float vK; void main(){ vP=place(position,vN); vec4 c=cell(iWay.z); vU=c.xy+c.zw*mix(vec2(.006),vec2(.994),vec2(position.x+.5,.5-position.y)); vK=position.z>.5?2.:iWay.z<${CARDS}.?0.:1.; gl_Position=projectionMatrix*toEye(vP); }`,
      fragmentShader: COMMON + SHADOW + LIGHT + `in vec3 vP; in vec3 vN; in vec2 vU; flat in float vK; uniform sampler2D uT; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),t=texture(uT,vU).rgb,c=t*t*.82; bool back=dot(n,v)<0.; if(back) n=-n; if(vK>1.5) c=vec3(.36,.25,.14); else if(back) c=vK>.5?c*.55+.2:vec3(.42,.29,.17); float s=castShadow(vP,n); outColor=vec4(haze(shade(c,n,v,.9,0.,s,1.)+(vK<1.5&&!back?c*.12:vec3(0.)),vP),1.); }` }));
    o.userData.depth = mat({ side: THREE.DoubleSide, vertexShader: PLACE + 'void main(){ vec3 n; gl_Position=projectionMatrix*toEye(place(position,n)); }', fragmentShader: 'void main(){ outColor=vec4(1.); }' }); o.userData.cast = w.q.level > 0; o.userData.castMax = 1; o.frustumCulled = false; o.visible = false; w.scene.add(o);
  }
  begin() { this.n = 0; }
  put(x, y, z, lean, fx, fz, kind, luck, wide = CARD[0], high = kind < CARDS ? CARD[1] : SHEET) { if (this.n >= this.max) return; const i = this.n++, A = this.g.attributes; A.iAt.setXYZW(i, x, y + high / 2, z, lean); A.iWay.setXYZW(i, fx, fz, kind, luck); A.iHow.setXYZW(i, wide, high, 0, 0); }
  end() { const o = this.o, n = this.n; o.visible = n > 0; o.userData.vis = undefined; if (!n && !this.g.instanceCount) return; this.g.instanceCount = n; for (const k of ['iAt', 'iWay', 'iHow']) { const q = this.g.attributes[k]; q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true; } }
}
