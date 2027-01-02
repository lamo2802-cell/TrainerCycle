// Shared shader code: sunlight, sky light, shadows and haze. Every material in the world lights itself with these
// functions, so the road, the rocks and the rider always agree about where the sun is.
import * as THREE from './lib/three.module.min.js';

export const U = {
  uSun: { value: new THREE.Vector3() },
  uSunCol: { value: new THREE.Color(17.2, 14.9, 11.5) },
  uSH: { value: [[5.8207,6.0836,6.891],[-0.5762,0.2705,1.7251],[0.0915,0.0757,0.0572],[0.0186,-0.0514,-0.1792],[-0.0022,-0.0313,-0.0884],[0.0368,0.0339,0.031],[0.2584,0.2395,0.1759],[0.0492,0.04,0.0269],[0.5029,0.5582,0.5784]].map(a => new THREE.Vector3(...a)) },
  uSky: { value: null },
  uTime: { value: 0 }, uHigh: { value: 1080 }, // uHigh: how many pixels high the picture is
  uCam: { value: new THREE.Vector3() },
  uNearH: { value: null }, uFarH: { value: null }, uNearN: { value: null }, uFarN: { value: null },
  uNearL: { value: null }, uFarL: { value: null }, uNearS: { value: null }, uNearC: { value: null }, uFarS: { value: null }, uAlb: { value: null },
  uGrid: { value: new THREE.Vector4() }, uReach: { value: new THREE.Vector3(1, 2, 3) }, // land windows: 1/width of each, cells across; how far each one is complete
  uEyeA: { value: new THREE.Vector3() }, uEyeB: { value: new THREE.Vector3() },
  uTunA: { value: new THREE.Vector4(0, 0, 0, 0) }, uTunB: { value: new THREE.Vector4(1, 0, 0, 0) }, // a tunnel: x, y, z of one mouth and its length; direction, rise and bend
  uShadow: { value: [null, null, null] },
  uShadowM: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  uShadowTexel: { value: new THREE.Vector3(1, 1, 1) },
  uShadowOn: { value: 1 }, uSoft: { value: 1 }, // uSoft: how much wider than normal the edges of the shadows are
  // what the hour and the weather change (daylight.js): how thick and what colour the air is, whether the sun map of the
  // land counts, how bright the lamps are, how wet it is, and whether the sun itself can be seen
  uAir: { value: new THREE.Vector4() }, uBake: { value: 1 }, uNight: { value: 0 }, uWet: { value: 0 }, uGlare: { value: 1 }, uBoard: { value: .55 }, uCloud: { value: new THREE.Vector3() }, // the shadows of the clouds: how far they have drifted, and how dark they are
  uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -1e4, 0, 0)) }, uBeam: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, -1e4, 0, 0)) }, uBeamTo: { value: Array.from({ length: 3 }, () => new THREE.Vector4(1, 0, 0, 0)) }, uTail: { value: new THREE.Vector4(0, -1e4, 0, 0) },
};
const SH0 = U.uSH.value.map(v => v.clone());
// the bright summer day that everything was made for
export function plainDay() { U.uSunCol.value.set(17.2, 14.9, 11.5); U.uSH.value.forEach((v, i) => v.copy(SH0[i])); U.uAir.value.set(.527, .646, .8075, 26e-6); U.uCloud.value.z = .74; U.uShadowOn.value = U.uSoft.value = U.uBake.value = U.uGlare.value = 1; U.uBoard.value = .55; U.uNight.value = U.uWet.value = 0; for (const v of [...U.uLamp.value, ...U.uBeam.value, U.uTail.value]) v.set(0, -1e4, 0, 0); }
plainDay();

export const COMMON = /* glsl */`
#define PI 3.14159265
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSH[9]; uniform sampler2D uSky; uniform float uTime; uniform vec3 uCam;
uniform vec3 uCloud; uniform vec4 uTunA,uTunB,uAir; uniform float uNight,uWet,uBoard; // uBoard: how much signs shine by themselves, so that they can be read in the shade
// how far along the nearest tunnel (0..length), how far from its middle line and how high above its floor
vec3 tunnel(vec3 p){ if(uTunA.w<1.) return vec3(-99.); vec2 q=p.xz-uTunA.xz; float a=dot(q,uTunB.xy),t=a/uTunA.w; return vec3(a,dot(q,vec2(-uTunB.y,uTunB.x))-uTunB.w*4.*t*(1.-t),p.y-uTunA.y-uTunB.z*t); }
bool inTunnel(vec3 t,float side,float top){ return t.x>0.&&t.x<uTunA.w&&abs(t.y)<side&&t.z>-1.5&&t.z<top; }
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
#ifdef LITE
float fbm2(vec2 p){ return vnoise(p)*.62+vnoise(p*3.1+7.1)*.38; }
#else
float fbm2(vec2 p){ return vnoise(p)*.5+vnoise(p*2.03+7.1)*.27+vnoise(p*4.1+3.3)*.15+vnoise(p*8.3+1.7)*.08; }
#endif
// Clouds between here and the sun: wide soft patches of shade that drift over the land, lighter where the rider is
float cloudSun(vec3 p){ if(uCloud.z<=0.) return 1.; vec2 q=(p.xz-uSun.xz*(p.y/max(uSun.y,.2)))/640.-uCloud.xy; return 1.-uCloud.z*mix(.58,1.,smoothstep(40.,420.,distance(p.xz,uCam.xz)))*smoothstep(.54,.70,vnoise(q)*.72+vnoise(q*2.9+5.3)*.28); }
// For a picture looked up inside an if: many chips do both sides of an if whenever they have to work out by themselves how
// large a pixel is in it. dx, dy: how far u moves from one pixel to the next, worked out outside the if
#ifdef LITE
#define TEXG(t,u,dx,dy) textureLod(t,u,.25*log2(max(dot(dx,dx)*dot(dy,dy),1e-16))+log2(float(textureSize(t,0).x)))
#else
#define TEXG(t,u,dx,dy) textureGrad(t,u,dx,dy)
#endif
vec2 skyUV(vec3 d){ float el=asin(clamp(d.y,0.,1.)); return vec2(atan(d.x,-d.z)/(2.*PI),1.-sqrt(el/(PI*.5))); }
vec3 skyDecode(vec3 e){ e*=e; return e*2./max(1.-e,.004); }
vec3 skyLod(vec3 d,float lod){ vec2 u=skyUV(d); return skyDecode(textureLod(uSky,vec2(u.x,min(u.y,.997)),lod).rgb); }
#ifdef NIGHT
vec3 lampIrr(vec3 n); vec3 signShine(float lit,vec3 v); float gShade=1.; // defined at the very end by mat(), where the place of the pixel is known
#else
#define lampIrr(n) 0.
#define signShine(l,v) 0.
#endif
vec3 skyIrr(vec3 n){ return lampIrr(n)+1.7*vec3(1.06,1.,.93)*max(vec3(0.),uSH[0]*.282095+uSH[1]*.488603*n.y+uSH[2]*.488603*n.z+uSH[3]*.488603*n.x+uSH[4]*1.092548*n.x*n.y+uSH[5]*1.092548*n.y*n.z+uSH[6]*.315392*(3.*n.z*n.z-1.)+uSH[7]*1.092548*n.x*n.z+uSH[8]*.546274*(n.x*n.x-n.y*n.y)); }
// Aerial perspective: distant hills lose contrast and pick up the colour of the sky behind them.
vec3 haze(vec3 col,vec3 wp){
  vec3 d=wp-uCam; float t=length(d); d/=max(t,1e-3);
#ifdef LITE
  if(t<40.) return col; t-=40.; // nothing to see this close
#endif
  float y0=uCam.y,y1=wp.y,Hm=900.,Hr=7500.; float dy=y1-y0;
  float dm=abs(dy)>1.?Hm*(exp(-y0/Hm)-exp(-y1/Hm))/dy:exp(-y0/Hm);
  float dr=abs(dy)>1.?Hr*(exp(-y0/Hr)-exp(-y1/Hr))/dy:exp(-y0/Hr);
  vec3 od=(vec3(5.8,13.5,33.1)*1e-6*dr*1.25+vec3(uAir.w)*dm)*t;
  vec3 T=exp(-od);
  vec3 h=normalize(vec3(d.x,.035+max(d.y,0.)*.5,d.z)); float mu=max(dot(d,uSun),0.);
  vec3 L=skyLod(h,6.)*uAir.rgb+uSunCol*.05*pow(mu,8.);
  return col*T+L*(1.-T);
}`;

export const SHADOW = /* glsl */`
uniform highp sampler2DShadow uShadow[3]; uniform mat4 uShadowM[3]; uniform vec3 uShadowTexel; uniform float uShadowOn,uSoft;
#ifdef LITE
float pcf(highp sampler2DShadow s,vec3 p,float r){ return textureLod(s,p,0.); }
#else
float pcf(highp sampler2DShadow s,vec3 p,float r){ float a=hash12(gl_FragCoord.xy)*6.283; vec2 c=vec2(cos(a),sin(a))*r*uSoft; vec2 e=vec2(-c.y,c.x);
  return (textureLod(s,vec3(p.xy+c*.35,p.z),0.)+textureLod(s,vec3(p.xy-c*.6,p.z),0.)+textureLod(s,vec3(p.xy+e*.8,p.z),0.)+textureLod(s,vec3(p.xy-e,p.z),0.)+textureLod(s,p,0.))*.2; }
#endif
#define FACING(n) (dot(n,uSun)>-.35) // no need to look for shade on a wall that faces away from the sun
float cast_(vec3 wp,vec3 n){
  if(uShadowOn<.5) return 1.;
  vec3 a=(uShadowM[0]*vec4(wp+n*uShadowTexel.x*1.5,1.)).xyz; vec3 q=abs(a-.5);
  if(max(q.x,max(q.y,q.z))<.49) return pcf(uShadow[0],a,.0012);
  a=(uShadowM[1]*vec4(wp+n*uShadowTexel.y*1.6,1.)).xyz; q=abs(a-.5); float m=max(q.x,q.y);
  float near=2.; if(max(m,q.z)<.49){ near=pcf(uShadow[1],a,.0009); if(m<.42) return near; } float k=smoothstep(.42,.49,m);
  a=(uShadowM[2]*vec4(wp+n*uShadowTexel.z*1.8,1.)).xyz; q=abs(a-.5); m=max(q.x,q.y);
  float far=max(m,q.z)<.495?mix(pcf(uShadow[2],a,.0009),1.,smoothstep(.36,.495,m)):1.;
  return near<1.5?mix(near,far,k):far; }
float castShadow_(vec3 wp,vec3 n){ return cast_(wp,n)*cloudSun(wp); }
#ifdef NIGHT
float castShadow(vec3 wp,vec3 n){ return gShade=castShadow_(wp,n); }
#else
#define castShadow castShadow_
#endif`;

// Height, normals, baked sunlight and ground cover, blended between the detailed area and the wider coast.
export const GROUND = /* glsl */`
uniform highp sampler2D uNearH,uFarH; uniform sampler2D uNearN,uFarN,uNearL,uFarL,uNearS,uFarS,uAlb; uniform vec4 uGrid; uniform vec3 uReach; uniform float uBake;
float hbil(highp sampler2D t,vec2 u,float n){ u=u*n-.5; ivec2 i=ivec2(floor(u)); vec2 f=u-vec2(i); ivec2 m=ivec2(int(n)-1); // the window wraps round
  float a=texelFetch(t,i&m,0).r,b=texelFetch(t,(i+ivec2(1,0))&m,0).r,c=texelFetch(t,(i+ivec2(0,1))&m,0).r,d=texelFetch(t,(i+1)&m,0).r; return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
vec2 nearUV(vec2 p){ return p*uGrid.x; } vec2 farUV(vec2 p){ return p*uGrid.y; }
float nearW(vec2 p){ return 1.-smoothstep(uReach.x,uReach.y,distance(p,uCam.xz)); }
float groundH(vec2 p){ float w=nearW(p); float h=0.; if(w>0.) h+=w*hbil(uNearH,nearUV(p),uGrid.z); if(w<1.) h+=(1.-w)*hbil(uFarH,farUV(p),uGrid.w); return h; }
#ifdef LITE
// one of the two maps instead of both and a blend, wherever only one counts. The size of a pixel on the ground is worked out
// once, as a chip can only skip a picture whose level of detail it is told
float gPix(vec2 p){ vec2 a=dFdx(p),b=dFdy(p); return .25*log2(max(dot(a,a)*dot(b,b),1e-16)); }
#define NEARLOD(r) ((r)+log2(uGrid.x*uGrid.z))
#define FARLOD(r) ((r)+log2(uGrid.y*uGrid.w))
vec4 gMix(sampler2D a,sampler2D b,vec2 p,float w,float r){ vec4 c=vec4(0.); if(w>0.) c+=w*textureLod(a,nearUV(p),NEARLOD(r)); if(w<1.) c+=(1.-w)*textureLod(b,farUV(p),FARLOD(r)); return c; }
vec3 groundN(vec2 p,float w){ vec2 n=gMix(uNearN,uFarN,p,w,gPix(p)).xy*2.-1.; n*=1.01; return normalize(vec3(n.x,sqrt(max(1.-dot(n,n),.02)),n.y)); }
vec3 groundL(vec2 p,float w){ float r=gPix(p); vec3 c=vec3(0.); if(w>0.) c+=w*textureLod(uNearL,nearUV(p),NEARLOD(r)).rgb; if(w<1.) c+=(1.-w)*vec3(textureLod(uFarL,farUV(p),FARLOD(r)).rg,1.); c.x=mix(1.,c.x,uBake); return c; }
#else
#ifdef FRAG
vec4 gMix(sampler2D a,sampler2D b,vec2 p,float w,vec2 x,vec2 y){ vec4 c=vec4(0.); if(w>0.) c+=w*textureGrad(a,nearUV(p),x*uGrid.x,y*uGrid.x); if(w<1.) c+=(1.-w)*textureGrad(b,farUV(p),x*uGrid.y,y*uGrid.y); return c; }
#define GMIX(a,b,p,w) gMix(a,b,p,w,dFdx(p),dFdy(p))
#else
#define GMIX(a,b,p,w) mix(texture(b,farUV(p)),texture(a,nearUV(p)),w)
#endif
vec3 groundN(vec2 p,float w){ vec2 n=GMIX(uNearN,uFarN,p,w).xy*2.-1.; n*=1.01; return normalize(vec3(n.x,sqrt(max(1.-dot(n,n),.02)),n.y)); }
#endif
// how far the ground is paved, a lawn, or sand
vec3 groundU(vec2 p,float w){ float s=mix(.502,texture(uNearS,nearUV(p)).a,w)*2.-1.; return vec3(texture(uNearL,nearUV(p)).a*w,smoothstep(.06,1.,s),smoothstep(.06,1.,-s)); }
#ifndef LITE
#ifdef FRAG
vec3 groundL(vec2 p,float w){ vec2 x=dFdx(p),y=dFdy(p); vec3 c=vec3(0.); if(w>0.) c+=w*textureGrad(uNearL,nearUV(p),x*uGrid.x,y*uGrid.x).rgb; if(w<1.) c+=(1.-w)*vec3(textureGrad(uFarL,farUV(p),x*uGrid.y,y*uGrid.y).rg,1.); c.x=mix(1.,c.x,uBake); return c; }
#else
vec3 groundL(vec2 p,float w){ vec3 c=mix(vec3(texture(uFarL,farUV(p)).rg,1.),texture(uNearL,nearUV(p)).rgb,w); c.x=mix(1.,c.x,uBake); return c; }
#endif
#endif
`;

export const LIGHT = /* glsl */`
float D_ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
// daylight only reaches a little way into a tunnel
float daylight(vec3 p){ vec3 t=tunnel(p); if(!inTunnel(t,4.6,6.2)) return 1.; return .10+.90*exp(-max(min(t.x,uTunA.w-t.x),0.)/13.); }
vec3 shade(vec3 alb,vec3 n,vec3 v,float rough,float metal,float sun,float ao){
  vec3 f0=mix(vec3(.04),alb,metal); float nl=max(dot(n,uSun),0.); float nv=clamp(dot(n,v),.03,1.); vec3 h=normalize(uSun+v);
  float a=max(rough*rough,.02); float nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(v,h),0.,1.); float k=a*.5+.01;
  float vis=1./(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)+1e-3); vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
  vec3 col=(alb*(1.-metal)/PI*(1.-F)+min(D_ggx(nh,a),200.)*vis*F)*uSunCol*nl*sun;
  col+=alb*(1.-metal)/PI*skyIrr(n)*ao;
#ifdef LITE
  if(rough>.6) return col+.04*skyIrr(n)/PI*ao; // dull things mirror nothing worth looking up
#endif
  vec3 r=reflect(-v,n); r.y=abs(r.y); vec3 Fr=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
  col+=Fr*mix(skyLod(r,rough*8.),skyIrr(n)/PI,smoothstep(.5,1.,rough))*ao*mix(1.,.6,rough);
  return col; }`;

// What stands behind a window. There is no real room: the ray that looks through the glass is followed until it meets a
// wall, the floor or the ceiling of a box, or something standing in it. pane() adds what the glass itself mirrors.
export const ROOM = /* glsl */`
// p: the spot on the glass, from the middle of the room and up from its floor; e: the ray, z into the room; s: half the width, height, depth
vec3 goods(float h){ return h<.22?vec3(.46,.43,.38):h<.38?vec3(.30,.06,.045):h<.52?vec3(.20,.13,.07):h<.64?vec3(.42,.30,.09):h<.76?vec3(.06,.13,.25):h<.88?vec3(.08,.17,.09):vec3(.10,.09,.09); }
#ifndef LITE
// What a shop sells is the whole part of shop less one: 0 groceries, 1 something to eat or drink inside, 2 bread, 3 chemist or
// hairdresser, 4 books and clothes, 5 bicycles, 6 fruit, 7 fish, 8 an office or a bank.
// One thing on a shelf: x across from -1 to 1, y up from 0 to 1. A bottle, a tin, a jar or a packet; alpha 0 is beside it.
vec4 ware(vec2 x,float kind,float h,vec3 tone,float w){ float hw=.86,top=.62+.3*h; if(kind<.25){ top=.95; hw=x.y>.62?mix(.66,.24,smoothstep(.62,.72,x.y)):.66; } else if(kind<.5){ hw=.78; top=.58+.12*h; } else if(kind<.7){ hw=.74; top=.50+.1*h; }
  float a=smoothstep(w,-w,abs(x.x)-hw)*smoothstep(w,-w,x.y-top); vec3 c=tone; float band=step(.16*top,x.y)*step(x.y,(kind<.25?.5:.74)*top); if(kind<.7){ c=mix(c*(kind<.25?.45:.8),h>.5?vec3(.50,.47,.40):mix(tone.gbr,vec3(.42,.32,.17),.65),band); float q=x.x/hw; c*=.40+.75*sqrt(max(0.,1.-q*q))+.35*smoothstep(.16,.0,abs(q+.45)); } else { c=mix(c,mix(vec3(.55,.53,.48),tone.brg,step(.5,fract(h*7.))),band*step(abs(x.x),hw*.72)*.8); c*=.92+.1*x.y; } return vec4(c,a); }
// shelves along a wall: u along it, y up
vec3 shelves(float u,float y,float sell,float sd,float blur){
  float ph=sell==4.?.34:.36,iw=sell==4.?.042:sell==3.?.085:.115; vec2 g=vec2(u/iw,(y-.10)/ph); float row=floor(g.y),m=fract(g.y),b=hash12(vec2(floor(g.x/(sell==4.?9.:4.)),row)+sd*19.),h=hash12(vec2(sell==4.?floor(g.x):floor(g.x/4.),row)+sd*71.),w=max(fwidth(u)/iw*2.,.02);
  vec3 tone=goods(sell==4.?h:b); if(sell==3.) tone=mix(tone,vec3(.56,.58,.56),.62); if(sell==1.) tone=mix(vec3(.16,.09,.03),vec3(.05,.10,.04),b); if(sell==2.) tone=mix(vec3(.44,.25,.09),vec3(.30,.15,.05),b); vec3 back=(sell==3.?vec3(.50,.52,.50):vec3(.13,.11,.09))*(.55+.45*smoothstep(1.,.3,m)); vec3 c=back;
  if(hash12(vec2(floor(g.x),row)+sd*5.)>.06){ vec4 q=sell==4.?vec4(tone*(.8+.3*step(.62,m)*step(m,.70)),step(m,.60+.28*fract(h*9.))*step(.06,fract(g.x))):ware(vec2(fract(g.x)*2.-1.,max(m-.10,0.)/.84),sell==1.?.1:sell==2.?.9:b,sell==2.?.05+.07*h:h,tone,w); c=mix(c,q.rgb,q.a); }
  c=mix(c,mix(back,tone,.62)*.8,blur); float lip=step(m,.10); c=mix(c,vec3(.34,.32,.28)*(1.+.6*step(.35,m/.10)*step(.45,fract(u/.23))),lip*(1.-blur*.6)); return c*(1.-.35*smoothstep(.72,1.,m)*(1.-blur)); }
// round things heaped in a tray: fruit, loaves; x in metres
vec3 heap(vec2 x,float size,vec3 a,vec3 b,float sd){ vec2 g=x/size; g.x+=.5*mod(floor(g.y),2.); vec2 i=floor(g),f=fract(g)*2.-1.; float z=max(0.,1.-dot(f,f)*.86),h=hash12(i+sd*13.); return mix(a,b,h)*(.30+.85*sqrt(z)+.3*smoothstep(.09,0.,dot(f-vec2(-.3,.35),f-vec2(-.3,.35)))); }
#endif
vec3 room(vec2 p,vec3 e,vec3 s,float sd,float shop,float blur){
#ifdef LITE
  float g=p.y/s.y; return mix(vec3(.028,.026,.024),vec3(.050,.043,.036)*(1.+1.6*smoothstep(.62,.66,g)-.4*step(.5,fract(p.y/.4))*step(g,.62)*step(.15,g)),step(.5,shop))*(1.15-.4*g); // too slow to look into: shelves as stripes
#else
  e.z=max(e.z,.03); vec3 a=vec3(e.x>0.?s.x-p.x:-s.x-p.x,e.y>0.?s.y-p.y:-p.y,s.z)/(vec3(abs(e.x)<1e-3?1e-3:e.x,abs(e.y)<1e-3?1e-3:e.y,e.z)); a.xy=abs(a.xy);
  float sell=floor(shop+.01)-1.; float t=min(a.x,min(a.y,a.z)),k=fract(sd*47.3),z=t*e.z; vec3 q=vec3(p,0.)+e*t; vec3 wc=shop>.5?vec3(.62,.60,.55):k<.4?vec3(.58,.53,.44):k<.6?vec3(.40,.46,.42):k<.8?vec3(.55,.42,.33):vec3(.36,.40,.48),c;
  if(t==a.y) c=e.y>0.?vec3(.66):shop>.5?vec3(.30,.28,.25):mix(vec3(.24,.15,.085),vec3(.30,.27,.24),step(.5,k)); 
  else { float x=t==a.z?q.x:q.z; c=wc*(t==a.z?1.:.82);
    if(shop>.5){ bool full=sell==0.||sell==3.||sell==4.; if(sell==1.&&t!=a.z||sell==5.||sell==2.&&t!=a.z||sell>5.){ // pictures, or price lists, on a plain wall
        c=mix(c,sell>5.&&sell<8.?vec3(.50,.56,.56)*(.94+.06*step(.05,fract(x/.2))*step(.05,fract(q.y/.2))):wc*vec3(1.,.90,.74),.8); float i=floor(x/1.25); vec2 f=abs(vec2(x-(i+.5)*1.25,q.y-1.62)),h=vec2(.30,.22+.12*fract(sd*9.)); float o=max(f.x-h.x,f.y-h.y); c=mix(c,mix(goods(hash12(vec2(i,sd*7.))),vec3(.55,.52,.45),step(.5,fract(q.y/.11))*step(f.x,h.x*.7)*.7),step(o,0.)); c=mix(c,vec3(.10,.07,.05),step(0.,o)*step(o,.03)); }
      else if(full||q.y>1.12&&q.y<1.95) c=mix(c,shelves(x,full?q.y:q.y-.30,sell,sd,blur),step(q.y,full?2.0:1.90)*step(.10,q.y)*step(.05,abs(fract(x/1.25)-.5)*-1.+.5)); 
      if(!full&&sell<8.&&t==a.z&&q.y<1.04) c=mix(vec3(.20,.12,.07),vec3(.34,.33,.31),step(.5,fract(sd*31.)))*(.85+.15*step(.04,fract(x/.45)))*(q.y>.98?1.8:1.); }
    else { vec2 f=abs(vec2(x-(k-.5)*s.x*.9,q.y-1.55)); c=mix(c,mix(vec3(.10,.07,.05),vec3(.18+.3*k,.26,.34-.2*k),step(max(f.x-.34,f.y-.22),0.)),step(max(f.x-.40,f.y-.28),0.)); } }
  // something near the glass: what the shop shows, or the back of a settee and a lamp
  float d=shop>.5?(sell==1.?.95:.55):1.7; vec2 o=p+e.xy*(d/e.z); if(d<z&&abs(o.x)<s.x){
    if(shop>.5){ float u=o.x/.62+sd*13.,i=floor(u),f=(fract(u)-.5)*.62,h=hash12(vec2(i,sd*9.)),aw=.006+blur*.02; vec4 w=vec4(0.); 
      if(sell==1.){ // tables and chairs, and lamps hanging over them
        float T=o.x/1.5+sd*3.,x=(fract(T)-.5)*1.5,l=abs(x); if(o.y<.76&&o.y>.72&&l<.36) w=vec4(.42,.30,.18,1.); else if(o.y<.72&&(l<.022||o.y<.03&&l<.2)) w=vec4(.05,.05,.05,1.); else if(l>.44&&l<.64&&o.y<.90){ float ch=step(.45,o.y)*step(o.y,.49)+step(.585,l)+step(.49,o.y)*step(.4,fract((o.y-.49)/.14))+step(l,.465)*step(o.y,.45); w=vec4(vec3(.17,.09,.045),step(.5,ch)); } else if(length(vec2(abs(x+.12)-.0,(o.y-.80)*.8))<.035) w=vec4(.62,.60,.56,1.);
        if(o.y>1.78){ float r=length(vec2(x,(o.y-1.86)*1.25)); if(r<.13&&o.y>1.80) w=vec4(3.0,2.2,1.2,1.); else if(l<.006) w=vec4(.03,.03,.03,1.); } }
      else if(sell==5.){ // bicycles side on
        float T=o.x/1.95+sd*3.,x=(fract(T)-.5)*1.95,y=o.y-.50; vec3 tone=goods(fract(floor(T)*.37+sd*5.)); float ra=length(vec2(abs(x)-.50,y-.34)); float rim=abs(ra-.325); if(rim<.020) w=vec4(.025,.025,.03,1.); else if(ra<.31&&abs(fract(atan(y-.34,abs(x)-.50)*2.55)-.5)<.05) w=vec4(.30,.30,.30,.6);
#define BAR(ax,ay,bx,by,th) { vec2 A=vec2(x-(ax),y-(ay)),B=vec2((bx)-(ax),(by)-(ay)); float l=length(A-B*clamp(dot(A,B)/dot(B,B),0.,1.)); if(l<th) w=vec4(tone*1.3,1.); }
        BAR(-.06,.30,-.20,.80,.016) BAR(-.06,.30,.36,.72,.019) BAR(-.18,.74,.33,.80,.015) BAR(-.06,.30,-.50,.34,.010) BAR(-.18,.72,-.50,.34,.009) BAR(.33,.84,.50,.34,.013) tone=vec3(.03); BAR(-.32,.86,-.10,.87,.020) BAR(.34,.90,.46,.90,.014) BAR(.46,.90,.44,.78,.014) if(length(vec2(x+.06,y-.30))<.085) w=vec4(.20,.20,.20,1.); if(o.y<.50) w=vec4(.30,.25,.19,1.); }
      else if(sell==8.){ if(o.y<.74&&o.y>.70||o.y<.70&&abs(fract(o.x/1.7)-.5)>.48) w=vec4(.36,.29,.20,1.); else if(o.y>.84&&o.y<1.14&&abs(fract(o.x/1.7)-.3)<.13) w=vec4(.035,.035,.04,1.); }
      else if(sell==2.||sell>5.){ // trays on a sloping counter
        float y=(o.y-.42)/.62; if(y<0.) w=vec4(vec3(.24,.15,.085)*(.8+.2*step(.06,fract(o.y/.14))),1.); else if(y<1.){ float j=floor(y*2.),m=fract(y*2.); vec2 x=vec2(o.x+j*.2,(m-.12)*.31); float q=hash12(vec2(floor(x.x/.48),j)+sd*3.); vec3 A,B; float sz=.088; 
          if(sell==2.){ A=vec3(.40,.20,.065); B=vec3(.52,.32,.13); sz=.07+.07*step(.5,q); } else if(sell==7.){ A=vec3(.30,.34,.38); B=vec3(.52,.50,.48); if(q>.7) A=vec3(.50,.17,.11); sz=.075; } else if(q<.2){ A=vec3(.52,.05,.03); B=vec3(.42,.12,.03); } else if(q<.4){ A=vec3(.62,.27,.02); B=vec3(.60,.34,.03); } else if(q<.6){ A=vec3(.17,.30,.04); B=vec3(.30,.36,.06); } else if(q<.8){ A=vec3(.60,.46,.05); B=vec3(.55,.50,.08); } else { A=vec3(.10,.03,.09); B=vec3(.18,.05,.10); }
          vec3 r=mix(heap(vec2(x.x,x.y)*vec2(sell==7.?.45:sell==2.?.6:1.,1.),sz,A,B,sd+j),(A+B)*.38,blur); if(m<.12||fract(x.x/.48)<.05) r=vec3(.30,.20,.11); w=vec4(r,1.); } 
        else if(y<1.35&&abs(fract(o.x/.48)-.5)<.17) w=vec4(vec3(.60,.58,.50)*(.5+.5*step(.3,abs(fract(y*9.)-.5)+step(.14,abs(fract(o.x/.48)-.5)))),1.); }
      else { if(o.y<.50) w=vec4(vec3(.30,.25,.19)*(.8+.2*step(.05,fract(o.x/.9))),1.); else { // a show of goods on the sill, in small heaps
          if(sell==4.&&h>.35){ float y=o.y-.50; if(h>.7){ if(y<.95&&y>.0){ float sh=y>.38?mix(.155,.20,smoothstep(.38,.80,y)):.15; if(y>.80) sh=.20-(y-.80)*.9; if(abs(f)<sh&&y>.12) w=vec4(goods(fract(h*23.))*(.75+.35*(1.-abs(f)/.2)),1.); else if(abs(f)<.015) w=vec4(.12,.12,.12,1.); } } else { float a=step(abs(f),.15)*step(y,.36); w=vec4(mix(goods(fract(h*31.)),vec3(.56,.54,.48),step(.05,abs(y-.18))*step(abs(f),.10)*step(.10,abs(y-.18))*.6),a); } }
          else if(h>.28&&sell<4.){ float y=(o.y-.50)/.21,j=floor(y),n=sell==3.?2.:1.+floor(fract(h*5.)*3.); if(j<n){ float cells=n-j; float x=f/.15+cells*.5; if(x>0.&&x<cells) w=ware(vec2(fract(x)*2.-1.,fract(y)),fract(h*17.),fract(h*3.),sell==3.?mix(goods(fract(h*23.)),vec3(.58,.6,.58),.55):goods(fract(h*23.)),aw*12.); } } } }
      if(w.a>.5){ c=w.rgb; z=d; } }
    else { float w=s.x*(.45+.2*k),m=o.x-(k-.5)*s.x*.6; if(o.y<.86-.06*step(w-.18,abs(m))*0.+.0&&abs(m)<w){ c=mix(vec3(.13,.16,.20),vec3(.30,.18,.13),step(.5,fract(k*7.)))*(.8+.2*step(.03,abs(m))); z=d; } else if(length((o-vec2((k<.5?1.:-1.)*s.x*.72,1.32))*vec2(1.,1.2))<.19){ c=vec3(.80,.70,.52); z=d; } } }
  float day=.03+.24*exp(-z*.6); if(shop>.5){ day=.17+.24*exp(-z*.6); if(t==a.y&&e.y>0.) c+=2.6*step(abs(fract(q.z/1.7)-.5),.07)*step(abs(q.x),s.x*.7); }
  return c*day;
#endif
}
vec3 inward(vec3 n,vec3 v,vec3 T){ vec3 e=-v; return vec3(dot(e,T),e.y,-dot(e,n)); }
// what a pane mirrors: the sky high up, the other side of the street lower down
vec3 mirrored(vec3 n,vec3 v,vec3 p){ vec3 R=reflect(-v,n); float F=.05+.95*pow(1.-clamp(dot(n,v),0.,1.),5.); float roofs=.13+.10*vnoise(vec2(dot(p.xz,vec2(n.z,-n.x))*.35,3.)); vec3 low=vec3(.115,.095,.080)*(skyIrr(vec3(0,1,0))+uSunCol*.25)/PI; return F*mix(low,skyLod(vec3(R.x,abs(R.y)+.02,R.z),2.6),smoothstep(roofs-.02,roofs+.03,R.y)); }`;

// Rain on tarmac and paving: darker, smooth, with puddles where the surface dips. n: the level of the ground without its grain
export const WET = /* glsl */`
void wetten(inout vec3 c,inout float r,inout vec3 N,vec3 n,vec2 p,float deep){ if(uWet<=0.) return; float f=fbm2(p*.42+3.),pud=smoothstep(.60,.70,f+deep*.16)*step(.5,uWet); c*=mix(1.,mix(.58,.42,pud),uWet); r=mix(r,mix(.30+.22*f,.05,pud),uWet); N=normalize(mix(N,n,uWet*mix(.55,.985,pud))); }
#ifdef NIGHT
vec3 lampShine(vec3 n,vec3 v,float r);
#else
#define lampShine(n,v,r) vec3(0.)
#endif
`;

// lite: shorter shaders for weak graphics chips, for everything made from now on
let lite = false;
export const setLite = on => { lite = !!on; };

// night: street lamps, bike lights and lit windows are in the shaders, for everything made from now on; winter: grass and trees without leaves
export const mode = { night: false, winter: false, cold: false, fest: '', crop: '', frost: false, snow: false, fall: false, almond: false, april: false }; // almond: February on Mallorca, with the almond trees in blossom; april: spring there, green with poppies;
// crop: how far the wheat is in Britain, YOUNG, RIPE or STUBBLE, nothing for green and in ear; fest: christmas or halloween, while people have their houses decorated
// The light of the lamps that are near: every shader that asks for the light of the sky gets it along with that.
const LAMPS = lite => /* glsl */`
#ifdef NIGHT
uniform vec4 uLamp[8],uBeam[3],uBeamTo[3],uTail;
vec3 lampIrr(vec3 n){ if(uNight<=0.) return vec3(0.); vec3 o=vec3(0.),q; float d2;
  for(int i=0;i<${lite ? 4 : 8};i++){ if(uLamp[i].w<=0.) continue; q=uLamp[i].xyz-vP; d2=dot(q,q); if(d2>900.) continue; float l=sqrt(d2),up=q.y/l; o+=vec3(1.,.80,.56)*uLamp[i].w*(max(dot(n,q)/l,0.)*.85+.15)*smoothstep(-.05,.45,up)*(1.-d2/900.)/(d2+2.5); }
  o*=mix(.45,1.,gShade);
  for(int i=0;i<${lite ? 2 : 3};i++) if(uBeam[i].w>0.){ q=uBeam[i].xyz-vP; d2=dot(q,q); if(d2>4900.) continue; float l=sqrt(d2); vec3 e=-q/l; float a=dot(e,uBeamTo[i].xyz); o+=vec3(.92,.97,1.)*uBeam[i].w*(pow(smoothstep(.86,.998,a),1.6)+.30*smoothstep(.35,1.,a))*(max(dot(n,-e),0.)*.75+.25)*(1.-d2/4900.)/(d2+16.); }
  if(uTail.w>0.){ q=uTail.xyz-vP; d2=dot(q,q); o+=vec3(1.,.03,.015)*uTail.w*(max(dot(n,q)/sqrt(d2),0.)*.8+.2)/(d2+.12)*(1.-smoothstep(6.,16.,d2)); }
  return o*uNight; }
// signs after dark: lit from inside or by a small lamp of their own, or else thrown back at whoever shines a light on them
vec3 signShine(float lit,vec3 v){ if(uNight<=0.) return vec3(0.); vec3 q=uBeam[0].xyz-vP; float d2=dot(q,q); vec3 e=-q/sqrt(d2); return uNight*(vec3(1.,.95,.86)*lit*.17+vec3(.95,.98,1.)*.20*smoothstep(.72,.99,dot(e,uBeamTo[0].xyz))/(1.+d2/3600.)); }
vec3 lampShine(vec3 n,vec3 v,float r){ if(uNight*uWet<=0.) return vec3(0.); vec3 o=vec3(0.),q,R=reflect(-v,n); float a=mix(500.,22.,min(r*1.6,1.)),F=.03+.97*pow(1.-clamp(dot(n,v),0.,1.),5.); for(int i=0;i<${lite ? 4 : 8};i++) if(uLamp[i].w>0.){ q=normalize(uLamp[i].xyz-vP); vec3 s=normalize(vec3(R.x,R.y*.55+q.y*.45,R.z)); o+=vec3(1.,.80,.56)*uLamp[i].w*pow(max(dot(s,q),0.),a); } return o*F*a*.00004*uNight*uWet; }
#endif
`;
const HERE = /\bin vec3 vP;/;
export function mat(o) {
  const night = mode.night && HERE.test(o.fragmentShader) && o.fragmentShader.includes('skyIrr');
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, ...o, uniforms: { ...U, ...(o.uniforms || {}) },
    // The island is wide and shader numbers have about seven digits, so positions are taken from the camera in two
    // steps: toEye() for the picture, near_() for anything that needs millimetres between neighbouring pixels.
    vertexShader: 'precision highp float; precision highp sampler2D;\n' + (lite ? '#define LITEV 1\n' : '') + 'uniform vec3 uEyeA,uEyeB; vec4 toEye(vec3 p){ return vec4(mat3(viewMatrix)*((p-uEyeA)-uEyeB),1.); } vec3 near_(vec3 p){ return p-uEyeA; }\n' + o.vertexShader,
    fragmentShader: 'precision highp float; precision highp sampler2D;\nlayout(location=0) out vec4 outColor;\n#define FRAG 1\n' + (lite ? '#define LITE 1\n' : '') + (night ? '#define NIGHT 1\n' : '') + (mode.winter ? '#define WINTER 1\n' : '') + (mode.cold ? '#define COLD 1\n' : '') + (mode.fall ? '#define FALL 1\n' : '') + (mode.almond || mode.april ? '#define GREEN 1\n' : '') + (mode.april ? '#define APRIL 1\n' : '') + (mode.snow ? '#define SNOW vec3(.56,.60,.67)\n' : '') + (mode.frost ? '#define FROST 1\n#define RIME vec3(.47,.52,.58)\n' : '') + (mode.crop ? `#define ${mode.crop} 1\n` : '') + o.fragmentShader + (night ? LAMPS(lite) : ''),
  });
}

// called before every pass: where this camera is, split into a round number and a small rest
export function setEye(cam) { const e = cam.matrixWorld.elements, a = U.uEyeA.value.set(Math.round(e[12] / 32) * 32, Math.round(e[13] / 32) * 32, Math.round(e[14] / 32) * 32); U.uEyeB.value.set(e[12] - a.x, e[13] - a.y, e[14] - a.z); }
export function eyeScene() { const s = new THREE.Scene(); s.onBeforeRender = (r, sc, cam) => setEye(cam); return s; }
