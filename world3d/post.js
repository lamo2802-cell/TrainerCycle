// Finishing: soft contact shadows, bloom, filmic tone curve, gentle grade and sharpening.
import * as THREE from './lib/three.module.min.js';
const FS = `out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.tri);
    const M = (f, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS, fragmentShader: 'precision highp float; in vec2 vU; layout(location=0) out vec4 o;\n' + f, uniforms: u, depthTest: false, depthWrite: false });
    const v = x => ({ value: x });
    this.down = M(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 d){ vec3 c=texture(t,vU+d*px).rgb; if(first>.5){ c=min(c,vec3(40.)); float l=max(c.r,max(c.g,c.b)); c*=1./(1.+l*.25); } return c; }
      void main(){ vec3 a=s(vec2(0))*4.+s(vec2(-1,-1))*2.+s(vec2(1,-1))*2.+s(vec2(-1,1))*2.+s(vec2(1,1))*2.+s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)); o=vec4(a/16.,1.); }`, { t: v(null), px: v(new THREE.Vector2()), first: v(0) });
    this.up = M(`uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 a=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) a+=texture(t,vU+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(mix(texture(b,vU).rgb,a/16.,.62),1.); }`, { t: v(null), b: v(null), px: v(new THREE.Vector2()) });
    this.ao = M(`uniform highp sampler2D d; uniform mat4 ip; uniform vec2 px; uniform float pr;
      vec3 P(vec2 u){ vec4 a=ip*vec4(vec3(u,texture(d,u).r)*2.-1.,1.); return a.xyz/a.w; } float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec3 p=P(vU); if(-p.z>160.){ o=vec4(1.,-p.z,0,1); return; } vec3 dx=P(vU+vec2(px.x,0))-p,dx2=p-P(vU-vec2(px.x,0)),dy=P(vU+vec2(0,px.y))-p,dy2=p-P(vU-vec2(0,px.y)); if(abs(dx2.z)<abs(dx.z))dx=dx2; if(abs(dy2.z)<abs(dy.z))dy=dy2; vec3 n=normalize(cross(dx,dy));
        float R=clamp(-p.z*.045,.28,2.2); float sr=min(R*pr/-p.z,.16); float a=h(gl_FragCoord.xy)*6.283,k=h(gl_FragCoord.yx+7.),occ=0.; for(int i=0;i<10;i++){ float t=(float(i)+k)/10.; float an=a+float(i)*2.4; vec2 u=vU+vec2(cos(an)*px.x/px.y*1.,sin(an))*vec2(1.,1.)*sr*sqrt(t); vec3 q=P(u)-p; float l=length(q); occ+=max(0.,dot(q/l,n)-.12)*smoothstep(R*1.4,R*.3,l); }
        o=vec4(clamp(1.-occ/10.*2.3,0.,1.),-p.z,0,1); }`, { d: v(null), ip: v(new THREE.Matrix4()), px: v(new THREE.Vector2()), pr: v(1) });
    this.blur = M(`uniform sampler2D t; uniform vec2 px; void main(){ vec2 c=texture(t,vU).rg; float s=c.r,w=1.; for(int i=0;i<12;i++){ vec2 e=vec2(i%4,i/4)-vec2(1.5,1.); vec2 a=texture(t,vU+e*px*1.3).rg; float k=exp(-abs(a.g-c.g)/(c.g*.02+.05)); s+=a.r*k; w+=k; } o=vec4(s/w,c.g,0,1); }`, { t: v(null), px: v(new THREE.Vector2()) });
    this.fin = M(`uniform sampler2D t,b,a; uniform vec2 px; uniform float glow,ex,aoOn,sharp,tm; 
      vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 T(vec2 u){ vec3 c=min(texture(t,u).rgb,vec3(60.)); return c/(1.+c); }
      void main(){ vec3 c=T(vU); if(sharp>0.){ vec3 m=(T(vU+vec2(px.x,0))+T(vU-vec2(px.x,0))+T(vU+vec2(0,px.y))+T(vU-vec2(0,px.y)))*.25; c=max(c+clamp((c-m)*sharp,-.06,.06),0.); } c=c/max(1.-c,.012);
        if(aoOn>.5) c*=mix(1.,texture(a,vU).r,.85); vec3 bl=texture(b,vU).rgb; if(glow>.5) c=mix(c,bl*1.25,.075); c*=ex; 
        vec2 q=vU-.5; c*=1.-dot(q,q)*.42; c=aces(c*1.08); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.02); c=mix(c,c*vec3(1.025,1.,.965),smoothstep(.2,.9,l)); c=mix(c*vec3(.97,1.,1.045),c,smoothstep(0.,.35,l));
        c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); c+=(h(gl_FragCoord.xy+fract(tm)*61.)-.5)/200.; o=vec4(c,1.); }`, { t: v(null), b: v(null), a: v(null), px: v(new THREE.Vector2()), ex: v(.70), aoOn: v(0), sharp: v(.35), tm: v(0), glow: v(q.lite ? 0 : 1) });
    // a light edge smoother for the setting without multisampling
    this.fxaa = M(`uniform sampler2D t; uniform vec2 px; float l(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){ vec3 m=texture(t,vU).rgb; float M=l(m),a=l(texture(t,vU+vec2(-.5,-.5)*px).rgb),b=l(texture(t,vU+vec2(.5,-.5)*px).rgb),c=l(texture(t,vU+vec2(-.5,.5)*px).rgb),d=l(texture(t,vU+vec2(.5,.5)*px).rgb); float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d))); if(hi-lo<max(.04,hi*.11)){ o=vec4(m,1.); return; }
        vec2 e=vec2(c+d-a-b,a+c-b-d); float line=smoothstep(.7,1.5,length(e)/(hi-lo)); /* a clean edge, or the speckle of leaves, which it would smear */ e=clamp(e/(min(abs(e.x),abs(e.y))+max((a+b+c+d)*.03,.008)),-6.,6.)*px; vec3 A=.5*(texture(t,vU+e*(-1./6.)).rgb+texture(t,vU+e*(1./6.)).rgb),B=A*.5+.25*(texture(t,vU-e*.5).rgb+texture(t,vU+e*.5).rgb); float q=l(B); o=vec4(mix(m,q<lo||q>hi?A:B,.65+.35*line),1.); }`, { t: v(null), px: v(new THREE.Vector2()) });
  }
  size(w, h) {
    this.w = w; this.h = h; this.free(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.q.msaa, depthBuffer: true }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    if (!this.q.msaa) this.ldr = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.lv = []; let a = w, b = h; if (!this.q.lite) for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.lv.push([new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false }), new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })]); }
    if (this.q.ao) { const s = [Math.max(2, w >> 1), Math.max(2, h >> 1)]; this.ao1 = new THREE.WebGLRenderTarget(...s, { ...o, depthBuffer: false }); this.ao2 = new THREE.WebGLRenderTarget(...s, { ...o, depthBuffer: false }); }
  }
  free() { if (!this.main) return; this.main.depthTexture.dispose(); this.main.dispose(); this.ldr?.dispose(); this.lv.flat().forEach(t => t.dispose()); if (this.ao1) { this.ao1.dispose(); this.ao2.dispose(); } }
  pass(m, t) { this.tri.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam, time) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    if (this.q.ao) { const u = this.ao.uniforms; u.d.value = this.main.depthTexture; u.ip.value.copy(cam.projectionMatrixInverse); u.px.value.set(1 / this.w, 1 / this.h); u.pr.value = cam.projectionMatrix.elements[5] * .5; this.pass(this.ao, this.ao1); this.blur.uniforms.t.value = this.ao1.texture; this.blur.uniforms.px.value.set(2 / this.w, 2 / this.h); this.pass(this.blur, this.ao2); }
    let s = this.main.texture, w = this.w, h = this.h; const glow = !this.q.lite; if (glow) for (let i = 0; i < 6; i++) { this.down.uniforms.t.value = s; this.down.uniforms.px.value.set(1 / w, 1 / h); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, this.lv[i][0]); s = this.lv[i][0].texture; w = this.lv[i][0].width; h = this.lv[i][0].height; }
    if (glow) for (let i = 4; i >= 0; i--) { this.up.uniforms.t.value = s; this.up.uniforms.b.value = this.lv[i][0].texture; this.up.uniforms.px.value.set(1 / this.lv[i + 1][0].width, 1 / this.lv[i + 1][0].height); this.pass(this.up, this.lv[i][1]); s = this.lv[i][1].texture; }
    const f = this.fin.uniforms; f.t.value = this.main.texture; f.b.value = s; f.a.value = this.ao2 ? this.ao2.texture : null; f.aoOn.value = this.q.ao ? 1 : 0; f.px.value.set(1 / this.w, 1 / this.h); f.tm.value = time; this.pass(this.fin, this.ldr || null); if (this.ldr) { this.fxaa.uniforms.t.value = this.ldr.texture; this.fxaa.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.fxaa, null); }
  }
}
