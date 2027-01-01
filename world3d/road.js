// The road itself, the walls that hold it to the hillside, and the bridge where it loops over itself.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';
import { Mesher } from './stream.js';

export const HALF = 2.9; // metres from the centre to the edge of the tarmac

export const CHUNK = 92; // points in one piece of road (184 m, a whole number of every repeat in the tarmac)

export function makeRoad(route, tex, stream, scene) {
  const group = new THREE.Group(), X = [-4.35, -3.75, -3.05, -2.9, -1.5, 0, 1.5, 2.9, 3.05, 3.75, 4.35], Y = [-.5, -.05, .02, .045, .075, .09, .075, .045, .02, -.05, -.5];
  const m = mat({
    uniforms: { uAspC: { value: tex.asphalt_c }, uAspN: { value: tex.asphalt_n }, uGndC: { value: tex.ground_c }, uGndN: { value: tex.ground_n } }, side: THREE.DoubleSide,
    vertexShader: COMMON + GROUND + `in vec4 info; in float mouth; out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; out vec2 vF; out float vC; out float vM; flat out float vS0; void main(){ vP=position; vM=mouth; vC=info.w; float d=distance(vP.xz,uCam.xz); if(d>1100.&&info.w>=0.) vP.y=max(vP.y,groundH(vP.xz)+d*.0007); vQ=near_(vP); vN=normal; vU=uv; vF=info.xy; vS0=info.z; gl_Position=projectionMatrix*toEye(vP); }`,
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vQ; in vec3 vN; in vec2 vU; in vec2 vF; in float vC; in float vM; flat in float vS0; uniform sampler2D uAspC,uAspN,uGndC,uGndN;
void main(){ float u=vU.x,sl=vU.y,s=sl+vS0,au=abs(u); // sl restarts in every piece, which keeps the fine grain sharp far down the road
  vec2 p=vP.xz; vec3 v=normalize(uCam-vP); vec3 n=normalize(vN); if(n.y<0.) n=-n; float d=distance(uCam,vP);
  vec3 t=normalize(vec3(vF.x,0.,vF.y)-n*dot(n,vec3(vF.x,0.,vF.y))); vec3 rt=normalize(cross(t,n));
  vec2 q=vec2(u,sl)/4.; vec4 ac=texture(uAspC,q),an=texture(uAspN,q); vec4 a2=texture(uAspC,q.yx*.5+.2);
  vec3 col=ac.rgb*ac.rgb; col*=1.75; 
  float mac=fbm2(vec2(u*.35,s*.045)); float big=fbm2(vec2(u*.8+9.,s*.21)); col*=.78+.55*mac; 
  // wheel tracks polished lighter, damp darker centre and edges
  float tr=exp(-pow((au-1.35)/.52,2.)); 
  // every 184 m or so the surface may change, with a joint across: laid again not long ago (dark, smooth, whole), or old and bleached by the sun
  float pc=floor(vS0/184.+.5),age=hash12(vec2(pc,17.)); bool fresh=age>.74; float oldr=fresh?0.:smoothstep(.10,.74,1.-age); float two=exp(-pow((au-.78)/.24,2.))+exp(-pow((au-2.05)/.26,2.)); tr=mix(tr,two,.8); // both wheels of a car
  float flow=.55+.45*big; col*=mix(.82,1.24,tr*flow); col*=1.-.20*exp(-pow((au-1.42)/.22,2.))*flow; // oil between them
  col*=fresh?.66:mix(.94,1.10,oldr); float nr=1.-smoothstep(18.,70.,d),gloss=0.,fw=fwidth(sl);
 col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.09,1.02,.93),.6);
  // repairs: rectangles of newer tarmac with sealed joints
  float cl=floor(sl/23.),cell=cl+floor(vS0/23.+.5); float h1=hash12(vec2(cell,3.)); vec2 c0=vec2((hash12(vec2(cell,5.))-.5)*3.2,(cl+.5)*23.+(h1-.5)*8.), hw=vec2(.5+hash12(vec2(cell,7.))*1.1,1.+hash12(vec2(cell,9.))*3.5); vec2 e=hw-abs(vec2(u,sl)-c0+(vnoise(p*3.)-.5)*.08); float pe=min(e.x,e.y); 
  if(h1>.66){ float in_=smoothstep(-.01,.01,pe); col=mix(col,col*.62,in_); col=mix(col,vec3(.018),smoothstep(.035,.012,abs(pe))*.8); }
  
#ifdef LITE
#define SOFT vnoise
#define WOB .34*vnoise(vec2(s*.37,pc*3.+1.))+.17*vnoise(vec2(s*1.9,pc+5.))-.26
#else
#define SOFT fbm2
#define WOB fbm2(vec2(s*.33,pc*3.+1.))-.5
#endif
  if(!fresh&&au<2.8){ // cracks: fine ones like a net where the wheels have worn it, and long ones that were filled with tar
    float wob=WOB,at=(hash12(vec2(pc,21.))-.5)*3.6,has=smoothstep(.43,.50,SOFT(vec2(s*.026,pc+40.))); float td=abs(u-at-wob*1.5-.10*sin(s*1.9+4.*wob)); float c8=floor(sl/11.5),hc=hash12(vec2(c8+pc*16.,31.)),cw=(vnoise(vec2(u*.9,hc*90.))-.5)*1.5+(vnoise(vec2(u*4.,hc*50.))-.5)*.22; float cr=hc>.60?abs(sl-(c8+.5)*11.5-cw):9.;
    float w=max(.030+.022*vnoise(vec2(s*2.3+u*3.,7.)),fw*.5+.01),tar=max(has*smoothstep(w,w*.55,td),step(-2.6+hc*2.,u)*step(u,2.7-hc*1.4)*smoothstep(w,w*.5,cr))*step(au,2.75); col=mix(col,vec3(.016,.016,.017),tar*mix(.55,.88,nr)); gloss=tar;
#ifndef LITE
    if(nr>.01){ float zone=smoothstep(.46,.60,fbm2(vec2(u*.55+20.,s*.06+pc)))*oldr*(.35+.65*tr); if(zone>.02){ vec2 z=vec2(u,sl)*4.3+1.5*(vec2(vnoise(vec2(u,sl)*1.3),vnoise(vec2(sl,u)*1.3+9.))-.5); float a=abs(vnoise(z)-.5),b=abs(vnoise(z.yx*1.27+31.)-.5); col*=1.-.48*zone*nr*max(smoothstep(.045,.0,a),smoothstep(.038,.0,b)); } }
#endif
  }
  { float j=min(sl,184.-sl); col=mix(col,vec3(.02),smoothstep(.05,.02,j)*.7*step(.01,nr)); }
  float seam=smoothstep(.035,.01,abs(u+.06*(fbm2(vec2(s*.6,2.))-.5)))*smoothstep(.45,.6,fbm2(vec2(s*.07,8.))); col*=1.-.45*seam;
  float rough=mix(mix(an.z,.80,.3),.97,gloss), ao=an.w; vec2 nn=(an.xy*2.-1.)*(1.-smoothstep(15.,70.,d));
  // worn white edge lines; some roads have none (.18), or only the middle line (.75), nor has a country lane (.3), which is narrower too
  float lane=step(.24,vC)*step(vC,.45), none=step(.1,vC)*step(vC,.45)+step(.6,vC)*step(vC,.9);
  float wn=ac.a*.5+big*.6; float line=smoothstep(.065,.045,abs(au-2.62)); float worn=smoothstep(.30,.46,wn+.10); line*=mix(.35,1.,worn)*step(au,2.9)*(1.-none)*(vM<.5?1.:vM<1.5?step(fract(sl/2.),.5):0.); if(vC>.5) line=max(line,smoothstep(.062,.048,au)*step(fract(sl/9.2),.40)*mix(.45,1.,worn)); col=mix(col,vec3(.62,.61,.57)*(.75+.35*mac),line*.88);
  // crumbling edge, gravel and dust at the sides
  float edge=2.84-.42*lane+(vnoise(vec2(s*1.7,sign(u)*4.))-.5)*.20+(vnoise(vec2(s*7.,sign(u)*9.))-.5)*.07; vec4 gc=vec4(0.),gn=gc; { vec2 x=dFdx(p)/1.9,y=dFdy(p)/1.9; if(au>1.45){ gc=TEXG(uGndC,p/1.9,x,y); gn=TEXG(uGndN,p/1.9,x,y); } } float k=smoothstep(edge-.03,edge+.03,au+(gc.a-.5)*.10)*(1.-smoothstep(.35,.65,vM+(gc.a-.5)*.3)); // no verge where a side road comes out
  float dust=smoothstep(2.0,2.9,au+.42*lane)*smoothstep(.45,.75,big+gc.a*.25)*.55; col=mix(col,vec3(.24,.205,.155),dust*.6);
  // what falls from the trees: needles and dry leaves, blown out of the wheel tracks to the edge and the middle
  vec3 Lg=groundL(p,1.); { float shade_=smoothstep(.16,.42,textureLod(uNearS,nearUV(p),2.5).g)*nearW(p)*(1.-smoothstep(30.,110.,d)),where=max(smoothstep(1.9,2.8,au),.55*exp(-pow(au/.30,2.))); if(shade_*where>.02){ float heap=SOFT(vec2(u*1.1,s*.45)+50.); float bits=max(smoothstep(.60,.72,vnoise(vec2(u*34.+sl*9.,sl*7.-u*5.))),smoothstep(.62,.74,vnoise(vec2(u*8.-sl*5.,sl*31.+u*11.)))); float f=shade_*where*smoothstep(.28,.55,heap); col=mix(col,mix(vec3(.13,.075,.035),vec3(.24,.155,.075),vnoise(p*23.)),clamp(f*(.30+.85*mix(.45,bits,nr)),0.,.9)); } }
  col=mix(col,gc.rgb*gc.rgb*1.55,k); rough=mix(rough,.95,k); ao=mix(ao,gn.w,k); nn=mix(nn,gn.xy*2.-1.,k);
  vec3 N=normalize(n+rt*nn.x*.8+t*nn.y*.8); vec3 L=Lg; float sh=castShadow(vP,n);
  outColor=vec4(haze(shade(col,N,v,rough,0.,L.x*sh,ao*mix(1.,L.y,.8))*daylight(vP),vP),1.); }`,
  });
  const w = X.length, make = function* (a) {
    const e = Math.min(route.n - 1, a + CHUNK), P = [], T = [], F = [], O = [], I = []; for (let i = a; i <= e; i++) { const p = route.p[i], f = route.f[i], s = i * route.step, c = route.tunnelAt(s) ? -1 : route.painted(s) ? route.unlined(s) ? route.unmid?.[i] ? .18 : .75 : route.unmid?.[i] ? .48 : 1 : route.narrow(s) ? .3 : route.unlined(s) ? .18 : 0; for (let k = 0; k < w; k++) { P.push(p[0] - f[1] * X[k], p[1] + Y[k], p[2] + f[0] * X[k]); T.push(X[k], (i - a) * 2); F.push(f[0], f[1], a * 2, c); O.push(route.open && X[k] ? route.open[i * 2 + (X[k] > 0 ? 1 : 0)] : 0); } }
    for (let j = 0; j < e - a; j++) { if (route.round((a + j + .5) * route.step, -1) || route.laid((a + j + .5) * route.step)) continue; for (let i = 0; i < w - 1; i++) { const q = j * w + i; I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(F, 4)); g.setAttribute('mouth', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I); g.computeVertexNormals();
    // both ends take their slope from the road itself, so neighbouring pieces meet without a crease
    const N = g.attributes.normal; for (const [row, i] of [[0, a], [e - a, e]]) { const f = route.f[i], G = route.g[i]; for (let k = 0; k < w; k++) { const dx = (Y[Math.min(w - 1, k + 1)] - Y[Math.max(0, k - 1)]) / (X[Math.min(w - 1, k + 1)] - X[Math.max(0, k - 1)]); const n = new THREE.Vector3(-f[0] * G + f[1] * dx, 1, -f[1] * G - f[0] * dx).normalize(); N.setXYZ(row * w + k, n.x, n.y, n.z); } }
    yield; if (!I.length) return null; const o = new THREE.Mesh(g, m); o.renderOrder = 1; return o;
  };
  for (let a = 0; a < route.n - 1; a += CHUNK) { const c = route.p[Math.min(route.n - 1, a + CHUNK / 2)]; stream.add({ x: c[0], z: c[2], r: 3200, into: group, make: () => make(a) }); }
  scene.add(group); return group;
}

export const PROP_FRAG = COMMON + SHADOW + GROUND + LIGHT;
export function stoneMat(tex, opt = {}) {
  return mat({
    uniforms: { uC: { value: tex.wall_c }, uN: { value: tex.wall_n }, uTint: { value: new THREE.Vector3(...(opt.tint || [1, 1, 1])) } }, side: THREE.DoubleSide,
    vertexShader: `out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; void main(){ vP=position; vQ=near_(vP); vN=normal; vU=uv; gl_Position=projectionMatrix*toEye(vP); }`,
    fragmentShader: PROP_FRAG + /* glsl */`in vec3 vP; in vec3 vQ; in vec3 vN; in vec2 vU; uniform sampler2D uC,uN; uniform vec3 uTint;
void main(){ vec3 n=normalize(vN); vec3 v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; vec2 q=vU/2.; vec4 c=texture(uC,q),m=texture(uN,q); vec3 dp1=dFdx(vQ),dp2=dFdy(vQ); vec2 d1=dFdx(q),d2=dFdy(q); vec3 T=normalize(dp1*d2.y-dp2*d1.y+1e-9); T=normalize(T-n*dot(T,n)+1e-6); vec3 B=cross(n,T); vec2 t=m.xy*2.-1.; float d=distance(vP,uCam); t*=1.-smoothstep(40.,160.,d);
  vec3 N=normalize(n+T*t.x+B*t.y); vec3 col=c.rgb*c.rgb*uTint*(.7+.6*fbm2(vU*.23)); { float a=fbm2(vP.xz*.9+vP.y*1.3),b=vnoise(vP.xz*7.+vP.y*9.); col*=mix(vec3(1.),vec3(.86,.78,.64),smoothstep(.35,.7,a)); col=mix(col,vec3(dot(col,vec3(.36)))*vec3(.62,.63,.52),smoothstep(.50,.72,a*.6+b*.4)*.55); col*=mix(.55,1.,smoothstep(-.05,.38,vP.y-groundH(vP.xz)+b*.12)); } // sun-browned, with grey lichen, and dirty at the foot
  vec3 L=groundL(vP.xz,1.); float s=castShadow(vP,n);
  outColor=vec4(haze(shade(col,N,v,.9,0.,L.x*s,m.w*mix(1.,L.y,.7)),vP),1.); }`,
  });
}

// Low stone parapets on the outside of the road, in blocks with gaps between them as on the real roads and capped with rough stones, dry-stone retaining walls below it
export function makeWalls(route, land, material, stream, scene, none) {
  const group = new THREE.Group(); group.userData.cast = true; group.userData.stone = material; scene.add(group); const o = {};
  if (none) return group;
  const at = (s, x) => { const q = route.at(s, {}); return [q.x - q.fz * x, q.y, q.z + q.fx * x]; }, up = (p, y) => [p[0], p[1] + y, p[2]];
  const K = route.on('calobra', KNOT) ?? -999, kd = K > 0 ? route.parts.find(p => p.id === 'calobra').d : 1, knot = s => (s - K) * kd > -23 && (s - K) * kd < 25 || route.tunnelAt(s, 4) || route.round(s, 6) || route.again(s) || route.gaps.some(g => Math.abs(s - g) < 14), h = p => land.height(p[0], p[2]);
  const joined = (s, side) => { if (!route.open) return false; const k = side > 0 ? 1 : 0; for (let i = Math.max(0, Math.floor(s / route.step) - 1); i <= Math.min(route.n - 1, Math.ceil(s / route.step) + 3); i++) if (route.open[i * 2 + k]) return true; return false; }; // where another road comes out
  const other = p => { const c = land.sample(p[0], p[2], o); return c && c.near && c.d < 3.6; }; // a side road or a house is in the way
  const make = function* (s0, s1) {
    const M = new Mesher();
    for (const side of [-1, 1]) {
      let s = s0; while (s < s1 - .4) {
        if (knot(s) || route.railSide(s) === side || joined(s, side)) { s += 3; continue; } const a = at(s, side * 9), b = at(s, side * 14), drop = Math.max(a[1] - h(a), (b[1] - h(b)) * .75);
        if (drop > (a[1] < 90 || route.flat(s) ? 1.9 : 1.1) && !other(at(s + 1.4, side * 6.6))) {
          const n = Math.round(s), L = Math.min(s1 - s, 2.6 + ((n * 7919) % 10) * .06), H = .62 + ((n * 104729) % 7) * .015, town = route.town?.[Math.min(route.n - 1, Math.round(s / route.step))] ? 1.44 : 0, i = side * (3.62 + town), q = side * (4.10 + town), seg = 2; // outside the pavement in a town
          for (let k = 0; k < seg; k++) { const u0 = s + L * k / seg, u1 = s + L * (k + 1) / seg, v0 = u0 - s0, v1 = u1 - s0, A = at(u0, i), B = at(u1, i), C = at(u0, q), D = at(u1, q);
            M.quad(up(A, -.3), up(B, -.3), up(B, H), up(A, H), [v0, 0], [v1, 0], [v1, H + .3], [v0, H + .3]); M.quad(up(A, H), up(B, H), up(D, H), up(C, H), [v0, 0], [v1, 0], [v1, .48], [v0, .48]);
            const yc = Math.min(-.3, h(C) - C[1] - .5), yd = Math.min(-.3, h(D) - D[1] - .5); M.quad(up(C, yc), up(D, yd), up(D, H), up(C, H), [v0, yc], [v1, yd], [v1, H], [v0, H]);
            if (k === 0) M.quad(up(A, -.3), up(C, yc), up(C, H), up(A, H), [0, 0], [.5, 0], [.5, .9], [0, .9]); if (k === seg - 1) M.quad(up(B, -.3), up(D, yd), up(D, H), up(B, H), [0, 0], [.5, 0], [.5, .9], [0, .9]); }
          // the cap: rough stones side by side, each a little proud of the wall and not quite level
          const caps = Math.max(3, Math.round(L / .52)), wob = (j, k) => ((n * 73 + j * 1933 + k * 617) % 97) / 97 - .5; let x0 = s - .03;
          for (let j = 0; j < caps; j++) { const x1 = s + L * (j + 1) / caps + (j === caps - 1 ? .03 : wob(j, 1) * .16), t = H + .10 + wob(j, 2) * .06, e = .05, w0 = i - side * (.03 + wob(j, 3) * .03), w1 = q + side * (.03 + wob(j, 4) * .03), g = .008, low = [[x0 + g, w0], [x1 - g, w0], [x1 - g, w1], [x0 + g, w1]].map(([u, x]) => up(at(u, x), H - .01)), top = [[x0 + e, w0 + side * e], [x1 - e, w0 + side * e], [x1 - e, w1 - side * e], [x0 + e, w1 - side * e]].map(([u, x], c) => up(at(u, x), t + wob(j, 5 + c) * .03)), ou = (n + j * 5) % 7 * .37, ov = j * .61, U = x1 - x0;
            for (let c = 0; c < 4; c++) { const f = (c + 1) % 4, l = c % 2 ? .48 : U; M.quad(low[c], low[f], top[f], top[c], [ou, ov], [ou + l * .6, ov], [ou + l * .6, ov + .1], [ou, ov + .1]); } M.quad(...top, [ou, ov], [ou + U * .6, ov], [ou + U * .6, ov + .3], [ou, ov + .3]); x0 = x1; }
          s += L + (town ? 0 : drop > 4 ? .75 : 1.7);
        } else s += 3;
      }
      yield; // retaining wall face
      let run = null; for (let t = s0; t <= s1 + .01; t += 2) { const a = at(t, side * 4.12), b = at(t, side * 6.4), y = h(b); if (a[1] - y > .9 && !knot(t) && route.railSide(t) !== side) { const bot = [a[0] + (b[0] - a[0]) * .28, y - .8, a[2] + (b[2] - a[2]) * .28], top = [a[0], a[1] - .05, a[2]], v = t - s0; if (run) M.quad(run[1], bot, top, run[0], [v - 2, run[1][1]], [v, bot[1]], [v, top[1]], [v - 2, run[0][1]]); run = [top, bot]; } else run = null; }
      yield;
    }
    return M.empty ? null : new THREE.Mesh(M.geo(), material);
  };
  for (let a = 0; a < route.n - 1; a += CHUNK / 2) { const c = route.p[Math.min(route.n - 1, a + CHUNK / 4)], s0 = Math.max(12, a * route.step), s1 = Math.min(route.length - 12, (a + CHUNK / 2) * route.step); if (s1 > s0 + 4) stream.add({ x: c[0], z: c[2], r: 1150, ground: 1, into: group, make: () => make(s0, s1) }); }
  return group;
}

// The "knot" (Nus de sa Corbata): the road passes under its own arch
export const KNOT = 38304.3;
export function* makeBridge(route, land, material) {
  const line = route, kd = line.parts.find(p => p.id === 'calobra').d; route = { at: (s, o) => { const q = line.at(line.on('calobra', s), o); q.fx *= kd; q.fz *= kd; return q; } }; // in metres along its own road
  const M = new Mesher(), quad = M.quad.bind(M), s0 = KNOT - 29, s1 = KNOT + 31, W = 4.4, N = 60, q = {}; const at = (s, x, y) => { route.at(s, q); return [q.x - q.fz * x, q.y + y, q.z + q.fx * x]; };
  const low = route.at(KNOT + 144).y, arch = s => { const d = Math.abs(s - KNOT) / 6.6; if (d >= 1) return null; return low + 1.6 + Math.sqrt(1 - d * d) * 5.0; };
  for (const sd of [-1, 1]) for (let i = 0; i < N; i++) {
    const a = s0 + (s1 - s0) * i / N, b = s0 + (s1 - s0) * (i + 1) / N, u = a - s0, v = b - s0; const A = at(a, sd * W, .95), B = at(b, sd * W, .95);
    const bot = (s, p) => { const r = arch(s); return r !== null ? r : Math.min(land.height(p[0], p[2]) - 1.2, p[1] - 1.6); };
    const ya = bot(a, A), yb = bot(b, B); quad([A[0], ya, A[2]], [B[0], yb, B[2]], B, A, [u, ya], [v, yb], [v, B[1]], [u, A[1]]);
    const Ai = at(a, sd * (W - .42), .95), Bi = at(b, sd * (W - .42), .95); quad(A, B, Bi, Ai, [u, 0], [v, 0], [v, .42], [u, .42]); quad([Ai[0], Ai[1] - 1.1, Ai[2]], [Bi[0], Bi[1] - 1.1, Bi[2]], Bi, Ai, [u, 0], [v, 0], [v, 1.1], [u, 1.1]);
    if (sd > 0 && arch(a) !== null && arch(b) !== null) { const C = at(a, -W, 0), D = at(b, -W, 0); quad([A[0], ya, A[2]], [B[0], yb, B[2]], [D[0], yb, D[2]], [C[0], ya, C[2]], [0, u], [0, v], [2 * W, v], [2 * W, u]); }
  }
  for (const e of [-1, 1]) { const s = KNOT + e * 6.6, A = at(s, W, 0), B = at(s, -W, 0), y0 = low - 2, y1 = low + 1.7; quad([A[0], y0, A[2]], [B[0], y0, B[2]], [B[0], y1, B[2]], [A[0], y1, A[2]], [0, y0], [2 * W, y0], [2 * W, y1], [0, y1]); for (const sd of [-1, 1]) { const X = at(s, sd * W, 0), Y = at(s + e * 1.2, sd * W, 0); quad([X[0], y0, X[2]], [Y[0], y0, Y[2]], [Y[0], y1 + 1, Y[2]], [X[0], y1, X[2]], [0, y0], [1.2, y0], [1.2, y1 + 1], [0, y1]); } }
  return new THREE.Mesh(M.geo(), material);
}
