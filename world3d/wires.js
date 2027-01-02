import * as THREE from './lib/three.module.min.js';
import { mat, COMMON } from './glsl.js';

// wires and lattice steel: thin lines that never get thinner than a pixel, only fainter
export function wireMat() {
  return mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    // a ribbon with two pixels to spare on each side; the fragment shader works out how much of a pixel the wire covers, so it
    // stays smooth without multisampling and on a small picture
    vertexShader: `uniform float uHigh; in vec3 to; in vec3 info; out vec3 vP; out float vX; flat out float vW; flat out float vS; void main(){ vec3 d=normalize(to),v=uEyeA+uEyeB-position; float l=length(v); vec3 s=normalize(cross(d,v)+1e-6); vX=info.x*(info.y*.5+l*3./(projectionMatrix[1][1]*uHigh)); vW=info.y*.5; vS=info.z; vP=position+s*vX; gl_Position=projectionMatrix*toEye(vP); }`,
    fragmentShader: COMMON + `in vec3 vP; in float vX; flat in float vW; flat in float vS; void main(){ float px=length(vec2(dFdx(vX),dFdy(vX))),w=max(vW,px*.55),a=clamp((w-abs(vX))/px+.5,0.,1.); a=(1.-(1.-a)*(1.-a))*pow(min(1.,vW/w),.38)*.92; /* half a pixel of dark wire would drown in a bright sky */ if(a<.01) discard; vec3 c=vS<.5?vec3(.035):vec3(.23,.24,.245); vec3 o=c/PI*(skyIrr(vec3(0,1,0))*.8+uSunCol*.45); outColor=vec4(haze(o,vP),a); }`,
  });
}
export class Wires { // lines from a to b with a thickness, all in one mesh
  constructor() { this.P = []; this.T = []; this.E = []; this.I = []; }
  line(a, b, t, tone = 0) { const k = this.P.length / 3, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (const p of [a, b]) for (const s of [-1, 1]) { this.P.push(...p); this.T.push(...d); this.E.push(s, t, tone); } this.I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  sag(a, b, dip, t, n = 8) { let p = a; for (let i = 1; i <= n; i++) { const u = i / n, q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * dip * u * (1 - u), a[2] + (b[2] - a[2]) * u]; this.line(p, q, t); p = q; } }
  mesh(m) { if (!this.I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('to', new THREE.Float32BufferAttribute(this.T, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(this.E, 3)); g.setIndex(this.I); const o = new THREE.Mesh(g, m); o.renderOrder = 6; return o; }
}
