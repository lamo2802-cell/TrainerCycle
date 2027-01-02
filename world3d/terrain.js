// The ground. A quadtree of small grid patches takes its height from two real height maps: 2.25 m cells near the
// rider and 13.5 m cells for the coast and mountains beyond (land.js). Patches get finer towards the camera.
import * as THREE from './lib/three.module.min.js';
import { U, mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

export const RELIEF = /* glsl */`
uniform sampler2D uRockC; 
float reliefH(vec2 p){ return textureLod(uRockC,p/9.,1.).a*.62+textureLod(uRockC,p/3.1+.37,1.).a*.26; }
`;

// Some graphics chips quietly refuse to draw a long shader: the ground is missing and nothing says so. These two are tried in
// turn when that happens (check() below): one that needs few pictures and little sorting out, then the plainest that works.
const SIMPLE = more => /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uNearC; ${more ? 'uniform lowp sampler2DArray uSoilC;' : ''}
void main(){
  vec2 p=vP.xz; float w=nearW(p),d=distance(vP,uCam); if(distance(p,uCam.xz)>uReach.z) discard; vec3 v=normalize(uCam-vP);
  vec3 n=groundN(p,w); vec3 L=groundL(p,w); vec3 a=mix(texture(uAlb,farUV(p)).rgb,texture(uNearC,nearUV(p)).rgb,w); a=a*a*(a*.2+.8);
  float f=fbm2(p*.21); float k=.72+.5*f; float near=1.-smoothstep(60.,240.,d);
${more ? `  if(near>0.){ vec3 g=texture(uSoilC,vec3(p/2.1,1.)).rgb*.65+texture(uSoilC,vec3(p.yx/5.3,1.)).rgb*.35; float y=dot(g,vec3(.3,.6,.1)); k*=mix(1.,clamp(y*y*7.,.45,1.7),near); }` : '  k*=mix(1.,.7+.6*vnoise(p*7.),near);'}
  float s=L.x*(d<420.?castShadow(vP,n):cloudSun(vP)); vec3 c=a*k*(1.+vRel*.05); vec3 o=c*(uSunCol*max(dot(n,uSun),0.)*s/PI+skyIrr(n)/PI*L.y+uSunCol*.026*L.y);
  outColor=vec4(haze(o,vP),1.); }`;

// For weak chips: the same country in a fraction of the work. Rock where it is steep, straw, earth and pine needles from one
// picture each, and paving, lawns and sand in the towns.
// The colour of open ground in summer: drifts of bleached straw, red earth and pale stony soil, each with ragged edges.
// `fine` is anything small to fray the edges with.
const SUMMER = /* glsl */`
vec3 summer(vec3 c,vec2 p,float fine,float amt){ float y=dot(c,vec3(.3,.6,.1)),a=fbm2(p*.055+21.),b=fbm2(p*.47+5.),e=(b-.5)*.34+(fine-.5)*.30;
  float straw=smoothstep(.47,.60,a+e),red=smoothstep(.50,.66,fbm2(p*.019+50.)+e*.8)*(1.-straw),pale=smoothstep(.56,.68,fbm2(p*.083+70.)+e)*(1.-straw)*(1.-red*.6);
#ifdef GREEN
  // after the winter rain the grass is green: in February with drifts of yellow wood sorrel, in April of poppies and crown daisies
  float sor=smoothstep(.54,.66,fbm2(p*.041+90.)+e*.9); vec3 t=mix(c,y*vec3(.70,1.06,.30),.72+.22*straw); t=mix(t,y*vec3(1.35,.90,.52)*.85,red*.45);
#ifdef APRIL
  float far=smoothstep(12.,45.,distance(p,uCam.xz)),pop=smoothstep(.53,.68,fbm2(p*.031+130.)+e*.9)*(1.-sor*.7); t=mix(t,vec3(.60,.46,.03),.16*sor*far); t=mix(t,vec3(.52,.012,.010),.11*pop*far);
  if(far<1.&&sor+pop>.01){ vec2 q=p/.12,i=floor(q); float h=hash12(i+3.),s=.42*sor; bool red=h>.5; if(red?h<.5+.5*pop:h<s){ float z=.12+.20*hash12(i+17.),on=(1.-smoothstep(z*.7,z*1.15,length(fract(q)-.5-(vec2(hash12(i+5.),hash12(i+9.))-.5)*.5)))*(1.-far);
    if(red) on*=step(h,.5+.5*pop*smoothstep(.25,.6,vnoise(p*1.3+8.))); t=mix(t,red?vec3(.52,.012,.010):vec3(.60,.46,.03),on); } }
  return mix(c,t,amt); }
#else
  t=mix(t,vec3(.46,.40,.03)*(.45+5.*y),sor*.55*smoothstep(.35,.65,fine)); return mix(c,t,amt); }
#endif
#else
  vec3 t=mix(c,y*vec3(1.17,1.01,.56)*1.12,straw*.85); t=mix(t,y*vec3(1.50,.84,.48)*.82,red*.75); t=mix(t,y*vec3(1.10,1.,.82)*1.22,pale*.70); return mix(c,t,amt); }
#endif
`;
// Loose stones pressed into the ground, one to a square at most: how much of the pixel is stone, its shade, and its lean.
const STONES = /* glsl */`
vec4 stones(vec2 p,float s,float many){ vec2 q=p/s,i=floor(q),f=q-i; float a=hash12(i+3.7),b=hash12(i+91.3),z=hash12(i+47.1); if(z>many) return vec4(0.); float R=.13+.24*b*b; vec2 o=f-(.5+(vec2(a,fract(b*7.3))-.5)*(.96-2.*R)); float t=a*6.28; o=mat2(cos(t),sin(t),-sin(t),cos(t))*o*vec2(1.,1.35);
  float ang=atan(o.y,o.x),l=length(o)/(R*(1.+.13*sin(ang*3.+b*20.)+.08*sin(ang*5.+a*30.))),w=max(length(PX.xz),length(PY.xz))/(s*R); float m=(1.-smoothstep(1.-w,1.+w,l))*(1.-smoothstep(.7,1.6,w)); vec2 n=mat2(cos(t),-sin(t),sin(t),cos(t))*o/R; return vec4(m,.72+.5*fract(a*13.7),n*smoothstep(.35,1.,l)); }
`;

// Hillsides from half a kilometre to where the far background takes over. The maps are too coarse there and looked blurred,
// so: the cliff picture stretched to boulders and gullies, seen from the side where it is steep, ledges that follow the
// height, and scrub in dots on the slopes. rk rock, tr trees, k how much (none near by, in towns or on flat fields).
const HILLS = /* glsl */`
vec3 hills(vec3 c,vec3 P,vec3 n,float rk,float tr,float k,float d,inout vec3 N){ vec3 X=dFdx(P)/61.,Y=dFdy(P)/61.; k*=smoothstep(170.,750.,d); if(k<.01) return c;
#ifdef LITE
  float side=step(n.y,.81),h=0.;
#else
  float side=smoothstep(.90,.72,n.y),h=0.;
#endif
  if(side<1.) h+=(1.-side)*textureGrad(uRockC,P.xz/61.,X.xz,Y.xz).a; if(side>0.) h+=side*(abs(n.x)>abs(n.z)?textureGrad(uRockC,P.zy/61.,X.zy,Y.zy).a:textureGrad(uRockC,P.xy/61.,X.xy,Y.xy).a);
  float e=clamp((h-.45)*1.9,-.6,.75),far=1.-.6*smoothstep(2200.,5200.,d),led=vnoise(vec2((P.x+P.z)*.007,P.y*.075+h*1.3)),slope=smoothstep(.985,.94,n.y);
  c*=1.+k*e*mix(.45,1.05,rk)*mix(.5,1.,slope); c*=mix(1.,.62+.76*led,k*rk*smoothstep(.93,.80,n.y));
  float b=vnoise(P.xz*.075)*.55+mix(vnoise(P.xz*.19+7.),.5,smoothstep(900.,2600.,d))*.45,dot_=smoothstep(.50,.64,b+e*.12)*slope*k*far*(1.-.65*side); c=mix(c,c*vec3(.44,.52,.40),dot_*(1.-tr)*.85); c*=1.+(b-.5)*1.5*tr*k*far;
  N=normalize(N+vec3(e,0.,(led-.5)*.8)*k*.55*(.3+.7*rk)); return c; }
`;

const LITE = '\nuniform sampler2D uRockC; ' + HILLS + /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uNearC; uniform lowp sampler2DArray uSoilC;
void main(){
  vec2 p=vP.xz; float d=distance(vP,uCam); if(distance(p,uCam.xz)>uReach.z) discard; { vec3 t=tunnel(vP); t.x+=1.; if(t.x<uTunA.w+2.&&inTunnel(vec3(min(t.x,uTunA.w-.01),t.yz),3.8,5.1)) discard; }
  float w=nearW(p),r=gPix(p); vec3 n=groundN(p,w),L=groundL(p,w); vec4 sp=gMix(uNearS,uFarS,p,w,r); vec3 raw=gMix(uNearC,uAlb,p,w,r).rgb; raw=raw*raw*(raw*.2+.8);
  float g=dot(raw,vec3(.3,.6,.1)); vec3 sat=mix(vec3(g),raw,mix(.9,.45,smoothstep(.02,.12,raw.r-raw.g)))*(1.-.35*smoothstep(.16,.4,g));
  float s=(w>.5?sp.a:.502)*2.-1.,pave=w>0.?textureLod(uNearL,nearUV(p),NEARLOD(r)).a*w:0.,lawn=smoothstep(.06,1.,s),sand=smoothstep(.06,1.,-s),flat_=max(pave,max(lawn,sand));
  float f=fbm2(p*.19),steep=smoothstep(.90,.66,n.y),rd=L.z*40.,near=1.-smoothstep(180.,700.,d);
  float rk=smoothstep(.30,.62,max(sp.r*1.05,steep*1.25)+(f-.5)*.6*(1.-steep))*(1.-flat_); if(rd<9.) rk*=mix(smoothstep(4.6,8.,rd),1.,steep); float tr=smoothstep(.25,.7,sp.g+(f-.5)*.4)*(1.-steep);
  vec3 a=abs(n); vec2 q=a.y>.75?p:a.x>a.z?vec2(p.y,vP.y):vec2(p.x,vP.y),q0=p/7.4; // rock from the side on steep faces
  vec2 gx=dFdx(q0),gy=dFdy(q0); vec3 dX=dFdx(vP),dY=dFdy(vP); vec4 rc=vec4(.5,.5,.5,.45); if(near>0.&&rk>0.) rc=textureGrad(uRockC,q/7.4,gx,gy); rc.a=mix(.45,rc.a,near); /* from afar its repeats make a grid */ float br=f+(vnoise(p*3.1)-.5)*.35; vec3 so=vec3(tr>.5?.15:br>.5?.28:.5); if(near>0.) so=textureGrad(uSoilC,vec3(p/2.7,tr>.5?2.:br>.5?1.:0.),gx*2.74,gy*2.74).rgb; /* only close by does any of it count */ so*=so;
  float dl=dot(so,vec3(.3,.6,.1))/(tr>.5?.022:br>.5?.080:.250); vec3 hue=mix(sat/max(g,.01),vec3(1.),.35); hue=mix(hue,vec3(1.20,1.,.70),smoothstep(-.05,.25,hue.g-max(hue.r*.86,hue.b))*.85); // summer grass is straw, not lawn
  float lum=g*mix(.45,.9,smoothstep(0.,.10,g)); vec3 close=mix(hue*vec3(1.22,1.,.74)*clamp(lum*1.55,.05,.20),vec3(.080,.056,.034),tr*.8)*clamp(.35+.65*dl,.35,1.8)*(.72+.56*f);
  vec3 col=mix(mix(sat,g*hue*vec3(1.12,1.,.84),.45)*1.1*(.72+.56*f)*mix(vec3(1.),vec3(.62,.70,.55),tr*.5),close,near);
  { float am=near*(1.-tr*.8)*(1.-flat_)*(1.-rk); if(am>.01) col=summer(col,p,clamp(dl*.5,0.,1.),am); } vec3 rock=rc.rgb*rc.rgb*mix(vec3(1.),hue,.35)*vec3(1.06,1.,.90)*clamp(g*1.5/.27,.45,1.1)*(.5+.85*f); col=mix(col,mix(g*hue*1.2*(.55+.8*rc.a),rock,near),rk);
  if(flat_>.01){ float dk=.7+.3*dl; col=mix(col,vec3(.066,.104,.030)*dk*(.8+.4*f),lawn); col=mix(col,mix(vec3(g*.8),vec3(.20,.185,.165),.5)*(.8+.4*f)*mix(1.,dk,.3),pave); col=mix(col,vec3(.50,.41,.28)*(.86+.28*f),sand); }
  // what makes it ground and not paint: loose stones, and low tufts with their shade, drawn flat. The real grass stands between them
  float cl=(1.-smoothstep(34.,80.,d))*(1.-rk)*(1.-flat_)*smoothstep(3.3,4.2,rd); vec2 lean=vec2(0.); if(cl>.02){ float px=max(length(dX.xz),length(dY.xz)); vec2 q=p/.42,i=floor(q); float z=hash12(i+47.1); if(z<.10+.50*smoothstep(.35,.68,f)){ float b=fract(z*57.3),R=.12+.22*b*b; vec2 o=(fract(q)-.5-(vec2(b,fract(z*191.7))-.5)*(.96-2.*R))/R; o=mat2(.8,.6,-.6,.8)*o*vec2(1.,1.3+.5*b); float l=dot(o,o)+.35*abs(o.x*o.y),pw=px/(.42*R),m=(1.-smoothstep(1.-min(pw,.9),1.+pw,l))*(1.-smoothstep(.7,1.6,pw))*cl;
      col=mix(col,mix(vec3(.36,.325,.265),col*2.2,.45)*(.70+.45*fract(z*91.)),m*.85); lean=o*m*.8; }
    float up=smoothstep(5.,15.,d)*cl; if(up>.02){ vec2 tq=p/.92,ti=floor(tq); float th=hash12(ti+5.3); if(th<.62){ vec2 o=fract(tq)-.5-(vec2(fract(th*71.),fract(th*37.))-.5)*.45; float tl=length(o*vec2(1.,1.+.5*fract(th*13.)))/(.20+.16*fract(th*91.)),m=(1.-smoothstep(.25,.95,tl+(dl-1.)*.25))*up; col=mix(col,mix(vec3(.19,.165,.075),vec3(.105,.120,.040),step(.36,th))*(.35+.85*tl)*(.7+.6*f),m*.8); } } }
  float low=smoothstep(.93,.985,n.y)*(1.-rk); col=mix(col,vec3(.47,.395,.275)*(.80+.30*f),low*(1.-smoothstep(.45,1.05,vP.y+(f-.5)*.9))*(1.-tr)*(1.-pave)*.9); // a strip of sand by the sea
  col*=mix(1.,.45,1.-mix(smoothstep(.2,1.3,vP.y),smoothstep(.06,.24,vP.y+(f-.5)*.10),low)); float sun=L.x*(d<260.?castShadow(vP,n):cloudSun(vP));
  vec3 N=normalize(n+vec3(rc.a-.45,0.,f-.5)*rk*.9+vec3(lean.x,0.,lean.y)*.9); col=hills(col,vP,n,rk,tr,1.-flat_,d,N); vec3 o=col*(uSunCol*max(dot(N,uSun),0.)*sun/PI+skyIrr(N)/PI*L.y+uSunCol*.028*L.y*(1.+1.4*(1.-near)));
  outColor=vec4(haze(o,vP),1.); }`;

export class Terrain {
  constructor(land, tex, q, ground, plain) {
    this.land = land; this.q = q; this.plain = !!plain;
    const G = 32; this.G = G;
    const pos = [], idx = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) pos.push(i / G, 0, j / G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    // a curtain hangs down from the edge all round: where a coarse piece lies next to a finer one their edges differ on a slope, and the sky showed through
    for (const at of [i => i, i => i * (G + 1) + G, i => (G + 1) * (G + 1) - 1 - i, i => (G - i) * (G + 1)]) for (let i = 0, o = pos.length / 3; i <= G; i++) { const a = at(i); pos.push(pos[a * 3], -1, pos[a * 3 + 2]); if (i < G) { const b = at(i + 1); idx.push(a, b, o + i, b, o + i + 1, o + i); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.max = 900; this.inst = new Float32Array(this.max * 4); this.attr = new THREE.InstancedBufferAttribute(this.inst, 4); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('node', this.attr);
    this.leaf = q.terrainLeaf; this.levels = Math.round(Math.log2(16384 / this.leaf)) + 1; this.k = q.terrainK;
    this.uniforms = { uRockC: { value: tex.rock_c }, uRockN: { value: tex.rock_n }, uSoilC: { value: tex.soil_c }, uSoilN: { value: tex.soil_n }, uK: { value: new THREE.Vector2(this.leaf, this.k) } };
    const make = frag => mat({
      uniforms: this.uniforms, defines: { HQ: q.level >= 2 ? 1 : 0 },
      vertexShader: COMMON + GROUND + RELIEF + /* glsl */`
in vec4 node; uniform vec2 uK; out vec3 vP; out float vRel;
void main(){
  float s=node.z; vec2 g=position.xz; vec2 p=node.xy+g*s; 
  float d=distance(vec3(p.x,groundH(p),p.y),uCam); float r=s*uK.y; float m=clamp((d/r-.62)/.33,0.,1.);
  vec2 gi=g*32.; vec2 od=fract(gi*.5)*2.; p-=od*(s/32.)*m;
  float h=groundH(p); vRel=0.;
#ifndef LITEV
  if(s<100.){ float w=nearW(p); vec3 L=groundL(p,w); vec3 sp=texture(uNearS,nearUV(p)).rgb; float rd=L.z*40.; vec3 n=groundN(p,w); float st=smoothstep(.95,.7,n.y);
    float a=max(sp.r*.85,st)*smoothstep(4.9,8.5,rd)*(1.-smoothstep(70.,130.,d)); if(a>.01&&h>0.){ a*=1.-groundU(p,w).x; float e=reliefH(p+h*.35)-.42; vRel=e*a; h+=e*a*1.7; } }
#endif
  h+=position.y*s*.06;
  vP=vec3(p.x,h,p.y); gl_Position=projectionMatrix*toEye(vP); }`,
      fragmentShader: COMMON + SHADOW + GROUND + LIGHT + SUMMER + (frag || ground || /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uRockC,uRockN,uNearC; uniform lowp sampler2DArray uSoilC,uSoilN; // layers: earth, grass, needles
${HILLS}struct M{ vec3 c; float h; vec3 n; float r; float ao; };
vec3 lin(vec3 c){ return c*c*(c*.2+.8); }
vec3 PX,PY; // how far the ground moves from one pixel to the next
${STONES}M flat_(float k,vec2 p,float s,vec2 o){ vec3 u=vec3(p/s+o,k); vec2 x=PX.xz/s,y=PY.xz/s; vec4 a=textureGrad(uSoilC,u,x,y),b=textureGrad(uSoilN,u,x,y); vec2 t=b.xy*2.-1.; return M(lin(a.rgb),a.a,vec3(t.x,0.,t.y),b.z,b.w); }
const M NONE=M(vec3(.1),.5,vec3(0.),.95,1.);
// Rock is projected from the side on steep faces so it does not smear
M rock(vec3 p,vec3 n,float s){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; M o=M(vec3(0),0.,vec3(0),0.,0.);
  if(w.x>.08){ vec4 a=textureGrad(uRockC,p.zy/s,PX.zy/s,PY.zy/s),b=textureGrad(uRockN,p.zy/s,PX.zy/s,PY.zy/s); vec2 t=b.xy*2.-1.; o.c+=a.rgb*w.x; o.h+=a.a*w.x; o.n+=vec3(0,t.y,t.x)*w.x; o.r+=b.z*w.x; o.ao+=b.w*w.x; }
  if(w.y>.08){ vec4 a=textureGrad(uRockC,p.xz/s,PX.xz/s,PY.xz/s),b=textureGrad(uRockN,p.xz/s,PX.xz/s,PY.xz/s); vec2 t=b.xy*2.-1.; o.c+=a.rgb*w.y; o.h+=a.a*w.y; o.n+=vec3(t.x,0,t.y)*w.y; o.r+=b.z*w.y; o.ao+=b.w*w.y; }
  if(w.z>.08){ vec4 a=textureGrad(uRockC,p.xy/s,PX.xy/s,PY.xy/s),b=textureGrad(uRockN,p.xy/s,PX.xy/s,PY.xy/s); vec2 t=b.xy*2.-1.; o.c+=a.rgb*w.z; o.h+=a.a*w.z; o.n+=vec3(t.x,t.y,0)*w.z; o.r+=b.z*w.z; o.ao+=b.w*w.z; }
  o.c=lin(o.c); return o; }
void main(){
  vec2 p=vP.xz; float d=distance(vP,uCam); if(distance(p,uCam.xz)>uReach.z) discard; { vec3 t=tunnel(vP); t.x+=1.; if(t.x<uTunA.w+2.&&inTunnel(vec3(min(t.x,uTunA.w-.01),t.yz),3.8,5.1)) discard; } vec3 v=normalize(uCam-vP); float w=nearW(p); PX=dFdx(vP); PY=dFdy(vP);
  vec3 n=groundN(p,w); vec3 L=groundL(p,w); vec3 sp=GMIX(uNearS,uFarS,p,w).rgb; vec3 sat=lin(GMIX(uNearC,uAlb,p,w).rgb); vec3 use=groundU(p,w); float tw=smoothstep(.86,.74,n.y); use.x=mix(use.x,smoothstep(.12,.42,use.x),tw); float flatg=max(use.x,max(use.y,use.z)); vec3 raw=sat; { float g=dot(sat,vec3(.3,.6,.1)); sat=mix(vec3(g),sat,mix(.9,.45,smoothstep(.02,.12,sat.r-sat.g))); sat*=1.-.35*smoothstep(.16,.4,g); }
  float rd=L.z*40.;
  float nd=1.-smoothstep(350.,1500.,d), md=1.-smoothstep(4000.,14000.,d);
  // coarse relief for the middle distance, from the same rock texture stretched over tens of metres
  vec2 pw=p+26.*vec2(vnoise(p/70.),vnoise(p/70.+9.)); vec3 m1=texture(uRockN,mat2(.8,.6,-.6,.8)*pw/83.).xyw, m2=texture(uRockN,pw.yx/207.+.3).xyw; float mh=texture(uRockC,mat2(.8,.6,-.6,.8)*pw/83.).a, mh2=texture(uRockC,pw.yx/207.+.3).a;
  float steep=smoothstep(.90,.66,n.y);
  float jit=(fbm2(p*.23)-.5)*.55+(mh-.45)*.5;
  float rk=clamp(max(sp.r*1.05,steep*1.25)+jit*(1.-steep)*1.1,0.,1.); rk=smoothstep(.30,.62,rk); float tr=smoothstep(.25,.7,sp.g+jit*.5)*(1.-steep); float so=smoothstep(.25,.75,sp.b+jit);
  rk*=1.-flatg; if(rd<9.) rk*=mix(smoothstep(4.6,8.,rd),1.,steep);
  vec3 col=vec3(.2); vec3 dn=vec3(0),dn_=vec3(0); float rough=.95, ao=1.;
  if(nd>0.){
    // only what will be seen: no rock under a meadow, no soil on a cliff, needles where there are pines
    M r=NONE; if(rk>.02){ r=rock(vP,n,7.4);
#if HQ
    M r2=rock(vP+3.7,n,23.); r.c=mix(r.c,r.c*(r2.c/.30),.55); r.n=r.n*.8+r2.n*.7; r.h=r.h*.6+r2.h*.4; r.ao*=mix(1.,r2.ao,.6);
#endif
    // rain streaks and lichen: long dark stains running down the faces, pale fresh rock between
    { vec2 ws=vec2(abs(n.x),abs(n.z)); ws=ws*ws*ws; ws/=ws.x+ws.y+1e-5; float x=p.y*.8+p.x*.2;
#define STK(q) (vnoise(vec2((q)*.9,vP.y*.07))*.5+vnoise(vec2((q)*2.7+5.,vP.y*.16))*.3+vnoise(vec2((q)*7.+2.,vP.y*.5))*.2)
      float st=STK(p.y)*ws.x+STK(p.x)*ws.y; float big=fbm2(p*.04+vP.y*.05);
      float dk=mix(fbm2(p*.55),st,smoothstep(.93,.72,n.y)); r.c*=mix(.42,1.12,smoothstep(.30,.62,dk*.62+big*.42)); r.c=mix(r.c,r.c*vec3(1.22,.93,.66),smoothstep(.56,.74,big)*.55); } }
    bool soil=rk<.99||flatg>.01; M g=NONE,s=NONE,l=NONE; if(soil){ g=flat_(0.,p,2.9,vec2(0.)); s=flat_(1.,p,2.7,vec2(.3)); if(tr>.01) l=flat_(2.,p,2.5,vec2(0.)); } vec3 gs=s.c;
    s.c=mix(s.c,dot(s.c,vec3(.3,.6,.1))*vec3(1.22,1.,.66),.5); l.c=mix(l.c,dot(l.c,vec3(.3,.6,.1))*vec3(1.15,1.,.82),.45); // dry summer grass; needles faded by the sun
    float gm=smoothstep(.42,.62,fbm2(p*.11+3.)+(s.h-g.h)*.25-so*.35+.05); 
    M b=g; b.c=mix(g.c,s.c,gm); b.n=mix(g.n,s.n,gm); b.h=mix(g.h,s.h,gm); b.ao=mix(g.ao,s.ao,gm); b.c=mix(b.c,b.c*vec3(1.12,.86,.66),so*.6);
    b.c=mix(b.c,l.c*2.6,tr*.9); b.n=mix(b.n,l.n,tr); b.h=mix(b.h,l.h,tr);
    float k=smoothstep(-.12,.12,rk*1.3-.65+(r.h-b.h)*.55+vRel*.9);
    vec3 cc=mix(b.c,r.c,k); float mean=mix(mix(.085,.06,tr),.27,k);
    float sl=dot(sat,vec3(.3,.6,.1)); vec3 tint=sat/max(sl,.01); tint=mix(tint,vec3(1.),.35); { float gy=tint.g-max(tint.r*.86,tint.b); tint=mix(tint,vec3(1.12,1.,.72),smoothstep(-.05,.25,gy)*.75); } /* summer grass is straw, not lawn */ cc*=mix(vec3(1),tint,mix(.75,.55,k)*(1.-tr)); float tgt=sl*mix(.95,1.3,k); cc*=mix(1.,clamp(tgt/mean,.4,1.05),.8*(1.-tr)); cc*=.72+.62*fbm2(p*.045+9.);
    { float open_=(1.-k)*(1.-tr*.8)*(1.-flatg); if(open_>.01){ cc=summer(cc,p,mix(g.h,s.h,gm),open_);
#if HQ
      float cl=(1.-smoothstep(28.,60.,d))*open_; if(cl>.01){ float lie=smoothstep(.36,.66,fbm2(p*.16+33.)+rk*.5); vec4 a=stones(p,.34,.05+.30*lie),b=stones(p.yx+7.,.11,.10+.55*lie); if(a.x<b.x) a=b; float m=a.x*cl;
        cc=mix(cc,vec3(.400,.365,.300)*a.y*(.75+.5*r.h*step(.02,rk)+.25*g.h),m); b.x=0.; dn_=vec3(a.z,0.,a.w)*m*.9; } 
#endif
    } }
    // towns: paved yards, lawns that are watered, beach sand
    if(flatg>.01){ float fine=.55+.9*g.h,big=.8+.4*fbm2(p*.3); vec3 pav=mix(vec3(dot(raw,vec3(.3,.6,.1))),raw,.6)*.80; pav=mix(pav,vec3(.20,.185,.165),.45)*mix(1.,fine,.22)*big; 
      if(use.x>.02&&tw<.5&&d<60.){ float k=(1.-smoothstep(25.,60.,d))*(1.-tw*2.),f=fbm2(p*1.3+7.),o=vnoise(p*.9+3.); // worn concrete: chippings, old stains, and joints with dirt in them
        vec2 j=abs(fract(mat2(.94,.34,-.34,.94)*p/3.4+(vnoise(p*.8)-.5)*.012)-.5); float w=.006+max(length(PX.xz),length(PY.xz))*.2,jn=smoothstep(.5-w-.006,.5-w*.3,max(j.x,j.y)); pav*=1.+k*((vnoise(p*38.)-.5)*.30*(1.-smoothstep(8.,26.,d))+(f-.5)*.34-.20*smoothstep(.62,.80,o)-.34*jn*(.5+f)); }
      
      if(tw>0.&&use.x>.02){ // paved and steep: the dry-stone wall of a terrace, in rough courses
        float x=abs(n.x)>abs(n.z)?p.y:p.x; vec2 q=vec2(x/.44,vP.y/.23+vnoise(vec2(x*.8,vP.y*.5))*1.6); q.x+=vnoise(vec2(floor(q.y)*7.3,x*1.1))*5.; vec2 f=fract(q),e=min(f,1.-f);
        float far=smoothstep(35.,110.,d),tone=vnoise(floor(q)*1.7+.5),gap=smoothstep(.02,.16,min(e.x*1.9,e.y)); pav=mix(pav,mix(vec3(.34,.305,.245)*(.5+.75*tone)*mix(.22,1.,gap),vec3(.245,.222,.18),far)*(.82+.36*fbm2(p*.4+vP.y)),tw); }
      vec3 lawn=gs*vec3(.80,1.05,.42)*(.8+.4*fbm2(p*.5)); vec3 snd=vec3(.50,.41,.28)*(.86+.2*fbm2(p*2.1)+.10*g.h);
      cc=mix(cc,lawn,use.y*(1.-k)); cc=mix(cc,pav,use.x); cc=mix(cc,snd,use.z); b.n=mix(b.n*mix(1.,.35,use.x),vec3(vnoise(p*3.)-.5,0.,vnoise(p*3.+9.)-.5)*.35,use.z); }
    col=cc; dn=mix(b.n,r.n*1.05,k)+dn_; rough=mix(b.r,r.r,k); ao=mix(b.ao,r.ao,k);
  }
  // From afar the satellite colour carries the scene, with rock and scrub broken up by the stretched relief
  float br=mix(1.,(.50+mh*.55+.25*fbm2(p*.09))*(.62+mh2*.5)*1.22,md); br=mix(br,mix(1.,br,.35),w); vec3 fc=sat*1.15*br;
  float sc=smoothstep(.45,.62,fbm2(p*.035)+.28*vnoise(p*.31)-.14); fc*=mix(1.,.62,sc*(1.-tr)*md*(1.-rk*.5)*(1.-.75*w)*(1.-flatg)); fc=mix(fc,fc*vec3(.62,.70,.55),tr*.55);
  col=mix(fc,col,nd); 
  vec3 mm=vec3(m1.x*2.-1.,0,m1.y*2.-1.)*.9+vec3(m2.y*2.-1.,0,m2.x*2.-1.)*.8; 
  vec3 N=normalize(n+dn*nd*1.0+mm*mix(.25,.75,1.-nd)*md*(.35+.65*rk)*smoothstep(5.,12.,rd));
  col=hills(col,vP,n,rk,tr,1.-flatg,d,N);
  // lumpy canopy where trees are too far away to draw
  if(nd<1.&&tr>.01){ float e=.9; vec2 q=p*.16; float a=vnoise(q),b=vnoise(q+vec2(e*.3,0)),c=vnoise(q+vec2(0,e*.3)); N=normalize(N+vec3(a-b,0,a-c)*.9*tr*(1.-nd)*md); col*=mix(1.,.55+.9*a,tr*(1.-nd)*md); }
  // wet rock and pale band at the water line
  float low=smoothstep(.93,.985,n.y)*(1.-rk); { float b=low*(1.-smoothstep(.45,1.05,vP.y+(fbm2(p*.12+5.)-.5)*.9))*(1.-tr)*(1.-use.x); col=mix(col,vec3(.47,.395,.275)*(.80+.34*fbm2(p*1.7)),b*.9); rough=mix(rough,.9,b); } // a strip of sand
  float wet=1.-mix(smoothstep(.2,1.3,vP.y+(mh-.5)*.8),smoothstep(.06,.24,vP.y+(vnoise(p*.35)-.5)*.10),low); col*=mix(1.,.38,wet); rough=mix(rough,.35,wet*.8);
  float sun=L.x; float cs=d<420.?castShadow(vP,n):cloudSun(vP); sun*=cs;
  float mi=clamp(dot(N,n)*1.2-.2,0.,1.); vec3 o=shade(col,N,v,rough,0.,sun*mix(1.,.55,tr*(1.-nd)),max(ao,.45)*L.y*(1.-.2*tr));
  o+=col*uSunCol*vec3(.030,.026,.020)*L.y*(1.+2.2*(1.-nd)); // light bounced off everything sunlit nearby, so shade is never black
  // light bounced up from the opposite slope
  o+=col*sat*uSunCol*.035*(1.-L.y)*2.2;
  outColor=vec4(haze(o,vP),1.); }`),
    });
    this.material = make(q.lite ? plain || LITE : undefined); this.kinds = [null, () => make(plain || SIMPLE(true)), () => make(SIMPLE(false))]; this.kind = 0;
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; /* after the things that stand on it, which hide much of it */ g.instanceCount = 0;
    this.box = new THREE.Box3(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4();
  }
  height(x, z) { return this.land.height(x, z); }
  // does the ground really get drawn? Looks straight down at a patch of it on a tiny picture, and changes to a simpler
  // shader until something shows. Leaves the ground as it was if even the plainest shows nothing.
  check(renderer, x, z) {
    const cam = new THREE.PerspectiveCamera(50, 1, 1, 2000), h = this.height(x, z) + 60, T = new THREE.WebGLRenderTarget(16, 16), scene = new THREE.Scene(), px = new Uint8Array(16 * 16 * 4), parent = this.mesh.parent, eye = U.uCam.value.clone(), was = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
    const e = [U.uEyeA?.value.clone(), U.uEyeB?.value.clone()]; cam.position.set(x, h, z); cam.up.set(0, 0, -1); cam.lookAt(x, 0, z); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    U.uCam.value.copy(cam.position); if (e[0]) { U.uEyeA.value.copy(cam.position); U.uEyeB.value.set(0, 0, 0); }
    const seen = () => { renderer.setRenderTarget(T); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(T, 0, 0, 16, 16, px); let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) n++; return n > 128; };
    this.update(cam); scene.add(this.mesh);
    // PowerVR chips (Pixel 10) are known for this with Britain's ground, so they start with the simpler one
    const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), chip = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); let ok = !(this.plain && /PowerVR|Imagination/i.test(chip)) && seen(); this.chip = chip;
    for (let k = 1; !ok && k < this.kinds.length; k++) { this.mesh.material = this.kinds[k](); if (ok = seen()) { this.kind = k; this.material.dispose(); this.material = this.mesh.material; } else this.mesh.material.dispose(); }
    if (!ok) { this.mesh.material = this.material; this.kind = -1; }
    (parent || scene).add(this.mesh); U.uCam.value.copy(eye); if (e[0]) { U.uEyeA.value.copy(e[0]); U.uEyeB.value.copy(e[1]); } renderer.setRenderTarget(was); renderer.setClearColor(col, al); T.dispose(); return this.kind;
  }
  update(cam) {
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); const c = cam.position, R = U.uReach.value.z, r = this.rng ||= [0, 0], ox = Math.round(c.x / 2048) * 2048 - 8192, oz = Math.round(c.z / 2048) * 2048 - 8192; let k = 0;
    const visit = (x, z, s) => {
      if (Math.hypot(Math.max(0, x - c.x, c.x - x - s), Math.max(0, z - c.z, c.z - z - s)) > R) return;
      this.land.range(x, z, s, r); this.box.min.set(x, r[0], z); this.box.max.set(x + s, r[1], z + s);
      if (!this.fr.intersectsBox(this.box)) return;
      if (s <= this.leaf || this.box.distanceToPoint(c) > s * .5 * this.k) { if (k < this.max) { this.inst[k * 4] = x; this.inst[k * 4 + 1] = z; this.inst[k * 4 + 2] = s; k++; } return; }
      const h = s / 2; visit(x, z, h); visit(x + h, z, h); visit(x, z + h, h); visit(x + h, z + h, h);
    };
    visit(ox, oz, 16384); this.attr.needsUpdate = true; this.mesh.geometry.instanceCount = k; this.count = k;
  }
}
