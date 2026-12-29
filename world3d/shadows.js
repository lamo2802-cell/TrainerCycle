// Three nested sun shadow maps that follow the rider: tight and sharp up close, wider further out.
import * as THREE from './lib/three.module.min.js';
import { U } from './glsl.js';
export class Shadows {
  constructor(r, q) {
    this.r = r; this.q = q; this.ext = q.shadowExt; this.maps = this.ext.map((e, i) => { const n = q.shadowSize, d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const t = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true }); return t; });
    this.cams = this.ext.map(() => new THREE.OrthographicCamera()); this.frame = 0; U.uShadow.value = this.maps.map(m => m.depthTexture); const t = this.ext.map(e => e * 2 / q.shadowSize); U.uShadowTexel.value.set(...t);
    this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.aim();
  }
  // the sun has moved: everything is drawn again from where it is now
  aim() {
    const d = U.uSun.value; this.frame = 0; this.z = d.clone(); this.x = new THREE.Vector3(0, 1, 0).cross(this.z).normalize(); this.y = this.z.clone().cross(this.x);
  }
  update(scene, focus, fwd, swap) {
    const f = this.frame++; swap(true); const r = this.r;
    for (let i = 0; i < 3; i++) {
      if (f > 3 && i && (this.q.lite ? f % (i * 3) !== i - 1 : f % (i * 2) !== i - 1)) continue; // the two wide maps take turns, and the widest, where little moves, comes round half as often
      const e = this.ext[i], c = this.cams[i], n = this.q.shadowSize, t = 2 * e / n, p = focus.clone().addScaledVector(fwd, i ? e * .72 : e * .1); const a = Math.round(p.dot(this.x) / t) * t, b = Math.round(p.dot(this.y) / t) * t, k = p.dot(this.z);
      p.copy(this.x).multiplyScalar(a).addScaledVector(this.y, b).addScaledVector(this.z, k); const D = [60, 160, 560][i]; c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 0; c.far = D * 2; c.position.copy(p).addScaledVector(this.z, D); c.up.copy(this.y); c.lookAt(p); c.updateMatrixWorld(); c.updateProjectionMatrix();
      U.uShadowM.value[i].multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse); r.setRenderTarget(this.maps[i]); r.clear(); swap(true, i); r.render(scene, c);
    }
    swap(false); r.setRenderTarget(null);
  }
}
