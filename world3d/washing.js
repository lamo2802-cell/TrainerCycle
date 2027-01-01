// Washing hung out to dry in the towns and villages of Mallorca: along the front of a balcony, or on a line under an upstairs
// window. Which houses have some is made up, and the same every time. places.js asks for it while it dresses a house.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

// info: colour, and a number whose whole part is the pattern (0 plain, 1 stripes across, 2 checks, 3 a border, 4 blue denim) and whose rest is the beat of the wind
const VS = COMMON + /* glsl */`in vec4 info; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vI;
void main(){ vP=position; vN=normal; vU=uv; vI=info; float b=fract(info.w)*6.283,t=uv.y*(.35+.65*uv.y),g=.55+.45*sin(uTime*.37+b*2.); // the wind comes and goes
  vec3 o=vec3(normal.x,0.,normal.z); float a=(sin(uTime*1.9+b+uv.x*5.)*.045+sin(uTime*3.3+b*3.-uv.y*4.)*.018)*t*g; vP+=o*a+vec3(-o.z,0.,o.x)*sin(uTime*1.3+b)*.03*t*g; gl_Position=projectionMatrix*toEye(vP); }`;
const FS = COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vI;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c=vI.rgb; if(dot(n,v)<0.) n=-n; float d=distance(vP,uCam),k=floor(vI.w),b=fract(vI.w),nr=1.-smoothstep(10.,32.,d); vec3 w=vec3(.60,.59,.55);
  if(k==1.) c=mix(c,w,mix(.5,step(.5,fract(vU.y*9.+b)),1.-smoothstep(25.,60.,d))); else if(k==2.){ vec2 q=step(.5,fract(vU*13.)); c=mix(w,c,mix(.5,(q.x+q.y)*.5,nr)); } else if(k==3.) c=mix(c,w,step(.05,abs(vU.y-.13))*step(abs(vU.y-.13),.085)*nr); else if(k==4.) c*=.8+.4*vnoise(vU*vec2(90.,14.)+b*50.);
  float f=sin(vU.x*23.+b*40.+sin(vU.y*5.+b*9.))*.5+.5; vec3 T=normalize(cross(vec3(0,1,0),n)+1e-5); c*=mix(1.,.86+.2*f,nr); n=normalize(n+T*cos(vU.x*23.+b*40.+sin(vU.y*5.+b*9.))*.28*nr); // folds
  float s=castShadow(vP,n),thru=max(0.,-dot(n,uSun))*.30; vec3 L=groundL(vP.xz,1.); L.x=max(L.x,smoothstep(1.,5.,vP.y-groundH(vP.xz))*.7*step(.02,L.x));
  vec3 o=shade(c,n,v,.92,0.,L.x*s,mix(1.,L.y,.5)); o+=c*c*uSunCol*thru*L.x; outColor=vec4(haze(o*daylight(vP),vP),1.); }`; // the sun shines through thin cloth
let M0 = null; export const clothMat = () => M0 ||= mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS });

const WHITE = [.62, .61, .57], DYE = [[.34, .035, .03], [.035, .09, .25], [.60, .42, .10], [.10, .28, .30], [.50, .20, .24], [.07, .17, .08], [.045, .045, .055], [.36, .46, .56], [.56, .30, .10], [.40, .36, .30]];
// each piece: how wide, how long, and its parts as rows of [down, left, right]
const THINGS = {
  shirt: { w: .52, h: .66, parts: [[[0, -.23, .23], [.36, -.225, .225], [.60, -.235, .235], [.66, -.10, .10]], [[.40, -.37, -.22], [.63, -.31, -.20]], [[.40, .22, .37], [.63, .20, .31]]] }, // pegged at the hem, the sleeves hang down
  long: { w: .46, h: .98, denim: .5, parts: [[[0, -.20, .20], [.26, -.215, .215]], [[.26, -.215, -.005], [.60, -.20, -.04], [.98, -.18, -.05]], [[.26, .005, .215], [.60, .04, .20], [.98, .05, .18]]] },
  shorts: { w: .46, h: .46, denim: .3, parts: [[[0, -.20, .20], [.20, -.215, .215]], [[.20, -.215, -.005], [.46, -.225, -.02]], [[.20, .005, .215], [.46, .02, .225]]] },
  towel: { w: .58, h: .92, pat: [1, 3, 0], parts: [[[0, -.27, .27], [.46, -.268, .268], [.92, -.272, .272]]] },
  cloth: { w: .46, h: .52, pat: [2, 3, 1], parts: [[[0, -.21, .21], [.52, -.21, .21]]] },
  sheet: { w: 1.28, h: .98, white: 1, parts: [[[0, -.62, .62], [.5, -.615, .615], [.98, -.625, .625]]] },
  dress: { w: .50, h: .92, parts: [[[0, -.13, .13], [.10, -.17, .17], [.34, -.145, .145], [.92, -.27, .27]]] },
  sock: { w: .13, h: .24, parts: [[[0, -.045, .045], [.17, -.045, .045], [.24, -.045, .085]]] },
};
const KINDS = ['shirt', 'shirt', 'long', 'shorts', 'towel', 'towel', 'cloth', 'dress', 'sock'];

// hangs a line from u0 to u1 on a wall: P(u, v, y) gives a point, v metres out from the wall; far: how far out; y: the height of the line; most: how long a piece may be
export function hang(C, P, u0, u1, v, y, most, r, low) {
  let u = u0 + .04, k = 0; const end = u1 - .04, sag = t => .035 * 4 * t * (1 - t) * Math.min(1, (u1 - u0) / 2);
  while (u < end && k < 14) {
    const q = e => r(k * 7 + e), name = q(1) < .10 ? 'sheet' : KINDS[Math.floor(q(2) * KINDS.length)], t = THINGS[name]; k++; if (t.h > most || u + t.w > end) { if (end - u < .14) break; if (k > 11) break; continue; }
    const many = name === 'sock' ? 2 + Math.floor(q(3) * 3) * 2 : 1, white = t.white ? q(4) < .7 : q(4) < .20, dye = white ? WHITE : DYE[name === 'long' ? [1, 6, 9][Math.floor(q(5) * 3)] : Math.floor(q(5) * DYE.length)], denim = t.denim && q(6) < t.denim, pat = denim ? 4 : t.pat && !white ? t.pat[Math.floor(q(7) * 3)] : name === 'shirt' && q(7) < .2 ? 1 : 0;
    for (let j = 0; j < many && u + t.w <= end; j++) {
      const m = u + t.w / 2, e = [...(denim ? [.07, .11, .19] : dye), pat + Math.min(.98, q(8 + j * .1))], lean = (q(9) - .5) * .05; u += t.w + .02;
      for (const part of t.parts) for (let i = 0; i + 1 < part.length; i++) { const [a, l0, r0] = part[i], [b, l1, r1] = part[i + 1], n = low || r0 - l0 < .5 ? 1 : 3, at = (d, l, r2, f) => { const x = m + l + (r2 - l) * f, line = y - sag((x - u0) / (u1 - u0)); return P(x, v + Math.sin(f * 5 + q(3) * 9) * .03 * d + lean * d, line - d); };
        for (let f = 0; f < n; f++) { const f0 = f / n, f1 = (f + 1) / n, U = (l, r2, f) => l + (r2 - l) * f; C.quad(at(a, l0, r0, f0), at(a, l0, r0, f1), at(b, l1, r1, f1), at(b, l1, r1, f0), [U(l0, r0, f0), a], [U(l0, r0, f1), a], [U(l1, r1, f1), b], [U(l1, r1, f0), b], e); } }
    }
    u += q(10) < .2 ? .25 * q(11) : .01;
  }
  // the line itself
  const e = [.30, .30, .28, 0], n = low ? 2 : 6; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, A = u0 + (u1 - u0) * a, B = u0 + (u1 - u0) * b; C.quad(P(A, v, y - sag(a) + .006), P(B, v, y - sag(b) + .006), P(B, v, y - sag(b) - .006), P(A, v, y - sag(a) - .006), [0, 0], [0, 0], [0, 0], [0, 0], e); }
}
