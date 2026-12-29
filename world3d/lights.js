// After dark: the street lamps that are near light up what is round them (glsl.js), every rider has a white light at the
// front and a red one behind, cars have theirs, and each lamp has a glow round it that can be seen from far away.
import * as THREE from './lib/three.module.min.js';
import { U, mat, mode, COMMON } from './glsl.js';

const MAX = 700, WARM = [1, .78, .52], WHITE = [.90, .96, 1], RED = [1, .035, .02], TINT = { warm: WARM, red: RED, green: [.05, 1, .45], orange: [1, .34, .05], cold: [.6, .75, 1] };
export class Lights {
  constructor(world) {
    this.w = world; this.on = mode.night; if (!this.on) return; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k of ['iPos', 'iCol']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
    const m = mat({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `${COMMON} in vec4 iPos,iCol; out vec2 vU; out vec3 vC; void main(){ vec3 to=uCam-iPos.xyz; float d=length(to); to/=d; float s=iPos.w*(1.+min(1.5,uAir.w*180.)),k=max(s,d*.0075); vec3 r=normalize(cross(vec3(0,1,0),to)+1e-5),u=cross(to,r); vU=position.xy; vC=iCol.rgb*iCol.w*pow(s/k,1.2)*exp(-uAir.w*d*.6)*uNight; gl_Position=projectionMatrix*toEye(iPos.xyz+to*min(.35,d*.2)+(r*position.x+u*position.y)*k); }`,
      fragmentShader: 'in vec2 vU; in vec3 vC; void main(){ float r=dot(vU,vU); if(r>1.) discard; float f=1.-r; outColor=vec4(vC*(exp(-r*60.)*5.+exp(-r*9.)*.22+.03*f)*f,1.); }' });
    this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.renderOrder = 60; world.scene.add(this.o);
  }
  // one light: where, how large its glow is, colour, strength, and which way it shines (none: every way)
  put(x, y, z, size, c, k, fx, fz) {
    if (this.n >= MAX) return; const p = U.uCam.value; if (fx !== undefined) { const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1; k *= Math.max(0, Math.min(1, (dx * fx + dz * fz) / l * 1.6 + .1)); if (k <= 0) return; }
    const a = this.g.attributes, i = this.n++; a.iPos.setXYZW(i, x, y, z, size); a.iCol.setXYZW(i, c[0], c[1], c[2], k);
  }
  update(f, fwd) {
    if (!this.on) return; const w = this.w, lit = U.uNight.value > 0; this.o.visible = lit; if (!lit) return; this.n = 0; const all = []; const X = f.x + fwd.x * 26, Z = f.z + fwd.z * 26;
    for (const r of w.routes) for (const l of r.lamps || []) { const d = Math.hypot(l[5] - f.x, l[7] - f.z); if (d > 1100) continue; this.put(l[5], l[6] - .1, l[7], .85, WARM, 1.5); if (d < 190) all.push([Math.hypot(l[5] - X, l[7] - Z), l]); }
    // by the doors, in the gardens and on the signs; on the better settings the two nearest light the wall beside them
    const by = []; if (this.n < MAX) for (const [x, y, z, s, c, k, power, fx, fz] of w.glows.values()) { const d = Math.hypot(x - f.x, z - f.z); if (d > 260) continue; this.put(x, y, z, s * 1.7, TINT[c], k * 2.2, fx, fz); if (power && d < 60) by.push([Math.hypot(x - X, z - Z), [0, 0, 0, 0, 0, x, y, z, power]]); }
    all.sort((a, b) => a[0] - b[0]); by.sort((a, b) => a[0] - b[0]); const L = U.uLamp.value, own = w.q.lite ? 0 : 2, slots = w.q.lite ? 4 : 6; for (let i = 0; i < own; i++) { const q = by[i], e = by[own]?.[0] ?? 1e9; if (q) L[6 + i].set(q[1][5], q[1][6] - .1, q[1][7], q[1][8] * Math.max(0, Math.min(1, (e - q[0]) / 3)) * Math.min(1, Math.max(0, (60 - q[0]) / 20))); else L[6 + i].w = 0; }
    const edge = all.length > slots ? all[slots][0] : 1e9; for (let i = 0; i < 8 - own; i++) { const q = all[i]; if (i < slots && q) L[i].set(q[1][5], q[1][6] - .1, q[1][7], 32 * Math.max(0, Math.min(1, (edge - q[0]) / 14))); else L[i].w = 0; }
    // bikes: the first rider is the one who is riding
    const B = U.uBeam.value, T = U.uBeamTo.value; w.riders.forEach((r, i) => { if (!r.root.visible) return; const e = r.root.matrix.elements, fx = -e[8], fy = -e[9], fz = -e[10], at = (a, h) => [e[12] + fx * a + e[4] * h, e[13] + fy * a + e[5] * h, e[14] + fz * a + e[6] * h]; const p = at(.62, .92), q = at(-.42, .72);
      if (!i) { B[0].set(...p, 95); T[0].set(fx, fy - .085, fz, 0).normalize(); U.uTail.value.set(...q, .05); } this.put(...p, .42, WHITE, i ? 2.2 : .5, fx, fz); this.put(...q, .26, RED, 1.4, -fx, -fz); });
    // cars: two lights at each end; the nearest ones light up the road before them
    const cars = (w.cars.movers || []).map(c => [Math.hypot(c.x - f.x, c.z - f.z), c]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < 2; i++) { const c = cars[i]?.[1]; if (c && cars[i][0] < 90) { const k = Math.min(1, (90 - cars[i][0]) / 25); B[i + 1].set(c.x + c.fx * c.L * .5, c.y + .7, c.z + c.fz * c.L * .5, 150 * k); T[i + 1].set(c.fx, c.slope - .07, c.fz, 0).normalize(); } else B[i + 1].w = 0; }
    for (const [d, c] of cars) { if (d > 900) break; for (const s of [-.62, .62]) { const h = c.L * .5 - .05; this.put(c.x + c.fx * h - c.fz * s, c.y + .68 + c.slope * h, c.z + c.fz * h + c.fx * s, .5, WHITE, 3.2, c.fx, c.fz); this.put(c.x - c.fx * h - c.fz * s, c.y + .82 - c.slope * h, c.z - c.fz * h + c.fx * s, .32, RED, 1.2, -c.fx, -c.fz); } }
    this.g.instanceCount = this.n; this.g.attributes.iPos.needsUpdate = this.g.attributes.iCol.needsUpdate = true;
  }
}
