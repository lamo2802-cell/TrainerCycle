// Sky dome, the sea and the far mountains of the island.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, GROUND, LIGHT } from './glsl.js';

export function makeSky(stars) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = mat({
    depthWrite: false, defines: stars ? { STARS: 1 } : {}, uniforms: { uInv: { value: new THREE.Matrix4() } },
    vertexShader: `uniform mat4 uInv; out vec3 vD; void main(){ vec4 a=uInv*vec4(position.xy,1.,1.); vD=a.xyz/a.w; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: COMMON + /* glsl */`in vec3 vD; uniform float uGlare;
#ifdef STARS
float star(vec3 d){ vec2 q=vec2(atan(d.x,-d.z)*cos(floor(asin(d.y)*60.)/60.),asin(d.y))*60.; q.x*=1.; vec2 i=floor(q),f=fract(q)-.5; float h=hash12(i+3.); vec2 o=(vec2(hash12(i+9.),hash12(i+21.))-.5)*.7; return h>.62?pow((h-.62)/.38,5.)*exp(-dot(f-o,f-o)*260.)*smoothstep(.02,.35,d.y):0.; }
#endif
void main(){ vec3 d=normalize(vD-uCam); vec4 k=textureGrad(uSky,skyUV(d),vec2(.0004,0),vec2(0,.0008)); vec3 c=skyDecode(k.rgb); float mu=dot(d,uSun);
#ifdef STARS
      c+=vec3(.95,1.,1.1)*star(d)*.55*uNight*(1.-k.a);
#endif
      c+=uGlare*uSunCol*(smoothstep(.99994,.99998,mu)*60.+.55*pow(max(mu,0.),1800.)+.05*pow(max(mu,0.),120.)); outColor=vec4(c,1.); }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50;
  o.onBeforeRender = (r, s, cam) => { m.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); };
  return o;
}

// the water itself. LAKE: still, green and shut in by hills, with how far each point is from the shore
function water(waveTex, defines) {
  return mat({
    uniforms: { uWave: { value: waveTex } }, defines, side: THREE.DoubleSide,
    vertexShader: `out vec3 vP; out float vS;
#ifdef LAKE
in float shore;
#endif
#ifdef SURF
uniform float uTime;
#endif
void main(){ vS=0.;
#ifdef LAKE
  vS=shore;
#endif
  vP=(modelMatrix*vec4(position,1.)).xyz;
#ifdef SURF
  vP.y+=SWASH; // the whole sea a hand's width up and down, which on a flat beach is a metre or so of water coming and going
#endif
  gl_Position=projectionMatrix*toEye(vP); }`,
    fragmentShader: COMMON + GROUND + LIGHT + /* glsl */`in vec3 vP; in float vS; uniform sampler2D uWave;
vec2 wv(vec2 u){ return texture(uWave,u).xy*2.-1.; }
#ifdef SURF
// Waves coming in on a beach, in lines that follow its shape: about 7 m apart, one every 8 seconds. x, y: how the water
// leans; z: how much foam; w: the thin green face just before a wave breaks. dep: how deep, px: metres to a pixel
vec4 surf(vec2 p,float h,float dep,float px,float t,out float lee){
  vec2 g=vec2(groundH(p+vec2(11.,0.))-h,groundH(p+vec2(0.,11.))-h)/11.; float st=length(g); vec2 o=-g/max(st,1e-3); st=clamp(st,.05,2.);
  lee=smoothstep(2.2,4.6,-groundH(p+o*60.)); // no waves in a pool or a channel, where it is not deep further out either
  float x=dep/max(st,.09),far=smoothstep(1.2,4.5,px); // metres from the edge
  float q=x/7.+t*.125+(vnoise(p*.035)-.5)*1.5+(vnoise(p*.16)-.5)*.30,i=floor(q),f=q-i;
  float a=smoothstep(.30,.62,vnoise(p*.030+i*vec2(7.3,3.1))),b=smoothstep(.30,.62,vnoise(p*.030+(i+1.)*vec2(7.3,3.1))); // no wave is as high all along
  float zone=smoothstep(3.1,1.5,dep)*lee,brk=smoothstep(1.9,1.0,dep)*lee;
  float face=smoothstep(.72,.97,f)*(1.-smoothstep(.985,1.,f))*b*zone*(1.-far),back=exp(-f*4.5)*a*zone*(1.-far);
  float roll=exp(-f*8.)*a*brk*1.5,lace=exp(-f*2.1)*.78*a*brk,edge=smoothstep(.16,.02,dep)*.55*(.35+.65*lee);
  float foam=mix(max(max(roll,lace),edge),.30*brk*(.5+.5*a)+edge*.5,far);
  // at the foot of a cliff, the swell only washes up and down
  if(dep<1.3) foam=max(foam,max(smoothstep(.25,.7,st),smoothstep(3.,9.,groundH(p-o*14.)))*lee*smoothstep(1.3,.1,dep)*(.68+.30*sin(t*.8+vnoise(p*.05)*9.)));
  return vec4(o*(back*.22-face*.75),foam,face);
}
#endif
void main(){ vec2 p=vP.xz; vec3 V=uCam-vP; float d=length(V); V/=d; bool in_=distance(p,uCam.xz)<uReach.z;
  float h=in_?groundH(p):-60.; float dep=max(-h,0.); float t=uTime;
#ifdef SURF
  dep=in_?max(vP.y-h,0.):60.;
#endif
#ifdef LAKE
  dep=(in_?clamp(vP.y-h,0.,1.4):1.2)+vS*.32;
#endif
  vec2 wd=vec2(.83,.55);
  vec2 s=wv(p/7.+wd*t*.10)*.34+wv(p.yx/19.-wd.yx*t*.06)*.42+wv(p/63.+wd*t*.03)*.40+wv(p.yx/211.+t*.008)*.28; float lod=smoothstep(200.,9000.,d);
  float am=mix(.34,.20,lod)*smoothstep(0.,5.,dep+.6); 
#ifdef LAKE
  am*=.14+.30*smoothstep(.35,.7,vnoise(p/140.+wd*t*.01)); // light airs that ruffle parts of it
#endif
  vec4 wa=vec4(0.); float lee=1.;
#ifdef SURF
  if(in_&&dep<3.2){ float px=d*.0013/max(V.y,.03); wa=surf(p,h,dep,px,t,lee); am*=mix(.35,1.,lee); }
#endif
  vec3 n=normalize(vec3(-s.x*am+wa.x,1.,-s.y*am+wa.y));
  float rough=mix(.09,.30,lod); float nv=clamp(dot(n,V),.02,1.);
  float F=.02+.98*pow(1.-nv,5.)*(1.-.45*lod); 
  vec3 R=reflect(-V,n); R.y=abs(R.y)+.01; vec3 refl=skyLod(normalize(R),2.5+lod*2.5);
  float cl=cloudSun(vP); vec3 H=normalize(uSun+V); float nh=max(dot(n,H),0.); float D=D_ggx(nh,rough); vec3 sp=uSunCol*min(D,120.)*max(uSun.y,0.)*cl*.25*(.02+.98*pow(1.-clamp(dot(V,H),0.,1.),5.))/max(max(n.y,nv)*max(uSun.y,nv),.05);
  // Beer-Lambert water over pale sand and rock
  vec3 ab=exp(-dep*2.*vec3(.42,.085,.060)*.75); vec3 bed=vec3(.42,.38,.29)*(.7+.6*vnoise(p*.18))*(.55+.45*vnoise(p*.05));
  float ca=pow(1.-abs(wv(p/9.+t*.05).x+wv(p.yx/11.-t*.04).y),6.)*exp(-dep*.4); bed*=1.+ca*.8;
  vec3 irr=uSunCol*uSun.y*.75*mix(.35,1.,cl)+skyIrr(vec3(0,1,0)); vec3 deep=vec3(.0022,.0125,.0230); vec3 body=irr/PI*(bed*ab+deep*(1.-ab)*1.15);
  body+=irr/PI*vec3(.0,.030,.026)*exp(-dep*.10)*(1.-exp(-dep*.6));
#ifdef LAKE
  body=irr/PI*(bed*vec3(.8,.85,.6)*exp(-dep*vec3(.85,.42,.55))+vec3(.006,.027,.025)*(1.-exp(-dep*.5))); dep=max(dep,6.);
#endif
#ifdef RIVER
  body=irr/PI*mix(vec3(.105,.080,.050),vec3(.135,.108,.072),fbm2(p*.012))*(.55+.45*exp(-dep*.8)); sp*=.5; dep=max(dep,6.);
#endif
  vec3 c=mix(body,refl,F)+sp;
#ifdef SURF
  // foam is a net that closes as there is more of it; the water under it is white with air
  float fo=0.; { body+=irr/PI*vec3(.05,.13,.11)*wa.w*.5; c=mix(body,refl,F)+sp;
    if(dep<3.2){ float net=(1.-abs(vnoise(p*1.1+wd*t*.16)*2.-1.))*.50+(1.-abs(vnoise(p.yx*2.9-t*.10)*2.-1.))*.32+vnoise(p*9.)*.18; net=mix(net,.55,smoothstep(.25,1.6,d*.0013/max(V.y,.03))); fo=smoothstep(1.-wa.z,1.-wa.z+.42,net); } }
  c=mix(c,c*vec3(.62,.66,.46)+irr/PI*vec3(.014,.017,.006),(1.-lee)*.75); // still water over mud
#else
  float sw=sin(dep*2.6-t*.9+fbm2(p*.08)*7.)*.5+.5; float fo=smoothstep(1.7,.0,dep)*smoothstep(.38,.75,fbm2(p*.9+t*.12)*.75+sw*.35+smoothstep(.7,.0,dep)*.3);
#endif
  float cap=smoothstep(.80,.90,vnoise(p/23.+wd*t*.05)*.6+vnoise(vec2(dot(p,wd)*.62-t*.7,dot(p,vec2(-wd.y,wd.x))*.17))*.45)*(1.-smoothstep(300.,2500.,d))*.35*smoothstep(4.,14.,dep);
#ifdef LAKE
  cap=0.;
#endif
  c=mix(c,irr/PI*.75,clamp(fo*.85+cap,0.,1.)); outColor=vec4(haze(c,vP),1.); }`,
  });
}
export const makeWater = waveTex => water(waveTex, { LAKE: 1 });

// river: brown tidal water full of silt instead of the clear sea
export function makeSea(waveTex, q, river) {
  // rings that widen with distance, following the camera
  const P = [], I = [], S = 96, R = [0]; let r = 3; while (r < 60000) { R.push(r); r *= 1.16; }
  for (const a of R) for (let i = 0; i < S; i++) P.push(Math.cos(i / S * 2 * Math.PI) * a, 0, Math.sin(i / S * 2 * Math.PI) * a);
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < S; i++) { const a = k * S + i, b = k * S + (i + 1) % S; I.push(a, b, a + S, b, b + S, a + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const m = water(waveTex, river ? { RIVER: 1 } : { SURF: 1, SWASH: '(.055*sin(uTime*.785)+.03*sin(uTime*.33+1.))' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 10; return o;
}

export function makeBackdrop(hm, tex) {
  const n = hm.n, P = [], I = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = hm.x + (i + .5) * hm.res, z = hm.z + (j + .5) * hm.res; P.push(x, hm.data[j * n + i], z); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; const f = k => P[k * 3 + 1] < -20; if (f(a) && f(a + 1) && f(a + n) && f(a + n + 1)) continue; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = mat({
    uniforms: { uRockC: { value: tex.rock_c }, uRockN: { value: tex.rock_n } },
    // where the land in detail ends it dives under it: the two heights differ by tens of metres there, and the sky showed through
    vertexShader: `uniform vec3 uReach,uCam; out vec3 vP; out vec3 vN; void main(){ vP=position; vN=normal; vec3 q=position; q.y-=clamp(q.y-4.,0.,130.)*(1.-smoothstep(uReach.z+${(hm.res * 1.5).toFixed(1)},uReach.z+${(hm.res * 1.5 + 900).toFixed(1)},distance(q.xz,uCam.xz))); gl_Position=projectionMatrix*toEye(q); }`,
    fragmentShader: COMMON + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; uniform vec3 uReach; uniform sampler2D uRockC,uRockN;
void main(){ if(vP.y<-10.||distance(vP.xz,uCam.xz)<uReach.z-120.) discard; vec2 p=vP.xz; vec3 n=normalize(vN); float a=fbm2(p/620.),b=fbm2(p/170.+4.); float st=smoothstep(.97,.72,n.y);
  // gullies and ledges the heights are too coarse for: the scan of a cliff, stretched over hundreds of metres
  vec2 q=mat2(.8,.6,-.6,.8)*(p+90.*vec2(a,b)); vec4 r1=texture(uRockN,q/610.),r2=texture(uRockN,q.yx/1730.+.3); float h1=texture(uRockC,q/610.).a,h2=texture(uRockC,q.yx/1730.+.3).a;
  n=normalize(n+(vec3(r1.x-.5,0.,r1.y-.5)*2.4+vec3(r2.y-.5,0.,r2.x-.5)*2.6)*(.30+.70*st)+vec3(a-.5,0.,b-.5)*.4);
  float r=clamp(st*1.1+(h1-.45)*1.1+(h2-.45)*.9+smoothstep(450.,1100.,vP.y)*.45-(b-.5)*.8,0.,1.); r=smoothstep(.30,.72,r);
  vec3 wood=mix(vec3(.036,.050,.020),vec3(.072,.080,.034),smoothstep(.35,.65,b)),open=vec3(.17,.150,.088)*(.75+.5*a); vec3 c=mix(mix(wood,open,smoothstep(.45,.70,h2*.6+a*.55)),vec3(.27,.255,.22)*(.55+.75*h1),r);
  outColor=vec4(haze(shade(c,n,normalize(uCam-vP),.95,0.,cloudSun(vP),mix(.7,1.,h1)),vP),1.); }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
}
