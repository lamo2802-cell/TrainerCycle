// Rain and snow round the camera: a box of falling drops that goes along with it, as many as the weather has.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON } from './glsl.js';
export class Rain {
  constructor(world) {
    const day = this.day = world.day, n = this.n = world.q.lite ? 900 : world.q.level ? 2600 : 1500, g = this.g = new THREE.InstancedBufferGeometry(), S = new Float32Array(n * 4); for (let i = 0; i < S.length; i++) S[i] = Math.random();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = 0; this.snow = { value: 0 };
    const o = this.o = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSnow: this.snow },
      vertexShader: `${COMMON} in vec4 seed; uniform float uSnow; out vec3 vP; out vec2 vU; out float vA; void main(){ vec3 B=vec3(26.,13.,26.),fall=mix(vec3(1.3,-8.6,.5),vec3(.7,-1.25,.3),uSnow); vec3 p=mod(seed.xyz*B+fall*(.85+.3*seed.w)*uTime+uSnow*vec3(sin(uTime*1.3+seed.w*40.),0.,cos(uTime*1.1+seed.x*40.))*.4-uCam,B)-.5*B; float d=length(p); vec3 to=-p/max(d,.01),dir=normalize(fall),r=normalize(cross(dir,to)+1e-5); float w=mix(max(.0035,d*.0009),.011+.006*seed.w,uSnow),l=mix(.26+.2*seed.w,w*2.,uSnow); vec3 up=mix(dir,cross(to,r),uSnow);
        vP=uCam+p+r*position.x*w+up*(position.y-.5)*l; vU=position.xy; vA=smoothstep(.7,1.6,d)*(1.-smoothstep(9.,13.,d)); gl_Position=projectionMatrix*toEye(vP); }`,
      fragmentShader: `${COMMON} in vec3 vP; in vec2 vU; in float vA; uniform float uSnow; void main(){ float a=(1.-vU.x*vU.x)*mix(.30,.85*(1.-smoothstep(.2,1.,abs(vU.y*2.-1.))),uSnow)*vA; outColor=vec4(skyIrr(vec3(0,1,0))/PI*mix(.95,.9,uSnow)+uSunCol*.05,a); }` })); o.frustumCulled = false; o.renderOrder = 62; o.visible = false; world.scene.add(o);
  }
  update(under) { const w = this.day.seen, k = under ? 0 : w.rain; this.o.visible = k > .02; this.g.instanceCount = Math.round(this.n * Math.min(1, k)); this.snow.value = w.snow > .5 ? 1 : 0; }
}
