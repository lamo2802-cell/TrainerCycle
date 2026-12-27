// The road itself, the walls that hold it to the hillside, and the bridge where it loops over itself.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

export const HALF = 2.9; // metres from the centre to the edge of the tarmac

export class Route {
  constructor(j) {
    this.p = j.road; this.step = j.step; this.n = j.road.length; this.length = (this.n - 1) * this.step;
    // Frenet-like frame per point: forward and right in plan
    this.f = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(this.n - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    let g = this.p.map((_, i) => { const a = this.p[Math.max(0, i - 3)], b = this.p[Math.min(this.n - 1, i + 3)]; return (b[1] - a[1]) / ((Math.min(this.n - 1, i + 3) - Math.max(0, i - 3)) * this.step); }); this.g = g;
  }
  // position, heading and gradient at distance s along the line from the top junction to the port
  at(s, out = {}) {
    const u = Math.min(this.n - 1.001, Math.max(0, s / this.step)), i = Math.floor(u), t = u - i, p = this.p, m = (k, c) => p[Math.min(this.n - 1, Math.max(0, k))][c];
    const cr = c => { const a = m(i - 1, c), b = m(i, c), d = m(i + 1, c), e = m(i + 2, c); return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); };
    out.x = cr(0); out.y = cr(1); out.z = cr(2); const a = this.f[i], b = this.f[Math.min(this.n - 1, i + 1)]; let fx = a[0] * (1 - t) + b[0] * t, fz = a[1] * (1 - t) + b[1] * t; const l = Math.hypot(fx, fz) || 1; out.fx = fx / l; out.fz = fz / l;
    out.grade = this.g[i] * (1 - t) + this.g[Math.min(this.n - 1, i + 1)] * t; return out;
  }
}

function strip(rows, w) { // rows: arrays of w vertices {p,u,v}
  const P = [], T = [], I = []; for (const r of rows) for (const a of r) { P.push(a[0], a[1], a[2]); T.push(a[3], a[4]); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export function makeRoad(route, tex) {
  const group = new THREE.Group(), X = [-4.35, -3.75, -3.05, -2.9, -1.5, 0, 1.5, 2.9, 3.05, 3.75, 4.35], Y = [-.5, -.05, .02, .045, .075, .09, .075, .045, .02, -.05, -.5];
  const m = mat({
    uniforms: { uAspC: { value: tex.asphalt_c }, uAspN: { value: tex.asphalt_n }, uGndC: { value: tex.ground_c }, uGndN: { value: tex.ground_n } }, side: THREE.DoubleSide,
    vertexShader: `out vec3 vP; out vec3 vN; out vec2 vU; void main(){ vP=position; vN=normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; uniform sampler2D uAspC,uAspN,uGndC,uGndN;
void main(){ float u=vU.x,s=vU.y,au=abs(u); vec2 p=vP.xz; vec3 v=normalize(uCam-vP); vec3 n=normalize(vN); if(n.y<0.) n=-n; float d=distance(uCam,vP);
  vec3 t=normalize(vec3(dFdx(s)*dFdy(vP)-dFdy(s)*dFdx(vP))+1e-9); vec3 rt=normalize(cross(n,t)+1e-9);
  vec2 q=vec2(u,s)/4.; vec4 ac=texture(uAspC,q),an=texture(uAspN,q); vec4 a2=texture(uAspC,q.yx*.37+.2);
  vec3 col=ac.rgb*ac.rgb; col*=1.75; 
  float mac=fbm2(vec2(u*.35,s*.045)); float big=fbm2(vec2(u*.8+9.,s*.21)); col*=.78+.55*mac; 
  // wheel tracks polished lighter, damp darker centre and edges
  float tr=exp(-pow((au-1.35)/.52,2.)); col*=mix(.93,1.13,tr); col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.09,1.02,.93),.6);
  // repairs: rectangles of newer tarmac with sealed joints
  float cell=floor(s/23.); float h1=hash12(vec2(cell,3.)); vec2 c0=vec2((hash12(vec2(cell,5.))-.5)*3.2,(cell+.5)*23.+(h1-.5)*8.), hw=vec2(.5+hash12(vec2(cell,7.))*1.1,1.+hash12(vec2(cell,9.))*3.5); vec2 e=hw-abs(vec2(u,s)-c0+(vnoise(p*3.)-.5)*.08); float pe=min(e.x,e.y); 
  if(h1>.66){ float in_=smoothstep(-.01,.01,pe); col=mix(col,col*.62,in_); col=mix(col,vec3(.018),smoothstep(.035,.012,abs(pe))*.8); }
  float seam=smoothstep(.035,.01,abs(u+.06*(fbm2(vec2(s*.6,2.))-.5)))*smoothstep(.45,.6,fbm2(vec2(s*.07,8.))); col*=1.-.45*seam;
  float rough=mix(an.z,.80,.3), ao=an.w; vec2 nn=(an.xy*2.-1.)*(1.-smoothstep(15.,70.,d));
  // worn white edge lines
  float wn=ac.a*.5+big*.6; float line=smoothstep(.065,.045,abs(au-2.62)); float worn=smoothstep(.30,.46,wn+.10); line*=mix(.35,1.,worn)*step(au,2.9); col=mix(col,vec3(.62,.61,.57)*(.75+.35*mac),line*.88);
  // crumbling edge, gravel and dust at the sides
  float edge=2.84+(vnoise(vec2(s*1.7,sign(u)*4.))-.5)*.20+(vnoise(vec2(s*7.,sign(u)*9.))-.5)*.07; vec4 gc=texture(uGndC,p/1.9),gn=texture(uGndN,p/1.9); float k=smoothstep(edge-.03,edge+.03,au+(gc.a-.5)*.10);
  float dust=smoothstep(2.0,2.9,au)*smoothstep(.45,.75,big+gc.a*.25)*.55; col=mix(col,vec3(.24,.205,.155),dust*.6);
  col=mix(col,gc.rgb*gc.rgb*1.55,k); rough=mix(rough,.95,k); ao=mix(ao,gn.w,k); nn=mix(nn,gn.xy*2.-1.,k);
  vec3 N=normalize(n+rt*nn.x*.8+t*nn.y*.8); vec3 L=groundL(p,1.); float sh=castShadow(vP,n);
  outColor=vec4(haze(shade(col,N,v,rough,0.,L.x*sh,ao*mix(1.,L.y,.8)),vP),1.); }`,
  });
  const chunk = 100; for (let a = 0; a < route.n - 1; a += chunk) {
    const rows = []; for (let i = a; i <= Math.min(route.n - 1, a + chunk); i++) { const p = route.p[i], f = route.f[i]; rows.push(X.map((x, k) => [p[0] - f[1] * x, p[1] + Y[k], p[2] + f[0] * x, x, i * route.step])); }
    const g = strip(rows, X.length); const o = new THREE.Mesh(g, m); o.renderOrder = 1; group.add(o);
  }
  return group;
}

export const PROP_FRAG = COMMON + SHADOW + GROUND + LIGHT;
export function stoneMat(tex, opt = {}) {
  return mat({
    uniforms: { uC: { value: tex.wall_c }, uN: { value: tex.wall_n }, uTint: { value: new THREE.Vector3(...(opt.tint || [1, 1, 1])) } }, side: THREE.DoubleSide,
    vertexShader: `out vec3 vP; out vec3 vN; out vec2 vU; void main(){ vP=position; vN=normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: PROP_FRAG + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; uniform sampler2D uC,uN; uniform vec3 uTint;
void main(){ vec3 n=normalize(vN); vec3 v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec2 q=vU/2.; vec4 c=texture(uC,q),m=texture(uN,q); vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 d1=dFdx(q),d2=dFdy(q); vec3 T=normalize(dp1*d2.y-dp2*d1.y+1e-9); T=normalize(T-n*dot(T,n)+1e-6); vec3 B=cross(n,T); vec2 t=m.xy*2.-1.; float d=distance(vP,uCam); t*=1.-smoothstep(40.,160.,d);
  vec3 N=normalize(n+T*t.x+B*t.y); vec3 col=c.rgb*c.rgb*uTint*(.7+.6*fbm2(vU*.23)); vec3 L=groundL(vP.xz,1.); float s=castShadow(vP,n);
  outColor=vec4(haze(shade(col,N,v,.9,0.,L.x*s,m.w*mix(1.,L.y,.7)),vP),1.); }`,
  });
}

// Low stone parapets on the outside of the road, dry-stone retaining walls below it
export function makeWalls(route, terrain, tex) {
  const P = [], T = [], I = [];
  const quad = (a, b, c, d, ua, ub, uc, ud) => { const k = P.length / 3; P.push(...a, ...b, ...c, ...d); T.push(...ua, ...ub, ...uc, ...ud); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const at = (s, x) => { const q = route.at(s); return [q.x - q.fz * x, q.y, q.z + q.fx * x]; };
  const near = s => s > 3118 && s < 3166; let n = 0; this_: for (const side of [-1, 1]) {
    let s = 20; while (s < route.length - 30) {
      const a = at(s, side * 9), h = terrain.height(a[0], a[2]), b = at(s, side * 14), h2 = terrain.height(b[0], b[2]); const drop = Math.max(a[1] - h, (b[1] - h2) * .75);
      if (near(s)) { s += 3; continue; }
      if (drop > 1.1) {
        const L = 2.6 + ((n * 7919) % 10) * .06, H = .62 + ((n * 104729) % 7) * .015, i = side * 3.62, o = side * 4.10, s2 = s + L; const seg = 2;
        for (let k = 0; k < seg; k++) { const u0 = s + L * k / seg, u1 = s + L * (k + 1) / seg; const A = at(u0, i), B = at(u1, i), C = at(u0, o), D = at(u1, o), up = (p, y) => [p[0], p[1] + y, p[2]];
          quad(up(A, -.3), up(B, -.3), up(B, H), up(A, H), [u0, 0], [u1, 0], [u1, H + .3], [u0, H + .3]); quad(up(A, H), up(B, H), up(D, H), up(C, H), [u0, 0], [u1, 0], [u1, .48], [u0, .48]);
          const yc = Math.min(-.3, terrain.height(C[0], C[2]) - C[1] - .5), yd = Math.min(-.3, terrain.height(D[0], D[2]) - D[1] - .5); quad(up(C, yc), up(D, yd), up(D, H), up(C, H), [u0, yc], [u1, yd], [u1, H], [u0, H]);
          if (k === 0) quad(up(A, -.3), up(C, yc), up(C, H), up(A, H), [0, 0], [.5, 0], [.5, .9], [0, .9]); if (k === seg - 1) quad(up(B, -.3), up(D, yd), up(D, H), up(B, H), [0, 0], [.5, 0], [.5, .9], [0, .9]); }
        s = s2 + (drop > 4 ? .75 : 1.7); n++;
      } else s += 3;
    }
    // retaining wall face
    let run = null; for (let t = 10; t < route.length - 10; t += 2) { const a = at(t, side * 4.12), b = at(t, side * 6.4), h = terrain.height(b[0], b[2]); const deep = a[1] - h; if (deep > .9 && !near(t)) { const bot = [a[0] + (b[0] - a[0]) * .28, h - .8, a[2] + (b[2] - a[2]) * .28], top = [a[0], a[1] - .05, a[2]]; if (run) quad(run[1], bot, top, run[0], [t - 2, run[1][1]], [t, bot[1]], [t, top[1]], [t - 2, run[0][1]]); run = [top, bot]; } else run = null; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  const o = new THREE.Mesh(g, stoneMat(tex)); o.frustumCulled = false; o.userData.cast = true; return o;
}

// The "knot": the road passes under its own arch
export function makeBridge(route, terrain, tex) {
  const P = [], T = [], I = []; const quad = (a, b, c, d, ua, ub, uc, ud) => { const k = P.length / 3; P.push(...a, ...b, ...c, ...d); T.push(...ua, ...ub, ...uc, ...ud); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const s0 = 3112, s1 = 3172, mid = 3141.3, W = 4.4, N = 60; const q = {}; const at = (s, x, y) => { route.at(s, q); return [q.x - q.fz * x, q.y + y, q.z + q.fx * x]; };
  const low = route.at(3285.3).y, arch = s => { const d = Math.abs(s - mid) / 6.6; if (d >= 1) return null; return low + 1.6 + Math.sqrt(1 - d * d) * 5.0; };
  for (const sd of [-1, 1]) for (let i = 0; i < N; i++) {
    const a = s0 + (s1 - s0) * i / N, b = s0 + (s1 - s0) * (i + 1) / N; const A = at(a, sd * W, .95), B = at(b, sd * W, .95);
    const bot = (s, p) => { const r = arch(s); return r !== null ? r : Math.min(terrain.height(p[0], p[2]) - 1.2, p[1] - 1.6); };
    const ya = bot(a, A), yb = bot(b, B); quad([A[0], ya, A[2]], [B[0], yb, B[2]], B, A, [a, ya], [b, yb], [b, B[1]], [a, A[1]]);
    const Ai = at(a, sd * (W - .42), .95), Bi = at(b, sd * (W - .42), .95); quad(A, B, Bi, Ai, [a, 0], [b, 0], [b, .42], [a, .42]); quad([Ai[0], Ai[1] - 1.1, Ai[2]], [Bi[0], Bi[1] - 1.1, Bi[2]], Bi, Ai, [a, 0], [b, 0], [b, 1.1], [a, 1.1]);
    if (sd > 0 && arch(a) !== null && arch(b) !== null) { const C = at(a, -W, 0), D = at(b, -W, 0); quad([A[0], ya, A[2]], [B[0], yb, B[2]], [D[0], yb, D[2]], [C[0], ya, C[2]], [0, a], [0, b], [2 * W, b], [2 * W, a]); }
  }
  for (const e of [-1, 1]) { const s = mid + e * 6.6, A = at(s, W, 0), B = at(s, -W, 0), y0 = low - 2, y1 = low + 1.7; quad([A[0], y0, A[2]], [B[0], y0, B[2]], [B[0], y1, B[2]], [A[0], y1, A[2]], [0, y0], [2 * W, y0], [2 * W, y1], [0, y1]); for (const sd of [-1, 1]) { const X = at(s, sd * W, 0), Y = at(s + e * 1.2, sd * W, 0); quad([X[0], y0, X[2]], [Y[0], y0, Y[2]], [Y[0], y1 + 1, Y[2]], [X[0], y1, X[2]], [0, y0], [1.2, y0], [1.2, y1 + 1], [0, y1]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  const o = new THREE.Mesh(g, stoneMat(tex)); o.frustumCulled = false; o.userData.cast = true; return o;
}
