// The woods on the horizon. Trees are only drawn one by one up to a kilometre or so; beyond that a wood was a dark patch on
// flat ground. Here every wood on the map, as far as one can see over this low country, gets a body: its outline in squares
// of 48 m, as tall as trees, with an uneven top.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, LIGHT } from './glsl.js';
import { Mesher } from './stream.js';

const SQ = 1728, C = 48, N = SQ / C, REACH = 5300;
const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

export function makeWoods(world, route) {
  const { land, stream, scene, q } = world, from = [650, 1000, 1500, 1900][q.level], had = world.wooded ||= new Set(), o = {};
  const m = world.woodMat ||= mat({
    uniforms: { uFrom: { value: from } }, side: THREE.DoubleSide,
    vertexShader: 'out vec3 vP; out vec3 vN; out vec2 vU; void main(){ vP=position; vN=normal; vU=uv; gl_Position=projectionMatrix*toEye(vP); }',
    fragmentShader: COMMON + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; uniform float uFrom;
void main(){ float d=distance(vP.xz,uCam.xz),e=vnoise(vP.xz*.11); if(d<uFrom*(.90+.08*e)) discard; // from here on the trees themselves stand there
  float a=vnoise(vec2(vU.x*.30,vU.y*3.)),b=vnoise(vec2(vU.x*.11+5.,2.)),t=vnoise(vP.xz*.0045+3.); if(vU.y<1.5&&vU.y>.70+.30*(a*.45+b*.55)+.06) discard;
#ifdef WINTER
  vec3 c=mix(vec3(.046,.036,.024),vec3(.022,.030,.016),smoothstep(.42,.58,t)); // bare trees, and here and there firs
#else
  vec3 c=mix(vec3(.040,.060,.020),vec3(.026,.040,.018),smoothstep(.42,.58,t));
#ifdef YOUNG
  c*=vec3(1.30,1.22,.90);
#endif
#ifdef FALL
  c=mix(c,mix(vec3(.082,.044,.014),vec3(.098,.072,.018),vnoise(vP.xz*.021+9.)),.25+.6*vnoise(vec2(vU.x*.07,7.)));
#endif
#endif
#ifdef SNOW
  c=mix(c,SNOW*.5,vU.y<1.5?.22:.60);
#endif
#ifdef FROST
  c=mix(c,RIME*.5,.30);
#endif
  c*=(.55+.9*mix(a,.5,smoothstep(2500.,5000.,d)))*(vU.y<1.5?.62+.45*vU.y:1.05); vec3 n=normalize(vN),v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; n=normalize(n+vec3(0.,.5,0.));
  outColor=vec4(haze(c/PI*(skyIrr(n)*.9+uSunCol*(max(dot(n,uSun),0.)*.8+.1)*cloudSun(vP)),vP),1.); }`,
  });
  const P = route.p, near = (x, z) => { for (let i = 0; i < P.length; i += 60) if (Math.hypot(P[i][0] - x, P[i][2] - z) < REACH) return true; return false; };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  const make = function* (I, J) {
    const W = new Uint8Array((N + 2) * (N + 2)), X = I * SQ, Z = J * SQ, at = (i, j) => W[(j + 1) * (N + 2) + i + 1]; let any = 0;
    for (let j = -1; j <= N; j++) { for (let i = -1; i <= N; i++) { let t = 0; for (const [u, v] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) t += land.sample(X + (i + u) * C, Z + (j + v) * C, o) ? o.t : 0; if (t > 1.9) { W[(j + 1) * (N + 2) + i + 1] = 1; any = 1; } } if (j % 6 === 0) yield; }
    if (!any) return null; const M = new Mesher();
    // the corners are moved about, the same way for both squares that share one
    const gi = I * N, gj = J * N, K = (i, j) => { const a = gi + i, b = gj + j, x = X + (i + (hash(a, b, 1) - .5) * .6) * C, z = Z + (j + (hash(a, b, 2) - .5) * .6) * C, y = Math.max(land.height(x, z), 0); return [x, y, z, 10 + 6 * hash(a, b, 3)]; };
    for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { if (!at(i, j)) continue; const c = [K(i, j), K(i + 1, j), K(i + 1, j + 1), K(i, j + 1)], T = c.map(p => [p[0], p[1] + p[3] * .84, p[2]]); M.quad(T[3], T[2], T[1], T[0], [0, 2], [0, 2], [0, 2], [0, 2]);
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([u, v], k) => { if (at(i + u, j + v)) return; const p = c[k], q = c[(k + 1) % 4], a = hash(gi + i, gj + j, k + 5) * 900, l = Math.hypot(p[0] - q[0], p[2] - q[2]); M.quad([p[0], p[1] - 2, p[2]], [q[0], q[1] - 2, q[2]], [q[0], q[1] + q[3], q[2]], [p[0], p[1] + p[3], p[2]], [a, 0], [a + l, 0], [a + l, 1], [a, 1]); }); }
      if (j % 9 === 8) yield; }
    return new THREE.Mesh(M.geo(), m);
  };
  for (let J = Math.floor((z0 - REACH) / SQ); J <= (z1 + REACH) / SQ; J++) for (let I = Math.floor((x0 - REACH) / SQ); I <= (x1 + REACH) / SQ; I++) { const k = I + '_' + J, x = (I + .5) * SQ, z = (J + .5) * SQ; if (had.has(k) || !near(x, z)) continue; had.add(k); stream.add({ x, z, r: REACH, far: 1, into: scene, make: () => make(I, J) }); }
}
