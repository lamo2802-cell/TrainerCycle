// The ground. A quadtree of small grid patches takes its height from two real height maps: 2.25 m cells around the
// road and 10.75 m cells for the coast and mountains beyond. Patches get finer towards the camera.
import * as THREE from './lib/three.module.min.js';
import { U, mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

async function unpack(url, n) {
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status);
  const head = await res.arrayBuffer(); let buf = new Uint8Array(head);
  // Some hosts already undo the gzip on the way down
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([head]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const N = n * n, q = new Uint16Array(N);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const z = buf[i] | (buf[N + i] << 8); const d = (z >> 1) ^ -(z & 1);
    q[i] = d + (x ? q[i - 1] : 0) + (y ? q[i - n] : 0) - (x && y ? q[i - n - 1] : 0);
  }
  return q;
}
export class HeightMap {
  static async load(url, m) { const h = new HeightMap(); Object.assign(h, m); const q = await unpack(url, m.n); h.data = new Float32Array(q.length); for (let i = 0; i < q.length; i++) h.data[i] = q[i] * m.step + m.off; return h; }
  inside(x, z, pad = 0) { const u = x - this.x, v = z - this.z, s = this.n * this.res; return u > pad && v > pad && u < s - pad && v < s - pad; }
  at(x, z) {
    const n = this.n, u = (x - this.x) / this.res - .5, v = (z - this.z) / this.res - .5;
    const i = Math.max(0, Math.min(n - 2, Math.floor(u))), j = Math.max(0, Math.min(n - 2, Math.floor(v))), a = Math.min(1, Math.max(0, u - i)), b = Math.min(1, Math.max(0, v - j)), k = j * n + i, d = this.data;
    return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + n] * (1 - a) + d[k + n + 1] * a) * b;
  }
  textures(aniso) {
    const n = this.n, d = this.data, h = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.FloatType);
    h.minFilter = h.magFilter = THREE.NearestFilter; h.needsUpdate = true;
    const p = new Uint8Array(n * n * 4), s = 1 / (2 * this.res);
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const gx = (d[x < n - 1 ? i + 1 : i] - d[x ? i - 1 : i]) * s, gz = (d[y < n - 1 ? i + n : i] - d[y ? i - n : i]) * s, l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
      p[i * 4] = 127.5 - 126 * gx * l; p[i * 4 + 1] = 127.5 - 126 * gz * l; p[i * 4 + 2] = 255; p[i * 4 + 3] = 255;
    }
    const t = new THREE.DataTexture(p, n, n, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
    return [h, t];
  }
}

export const RELIEF = /* glsl */`
uniform sampler2D uRockC; 
float reliefH(vec2 p){ return textureLod(uRockC,p/9.,1.).a*.62+textureLod(uRockC,p/3.1+.37,1.).a*.26; }
`;

export class Terrain {
  constructor(near, far, tex, q) {
    this.near = near; this.far = far; this.q = q;
    const G = 32; this.G = G;
    const pos = [], idx = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) pos.push(i / G, 0, j / G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.max = 900; this.inst = new Float32Array(this.max * 4); this.attr = new THREE.InstancedBufferAttribute(this.inst, 4); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('node', this.attr);
    this.leaf = q.terrainLeaf; this.levels = Math.round(Math.log2(16384 / this.leaf)) + 1; this.k = q.terrainK;
    this.uniforms = { uRockC: { value: tex.rock_c }, uRockN: { value: tex.rock_n }, uGndC: { value: tex.ground_c }, uGndN: { value: tex.ground_n }, uGrsC: { value: tex.grass_c }, uGrsN: { value: tex.grass_n }, uLitC: { value: tex.litter_c }, uLitN: { value: tex.litter_n }, uK: { value: new THREE.Vector2(this.leaf, this.k) } };
    this.material = mat({
      uniforms: this.uniforms, defines: { HQ: q.level >= 2 ? 1 : 0 },
      vertexShader: COMMON + GROUND + RELIEF + /* glsl */`
in vec4 node; uniform vec2 uK; out vec3 vP; out float vRel;
void main(){
  float s=node.z; vec2 g=position.xz; vec2 p=node.xy+g*s; 
  float d=distance(vec3(p.x,groundH(p),p.y),uCam); float r=s*uK.y; float m=clamp((d/r-.62)/.33,0.,1.);
  vec2 gi=g*32.; vec2 od=fract(gi*.5)*2.; p-=od*(s/32.)*m;
  float h=groundH(p); vRel=0.;
  if(s<100.){ float w=nearW(p); vec3 L=groundL(p,w); vec3 sp=texture(uNearS,nearUV(p)).rgb; float rd=L.z*40.; vec3 n=groundN(p,w); float st=smoothstep(.95,.7,n.y);
    float a=max(sp.r*.85,st)*smoothstep(4.9,8.5,rd)*(1.-smoothstep(70.,130.,d)); if(a>.01&&h>0.){ float e=reliefH(p+h*.35)-.42; vRel=e*a; h+=e*a*1.7; } }
  vP=vec3(p.x,h,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: COMMON + SHADOW + GROUND + LIGHT + /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uRockC,uRockN,uGndC,uGndN,uGrsC,uGrsN,uLitC,uLitN;
struct M{ vec3 c; float h; vec3 n; float r; float ao; };
vec3 lin(vec3 c){ return c*c*(c*.2+.8); }
M flat_(sampler2D c,sampler2D n,vec2 uv){ vec4 a=texture(c,uv),b=texture(n,uv); vec2 t=b.xy*2.-1.; return M(lin(a.rgb),a.a,vec3(t.x,0.,t.y),b.z,b.w); }
// Rock is projected from the side on steep faces so it does not smear
M rock(vec3 p,vec3 n,float s){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; M o=M(vec3(0),0.,vec3(0),0.,0.);
  if(w.x>.08){ vec4 a=texture(uRockC,p.zy/s),b=texture(uRockN,p.zy/s); vec2 t=b.xy*2.-1.; o.c+=a.rgb*w.x; o.h+=a.a*w.x; o.n+=vec3(0,t.y,t.x)*w.x; o.r+=b.z*w.x; o.ao+=b.w*w.x; }
  if(w.y>.08){ vec4 a=texture(uRockC,p.xz/s),b=texture(uRockN,p.xz/s); vec2 t=b.xy*2.-1.; o.c+=a.rgb*w.y; o.h+=a.a*w.y; o.n+=vec3(t.x,0,t.y)*w.y; o.r+=b.z*w.y; o.ao+=b.w*w.y; }
  if(w.z>.08){ vec4 a=texture(uRockC,p.xy/s),b=texture(uRockN,p.xy/s); vec2 t=b.xy*2.-1.; o.c+=a.rgb*w.z; o.h+=a.a*w.z; o.n+=vec3(t.x,t.y,0)*w.z; o.r+=b.z*w.z; o.ao+=b.w*w.z; }
  o.c=lin(o.c); return o; }
void main(){
  vec2 p=vP.xz; float d=distance(vP,uCam); vec3 v=normalize(uCam-vP); float w=nearW(p);
  vec3 n=groundN(p,w); vec3 L=groundL(p,w); vec3 sp=mix(texture(uFarS,farUV(p)).rgb,texture(uNearS,nearUV(p)).rgb,w); vec3 sat=lin(texture(uAlb,farUV(p)).rgb); { float g=dot(sat,vec3(.3,.6,.1)); sat=mix(vec3(g),sat,mix(.9,.45,smoothstep(.02,.12,sat.r-sat.g))); sat*=1.-.35*smoothstep(.16,.4,g); }
  float rd=L.z*40.;
  float nd=1.-smoothstep(350.,1500.,d), md=1.-smoothstep(1800.,6000.,d);
  // coarse relief for the middle distance, from the same rock texture stretched over tens of metres
  vec2 pw=p+26.*vec2(vnoise(p/70.),vnoise(p/70.+9.)); vec3 m1=texture(uRockN,mat2(.8,.6,-.6,.8)*pw/83.).xyw, m2=texture(uRockN,pw.yx/207.+.3).xyw; float mh=texture(uRockC,mat2(.8,.6,-.6,.8)*pw/83.).a, mh2=texture(uRockC,pw.yx/207.+.3).a;
  float steep=smoothstep(.90,.66,n.y);
  float jit=(fbm2(p*.23)-.5)*.55+(mh-.45)*.5;
  float rk=clamp(max(sp.r*1.05,steep*1.25)+jit*(1.-steep)*1.1,0.,1.); rk=smoothstep(.30,.62,rk); float tr=smoothstep(.25,.7,sp.g+jit*.5)*(1.-steep); float so=smoothstep(.25,.75,sp.b+jit);
  if(rd<9.) rk*=mix(smoothstep(4.6,8.,rd),1.,steep);
  vec3 col=vec3(.2); vec3 dn=vec3(0); float rough=.95, ao=1.;
  if(nd>0.){
    M r=rock(vP,n,7.4); 
#if HQ
    M r2=rock(vP+3.7,n,23.); r.c=mix(r.c,r.c*(r2.c/.30),.55); r.n=r.n*.8+r2.n*.7; r.h=r.h*.6+r2.h*.4; r.ao*=mix(1.,r2.ao,.6);
#endif
    // rain streaks and lichen: long dark stains running down the faces, pale fresh rock between
    { vec2 ws=vec2(abs(n.x),abs(n.z)); ws=ws*ws*ws; ws/=ws.x+ws.y+1e-5; float x=p.y*.8+p.x*.2;
#define STK(q) (vnoise(vec2((q)*.9,vP.y*.07))*.5+vnoise(vec2((q)*2.7+5.,vP.y*.16))*.3+vnoise(vec2((q)*7.+2.,vP.y*.5))*.2)
      float st=STK(p.y)*ws.x+STK(p.x)*ws.y; float big=fbm2(p*.04+vP.y*.05);
      float dk=mix(fbm2(p*.55),st,smoothstep(.93,.72,n.y)); r.c*=mix(.42,1.12,smoothstep(.30,.62,dk*.62+big*.42)); r.c=mix(r.c,r.c*vec3(1.22,.93,.66),smoothstep(.56,.74,big)*.55); }
    M g=flat_(uGndC,uGndN,p/2.9); M s=flat_(uGrsC,uGrsN,p/2.7+vec2(.3)); M l=flat_(uLitC,uLitN,p/2.5);
    s.c=mix(s.c,dot(s.c,vec3(.3,.6,.1))*vec3(1.22,1.,.66),.5); l.c=mix(l.c,dot(l.c,vec3(.3,.6,.1))*vec3(1.15,1.,.82),.45); // dry summer grass; needles faded by the sun
    float gm=smoothstep(.42,.62,fbm2(p*.11+3.)+(s.h-g.h)*.25-so*.35+.05); 
    M b=g; b.c=mix(g.c,s.c,gm); b.n=mix(g.n,s.n,gm); b.h=mix(g.h,s.h,gm); b.ao=mix(g.ao,s.ao,gm); b.c=mix(b.c,b.c*vec3(1.12,.86,.66),so*.6);
    b.c=mix(b.c,l.c*2.6,tr*.9); b.n=mix(b.n,l.n,tr); b.h=mix(b.h,l.h,tr);
    float k=smoothstep(-.12,.12,rk*1.3-.65+(r.h-b.h)*.55+vRel*.9);
    vec3 cc=mix(b.c,r.c,k); float mean=mix(mix(.085,.06,tr),.27,k);
    float sl=dot(sat,vec3(.3,.6,.1)); vec3 tint=sat/max(sl,.01); tint=mix(tint,vec3(1.),.35); { float gy=tint.g-max(tint.r*.86,tint.b); tint=mix(tint,vec3(1.12,1.,.72),smoothstep(-.05,.25,gy)*.75); } /* summer grass is straw, not lawn */ cc*=mix(vec3(1),tint,mix(.75,.55,k)*(1.-tr)); float tgt=sl*mix(.95,1.3,k); cc*=mix(1.,clamp(tgt/mean,.4,1.05),.8*(1.-tr)); cc*=.72+.62*fbm2(p*.045+9.);
    col=cc; dn=mix(b.n,r.n*1.05,k); rough=mix(b.r,r.r,k); ao=mix(b.ao,r.ao,k);
  }
  // From afar the satellite colour carries the scene, with rock and scrub broken up by the stretched relief
  float br=mix(1.,(.50+mh*.55+.25*fbm2(p*.09))*(.62+mh2*.5)*1.22,md); vec3 fc=sat*1.15*br; 
  float sc=smoothstep(.45,.62,fbm2(p*.035)+.28*vnoise(p*.31)-.14); fc*=mix(1.,.62,sc*(1.-tr)*md*(1.-rk*.5)); fc=mix(fc,fc*vec3(.62,.70,.55),tr*.55);
  col=mix(fc,col,nd); 
  vec3 mm=vec3(m1.x*2.-1.,0,m1.y*2.-1.)*.9+vec3(m2.y*2.-1.,0,m2.x*2.-1.)*.8; 
  vec3 N=normalize(n+dn*nd*1.0+mm*mix(.25,.75,1.-nd)*md*(.35+.65*rk)*smoothstep(5.,12.,rd));
  // lumpy canopy where trees are too far away to draw
  if(nd<1.&&tr>.01){ float e=.9; vec2 q=p*.16; float a=vnoise(q),b=vnoise(q+vec2(e*.3,0)),c=vnoise(q+vec2(0,e*.3)); N=normalize(N+vec3(a-b,0,a-c)*2.6*tr*(1.-nd)*md); col*=mix(1.,.55+.9*a,tr*(1.-nd)*md); }
  // wet rock and pale band at the water line
  float wet=1.-smoothstep(.2,1.3,vP.y+(mh-.5)*.8); col*=mix(1.,.38,wet); rough=mix(rough,.35,wet*.8);
  float sun=L.x; float cs=d<420.?castShadow(vP,n):1.; sun*=cs;
  float mi=clamp(dot(N,n)*1.2-.2,0.,1.); vec3 o=shade(col,N,v,rough,0.,sun*mix(1.,.55,tr*(1.-nd)),max(ao,.45)*L.y*(1.-.2*tr));
  o+=col*uSunCol*vec3(.030,.026,.020)*L.y; // light bounced off everything sunlit nearby, so shade is never black
  // light bounced up from the opposite slope
  o+=col*sat*uSunCol*.035*(1.-L.y)*2.2;
  outColor=vec4(haze(o,vP),1.); }`,
    });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; g.instanceCount = 0;
    // min and max height of 64 m tiles, used to skip patches that are out of view
    const T = this.T = 256; this.mm = new Float32Array(T * T * 2);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { let a = 1e9, b = -1e9; for (let v = 0; v <= 4; v++) for (let u = 0; u <= 4; u++) { const h = this.height(-8192 + (i + u / 4) * 64, -8192 + (j + v / 4) * 64); a = Math.min(a, h); b = Math.max(b, h); } this.mm[(j * T + i) * 2] = a - 14; this.mm[(j * T + i) * 2 + 1] = b + 14; }
    this.pyr = [this.mm]; let n = T; while (n > 1) { const s = this.pyr[this.pyr.length - 1], m = n / 2, o = new Float32Array(m * m * 2); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { let a = 1e9, b = -1e9; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((j * 2 + v) * n + i * 2 + u) * 2; a = Math.min(a, s[k]); b = Math.max(b, s[k + 1]); } o[(j * m + i) * 2] = a; o[(j * m + i) * 2 + 1] = b; } this.pyr.push(o); n = m; }
    this.box = new THREE.Box3(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4();
  }
  height(x, z) {
    const N = this.near, s = N.n * N.res, u = (x - N.x) / s, v = (z - N.z) / s, e = Math.min(u, v, 1 - u, 1 - v); let w = Math.min(1, Math.max(0, (e - .002) / .028)); w = w * w * (3 - 2 * w);
    return w >= 1 ? N.at(x, z) : w <= 0 ? this.far.at(x, z) : N.at(x, z) * w + this.far.at(x, z) * (1 - w);
  }
  range(x, z, s) { const l = Math.max(0, Math.round(Math.log2(s / 64))), p = this.pyr[Math.min(l, this.pyr.length - 1)], n = this.T >> l, c = 64 << l; const i = Math.min(n - 1, Math.max(0, Math.floor((x + 8192) / c))), j = Math.min(n - 1, Math.max(0, Math.floor((z + 8192) / c))); return [p[(j * n + i) * 2], p[(j * n + i) * 2 + 1]]; }
  update(cam) {
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); const c = cam.position; let k = 0;
    const visit = (x, z, s) => {
      const [a, b] = this.range(x + s / 2, z + s / 2, s); this.box.min.set(x, a, z); this.box.max.set(x + s, b, z + s);
      if (!this.fr.intersectsBox(this.box)) return;
      if (s <= this.leaf || this.box.distanceToPoint(c) > s * .5 * this.k) { if (k < this.max) { this.inst[k * 4] = x; this.inst[k * 4 + 1] = z; this.inst[k * 4 + 2] = s; k++; } return; }
      const h = s / 2; visit(x, z, h); visit(x + h, z, h); visit(x, z + h, h); visit(x + h, z + h, h);
    };
    visit(-8192, -8192, 16384); this.attr.needsUpdate = true; this.mesh.geometry.instanceCount = k; this.count = k;
  }
}
