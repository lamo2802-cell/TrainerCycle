// Where the road goes through the rock: the tunnel under En Fumat, and the gap between two cliffs above Sa Calobra.
import * as THREE from './lib/three.module.min.js';
import { U, mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';
import { Mesher } from './stream.js';

const h2 = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const rough = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1) * .3 + noise(x * 4.7, y * 4.7 + 5) * .15 - .5;

let rock = null;
function rockMat(tex) { // the cliff's own stone, laid on from three sides
  return rock && rock.uniforms.uC.value === tex.rock_c ? rock : rock = mat({
    uniforms: { uC: { value: tex.rock_c }, uN: { value: tex.rock_n } }, side: THREE.DoubleSide,
    vertexShader: 'out vec3 vP; out vec3 vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*toEye(vP); }',
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; uniform sampler2D uC,uN;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; vec3 c=vec3(0.),dn=vec3(0.); float ao=0.;
  for(int i=0;i<2;i++){ vec3 q=vP/(i==0?7.4:2.6)+float(i)*.37; float k=i==0?.6:.4; vec4 a=texture(uC,q.zy)*w.x+texture(uC,q.xz)*w.y+texture(uC,q.xy)*w.z; vec4 x=texture(uN,q.zy),y=texture(uN,q.xz),z=texture(uN,q.xy); c+=a.rgb*a.rgb*k; ao+=(x.w*w.x+y.w*w.y+z.w*w.z)*k; dn+=(vec3(0.,x.y-.5,x.x-.5)*w.x+vec3(y.x-.5,0.,y.y-.5)*w.y+vec3(z.x-.5,z.y-.5,0.)*w.z)*2.*k; }
  float st=fbm2(vec2(vP.x+vP.z,vP.y*.16)*.9); c*=mix(.55,1.15,smoothstep(.3,.62,st)); c=mix(c,c*vec3(1.22,.93,.66),smoothstep(.55,.72,fbm2(vP.xz*.09+vP.y*.1))*.5);
  float in_=daylight(vP); vec3 L=groundL(vP.xz,nearW(vP.xz)); L.x=in_<1.?1.:max(L.x,.55); float s=castShadow(vP,n);
  outColor=vec4(haze(shade(c,normalize(n+dn*1.1),v,.92,0.,L.x*s,ao*mix(1.,L.y,.6))*in_,vP),1.); }`,
  });
}
// a sheet of rock from rows of points, smooth where rows meet
function sheet(rows) { const P = [], I = [], w = rows[0].length; for (const r of rows) for (const p of r) P.push(...p); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < w - 1; i++) { const k = j * w + i; I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }

const SIDE = 3.95, SPRING = 2.3, RISE = 3.0; // half the width, height of the straight walls, height of the vault above them
const vault = t => t < .22 ? [-SIDE, SPRING * t / .22] : t > .78 ? [SIDE, SPRING * (1 - t) / .22] : [-Math.cos((t - .22) / .56 * Math.PI) * SIDE, SPRING + Math.sin((t - .22) / .56 * Math.PI) * RISE];

export class Tunnel {
  constructor(route, { a, b }, land, tex, stream, group) {
    const A = route.at(a, {}), B = route.at(b, {}), M = route.at((a + b) / 2, {}), l0 = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / l0, uz = (B.z - A.z) / l0;
    // the shaders know a tunnel as one long even curve: the one that lies closest to the road, p + q t + r 4t(1 - t) metres to the side
    let p = 0, q = 0, r = -(M.x - A.x) * uz + (M.z - A.z) * ux; { const S = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (let i = 0; i <= 40; i++) { const c = route.at(a + (b - a) * i / 40, {}), t = ((c.x - A.x) * ux + (c.z - A.z) * uz) / l0, f = [1, t, 4 * t * (1 - t), -(c.x - A.x) * uz + (c.z - A.z) * ux]; for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) S[j][k] += f[j] * f[k]; }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (i !== j) { const f = S[i][j] / S[j][j]; for (let k = j; k < 4; k++) S[i][k] -= S[j][k] * f; } const w = S.map((s, i) => s[3] / s[i]); if (w.every(Number.isFinite)) [p, q, r] = w; }
    A.x -= uz * p; A.z += ux * p; B.x -= uz * (p + q); B.z += ux * (p + q); const l = this.len = Math.hypot(B.x - A.x, B.z - A.z), x = this.x = (B.x - A.x) / l, z = this.z = (B.z - A.z) / l; this.a = { x: A.x, y: A.y, z: A.z }; this.rise = B.y - A.y;
    this.sag = r; this.use = () => { U.uTunA.value.set(A.x, A.y, A.z, l); U.uTunB.value.set(x, z, this.rise, this.sag); }; this.use(); this.mx = M.x; this.mz = M.z;
    const at = (s, u, y) => { const q = route.at(s, {}); return [q.x - q.fz * u, q.y + y, q.z + q.fx * u]; }, N = Math.round((b - a) / 1.6), R = 26;
    stream.add({ x: M.x, z: M.z, r: 1100, into: group, *make() {
      const G = new THREE.Group(), rows = []; for (let i = 0; i <= N; i++) { const s = a + (b - a) * i / N, r = [at(s, -2.9, -.14)]; for (let k = 0; k <= R; k++) { const [u, y] = vault(k / R), e = 1 + rough(i * .45, k * .5) * .16 * (i && i < N ? 1 : 0); r.push(at(s, u * e, y * e - .12)); } r.push(at(s, 2.9, -.14)); rows.push(r); if (i % 20 === 0) yield; }
      G.add(new THREE.Mesh(sheet(rows), rockMat(tex))); yield;
      const M = new Mesher(), W = 6.6, H = 7.4; for (const [s, d] of [[a, -1], [b, 1]]) { // a stone front at each mouth
        const f = (u, y, o = 0) => at(s + d * o, u, y); for (let k = 0; k < R; k++) { const p = vault(k / R), q = vault((k + 1) / R), out = ([u, y], t) => t < .22 ? [-W, y] : t > .78 ? [W, y] : [Math.max(-W, Math.min(W, u * 1.75)), H], P = out(p, k / R), Q = out(q, (k + 1) / R);
          M.quad(f(...p, .35), f(...q, .35), f(...Q, .35), f(...P, .35), p, q, Q, P); M.quad(f(...p, .35), f(...q, .35), f(...q, -.6), f(...p, -.6), [0, k * .5], [0, k * .5 + .5], [1, k * .5 + .5], [1, k * .5]); }
        for (const e of [-1, 1]) { M.quad(f(e * SIDE, -1.5, .35), f(e * W, -1.5, .35), f(e * W, 0, .35), f(e * SIDE, 0, .35), [0, 0], [2.6, 0], [2.6, 1.5], [0, 1.5]); M.quad(f(e * W, -1.5, .35), f(e * W, -1.5, -4), f(e * W, H, -4), f(e * W, H, .35), [0, 0], [4.3, 0], [4.3, H + 1.5], [0, H + 1.5]); }
        M.quad(f(-W, H, .55), f(W, H, .55), f(W, H, -4), f(-W, H, -4), [0, 0], [2 * W, 0], [2 * W, 4.5], [0, 4.5]); M.quad(f(-W, H, .55), f(W, H, .55), f(W, H - .4, .55), f(-W, H - .4, .55), [0, 0], [2 * W, 0], [2 * W, .4], [0, .4]); M.quad(f(-W, H - .4, .55), f(W, H - .4, .55), f(W, H - .4, .3), f(-W, H - .4, .3), [0, 0], [2 * W, 0], [2 * W, .25], [0, .25]);
      }
      G.add(new THREE.Mesh(M.geo(), group.userData.stone)); return G;
    } });
  }
  // is a point between the walls (more: metres beyond each mouth)?
  inside(p, more = 0) { const x = p.x - this.a.x, z = p.z - this.a.z, a = x * this.x + z * this.z, t = a / this.len; if (a < -more || a > this.len + more) return false; const c = -x * this.z + z * this.x - this.sag * 4 * t * (1 - t), y = p.y - this.a.y - this.rise * t; return Math.abs(c) < SIDE + 1 && y > -3 && y < SPRING + RISE + 1; }
}

// Two cliffs with the road between them
export function* makeGap(at, land, tex) {
  const G = new THREE.Group(); for (const e of [-1, 1]) {
    const L = e > 0 ? 13 : 9, H = e > 0 ? 13 : 9.5, W = e > 0 ? 9 : 14, nu = 30, rows = []; for (let j = 0; j <= 22; j++) { const row = []; for (let i = 0; i <= nu; i++) {
      const u = -L + 2 * L * i / nu, end = Math.max(0, 1 - Math.pow(Math.abs(u) / L, 3.2)), top = H * Math.pow(end, .55) * (.72 + .30 * noise(u * .28 + e * 7, 3) + .22 * noise(u * .9 + e * 3, 8)), face = j <= 13, v = face ? j / 13 : 1, w = face ? 0 : (j - 13) / 9;
      const lean = face ? (v < .55 ? .5 * v : .28 - (v - .55) * .9) + rough(u * .33 + e * 31, v * top * .4) * 2.6 * Math.min(1, v * 4 + .25) : -.1; const o = 3.55 + (1 - end) * 5.5 + Math.max(-.1, lean) + w * W, g = at(u, e * o); const y0 = land.height(g[0], g[2]); const y = face ? -1.4 + v * (top + 1.4) : top * (1 - Math.pow(Math.max(0, w - .38) / .62, 1.5)) * (1 - .18 * w) + rough(u * .5, w * 6 + e) * 3.2 * Math.min(1, (1 - w) * 2) * end; row.push([g[0], face ? Math.min(y0, g[1]) * (1 - v) + (g[1] + top) * v - 1.2 * (1 - v) : Math.max(g[1] + y, y0 - 1.5 * w), g[2]]);
    } rows.push(row); } G.add(new THREE.Mesh(sheet(rows), rockMat(tex))); yield;
  } return G;
}
