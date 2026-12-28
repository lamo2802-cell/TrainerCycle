// Sa Foradada: the headland below Son Marroig with a hole right through it. The land is a sheet of heights and cannot have
// a hole, so it ends at the neck and this rock takes over. The mesh is made from the measured heights and the aerial photo
// (source/isl/rock.py); the hole itself is modelled by hand.
import * as THREE from './lib/three.module.min.js';
import { COMMON, SHADOW, GROUND, LIGHT, mat } from './glsl.js';
import { gunzip } from './decode.js';

const X = -26450, Z = 8410, FAR = 5200; // the middle of the mesh, and from how far it is drawn
const stone = tex => mat({
  uniforms: { uC: { value: tex.rock_c }, uN: { value: tex.rock_n } }, side: THREE.DoubleSide,
  vertexShader: 'in vec4 tint; out vec3 vP; out vec3 vN; out vec3 vT; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; vT=tint.rgb*tint.rgb; gl_Position=projectionMatrix*toEye(vP); }',
  fragmentShader: COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vT; uniform sampler2D uC,uN;
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP); vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; vec3 g=vec3(0.),dn=vec3(0.); float ao=0.;
  for(int i=0;i<2;i++){ vec3 q=vP/(i==0?31.:9.)+float(i)*.37; float k=i==0?.6:.4; vec4 a=texture(uC,q.zy)*w.x+texture(uC,q.xz)*w.y+texture(uC,q.xy)*w.z; vec4 x=texture(uN,q.zy),y=texture(uN,q.xz),z=texture(uN,q.xy); g+=a.rgb*a.rgb*k; ao+=(x.w*w.x+y.w*w.y+z.w*w.z)*k; dn+=(vec3(0.,x.y-.5,x.x-.5)*w.x+vec3(y.x-.5,0.,y.y-.5)*w.y+vec3(z.x-.5,z.y-.5,0.)*w.z)*2.*k; }
  float wall=1.-smoothstep(.45,.75,n.y),st=fbm2(vec2(vP.x+vP.z,vP.y*.14)*.33); vec3 c=vT*clamp(dot(g,vec3(.33))/.2,.45,1.7);
  c*=mix(1.,mix(.6,1.12,smoothstep(.32,.6,st)),wall); c=mix(c,c*vec3(1.2,.94,.7),smoothstep(.5,.7,fbm2(vP.xz*.05+vP.y*.07))*.6);
  c=mix(c,c*vec3(.34,.32,.30),1.-smoothstep(.6,2.6,vP.y+fbm2(vP.xz*.3)*1.6)); // wet, dark rock where the sea reaches
  float s=castShadow(vP,n); outColor=vec4(haze(shade(c,normalize(n+dn*1.0),v,.93,0.,s,ao),vP),1.); }`,
});

let file = null;
const read = base => file ||= fetch(base + 'land/foradada.bin').then(async r => { if (!r.ok) throw new Error('headland ' + r.status); return gunzip(new Uint8Array(await r.arrayBuffer())); }).catch(e => { file = null; throw e; });
export async function makeHeadland(world, kit) {
  const b = (await read(new URL('./', import.meta.url).href)).buffer, [n, m] = new Uint32Array(b, 0, 2); let o = 8;
  const p = new Int16Array(b, o, n * 4); o += n * 8; const nr = new Int8Array(b, o, n * 4); o += n * 4; const t = new Uint8Array(b, o, n * 4); o += n * 4; const idx = new Uint32Array(b, o, m * 3);
  world.stream.add({ x: X, z: Z, r: FAR, ground: 1, into: kit.solid, *make() {
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[i * 4 + k] / 20 + (k === 0 ? X : k === 2 ? Z : 0); nor[i * 3 + k] = nr[i * 4 + k] / 127; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('tint', new THREE.BufferAttribute(t, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return new THREE.Mesh(g, stone(world.tex));
  } });
}
