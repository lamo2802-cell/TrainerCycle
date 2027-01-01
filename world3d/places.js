// Everything people have put along the road: houses, side roads, field walls, signs and the landmarks riders know.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT, ROOM } from './glsl.js';
import { Mesher } from './stream.js';
import { car } from './cars.js';
import { makeGap } from './tunnel.js';
import { readStreet, makeStreet } from './street.js';
import { makeSigns } from './signs.js';
import { openRoad, makeJunctions } from './junctions.js';
import { LINES } from './route-info.js';
import { makeTown } from './town.js';
import { makePlain } from './plain.js';
import { makeCountry } from './countryside.js';
import { makeCafes } from './cafe.js';
import { paintRoad } from './roadpaint.js';
import { makeMarkets } from './market.js';
import { makeLakes, makeDomes } from './lakes.js';
import { makeTram } from './tram.js';
import { hang, clothMat } from './washing.js';
import { makeHeadland } from './headland.js';

const TILE = 576; export const rnd = (a, b = 0) => { let h = Math.imul(Math.round(a * 10), 374761393) + Math.imul(Math.round(b * 10), 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const VS = `in vec4 info; out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; flat out vec4 vI; void main(){ vP=position; vQ=near_(vP); vN=normal; vU=uv; vI=info; gl_Position=projectionMatrix*toEye(vP); }`;

// info: kind, seed, height of the wall, length of the wall
// kinds: 0 wall with windows, 1 plain wall, 2 tiled roof, 3 flat roof, 4 metal or paint in the colour the seed picks,
// 5 paving, 6 railing, 7 awning, 8 car paint, 9 dark glass, 10 solar panels, 11 any colour (the other three numbers), 12 pool water, 13 gravel and planting
function houseMat(tex, vs = VS) {
  return mat({
    uniforms: { uC: { value: tex.wall_c }, uN: { value: tex.wall_n } }, side: THREE.DoubleSide, vertexShader: vs,
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + ROOM + /* glsl */`in vec3 vP; in vec3 vQ; in vec3 vN; in vec2 vU; flat in vec4 vI; uniform sampler2D uC,uN;
float box(vec2 p,vec2 c,vec2 h,vec2 w){ vec2 d=(h-abs(p-c))/max(w,1e-4)+.5; d=clamp(d,0.,1.); return d.x*d.y; }
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; float k=vI.x,sd=vI.y,H=vI.z,W=vI.w; vec2 u=vU,ux=dFdx(u),uy=dFdy(u),w=abs(ux)+abs(uy); float d=distance(vP,uCam),r=.88,ao=1.; vec3 c; vec3 N=n,in_side=vec3(0.); float gls=0.,far=smoothstep(60.,220.,d);
  vec3 up=vec3(0,1,0),T=normalize(cross(up,n)+1e-5);
  if(k<1.5){ // rendered or stone walls
    float a=fract(sd*7.31); vec3 pl=a<.30?vec3(.66,.63,.56):a<.46?vec3(.62,.52,.36):a<.58?vec3(.60,.42,.25):a<.68?vec3(.64,.60,.50):a<.76?vec3(.60,.35,.25):a<.84?vec3(.66,.56,.34):a<.91?vec3(.55,.50,.42):vec3(.68,.66,.62); pl*=.82+.3*fract(sd*3.7); if(sd<0.) pl=vec3(.80,.79,.755); // whitewash
    float dirt=fbm2(u*.55+sd*40.); c=pl*(.80+.32*dirt); c*=1.-.35*smoothstep(.9,.0,u.y+(dirt-.5)*.8); { float q=vnoise(vec2(u.x*5.1+sd*9.,u.y*.35))*.6+vnoise(vec2(u.x*17.+sd*5.,u.y*.8))*.4,l=vnoise(vec2(u.x*1.3+sd*31.,2.)); c*=1.-.26*smoothstep(.50,.80,q)*smoothstep(H-.6-3.*l,H,u.y); } // rain runs down from the eaves in thin streaks
    { float g=vnoise(u*9.+sd*3.)*.6+vnoise(u*31.)*.4; c*=1.+(g-.5)*.16*(1.-smoothstep(12.,45.,d)); }
    float stone=step(.66,sd); if(stone>.5){ vec4 s=TEXG(uC,u/1.7,ux/1.7,uy/1.7),m=TEXG(uN,u/1.7,ux/1.7,uy/1.7); vec3 sc=s.rgb*s.rgb*vec3(1.35,1.18,.92); c=mix(sc,vec3(.46,.37,.25)*(.8+.4*dirt),.45); vec2 t=(m.xy*2.-1.)*(1.-far); N=normalize(n+T*t.x*.5+up*t.y*.5); ao=mix(m.w,1.,far); }
    float near2=1.-smoothstep(30.,90.,d);
    if(stone<.5&&fract(sd*51.3)<.30&&near2>0.){ float q=fbm2(u*vec2(.55,.8)+sd*70.)+.16*smoothstep(1.4,.0,u.y)+.10*(vnoise(u*6.)-.5),k2=smoothstep(.655,.675,q)*near2; vec4 s=TEXG(uC,u/1.7,ux/1.7,uy/1.7); c=mix(c,c*.72,smoothstep(.635,.655,q)*near2*(1.-k2)); c=mix(c,s.rgb*s.rgb*vec3(1.05,.90,.68),k2); } // plaster that has come off the stone
    if(k<.5&&stone<.5){ float z=fract(sd*17.3); if(z<.45) c=mix(c,c*vec3(.62,.60,.58),box(vec2(0.,u.y),vec2(0.,.3),vec2(1.,.42),w)); // a darker foot, a band under the roof
      if(z>.3){ c=mix(c,vec3(.72,.69,.61)*(.85+.2*dirt),box(vec2(0.,u.y),vec2(0.,H-.12),vec2(1.,.11),w)); c*=1.-.3*box(vec2(0.,u.y),vec2(0.,H-.29),vec2(1.,.05),w); } }
    if(k<.5&&W>2.6&&H>2.3){
      float fl=max(1.,floor(H/2.75+.15)),fh=H/fl,bays=max(1.,floor(W/3.1)),bw=W/bays; vec2 id=floor(vec2(u.x/bw,u.y/fh)); vec2 p=vec2(u.x-(id.x+.5)*bw,u.y-id.y*fh);
      float h=hash12(id+sd*91.),on=step(.18,h)*step(0.,id.y)*step(id.y,fl-.5)*step(0.,u.y); bool door=id.y<.5&&abs(id.x-floor(bays*fract(sd*13.)))<.5; bool shop=k>.2&&k<.5&&id.y<.5&&u.y>0.&&!door; // shop windows on the ground floor
      // every house has its own ways: small windows, tall ones down to the floor, or wide ones with a roller blind; stone or painted frames; an arched door; a garage
      float st=fract(sd*29.7),fs=fract(sd*43.1),old=1.-step(.74,st); bool wide=st>=.74&&id.y>.5,tall=st>=.40&&st<.74&&id.y>.5; bool garage=!door&&!shop&&id.y<.5&&k<.2&&fract(sd*61.7)>.60&&abs(id.x-mod(floor(bays*fract(sd*13.))+1.,bays))<.5&&bays>1.5; bool arch=door&&old>.5&&fract(sd*19.3)>.45;
      vec2 ce=door?vec2(0.,arch?1.2:1.05):shop?vec2(0.,1.32):garage?vec2(0.,1.12):vec2(0.,tall?.28+.98:fh*.52),hs=door?vec2(arch?.68:.52,arch?1.2:1.05):shop?vec2(bw*.42,1.02):garage?vec2(min(1.25,bw*.44),1.12):tall?vec2(.44,.98):wide?vec2(min(.88,bw*.32),.60):st<.14?vec2(.36,.46):vec2(.46,.62); if(door||shop||garage) on=1.;
      float open=shop?1.:step(.45,hash12(id+sd*37.)); float sq=fract(sd*5.3); vec3 sh=sq<.40?vec3(.035,.115,.060):sq<.54?vec3(.06,.17,.09):sq<.70?vec3(.16,.075,.035):sq<.79?vec3(.05,.11,.17):sq<.86?vec3(.17,.26,.31):sq<.93?vec3(.46,.44,.39):vec3(.24,.14,.07);
      float cut=arch?smoothstep(-w.y-.01,w.y+.01,hs.x-length(vec2(p.x,max(0.,p.y-2.4+hs.x)))):1.,fw=door?.20:fs<.35?.13:fs<.6?.19:.0; // the top of an arched door
      float fr=arch?smoothstep(-w.y-.01,w.y+.01,hs.x+.30-length(vec2(p.x,max(0.,p.y-2.4+hs.x))))*step(0.,p.y):box(p,ce,hs+fw,w)*on*step(.01,fw); vec3 fc=fs<.35||door?vec3(.60,.52,.38):vec3(.70,.68,.62); if(garage) fr=0.;
      if(arch){ float a=atan(p.x,max(p.y-2.4+hs.x,.0)); fc*=1.-.30*near2*smoothstep(.40,.48,abs(fract(p.y>2.4-hs.x?a/.42:p.y/.38)-.5)); } c=mix(c,fc*(.85+.3*dirt),fr*.8);
      { float q=1.-smoothstep(0.,1.25,ce.y-hs.y-.1-p.y); if(!door&&!shop&&!garage&&p.y<ce.y-hs.y-.1&&id.y>.5) c*=1.-.20*q*step(abs(p.x),hs.x+.12)*(.4+.6*vnoise(vec2(p.x*11.+sd*70.,p.y*.8)))*on; } // rain has run down below the sills
      float gl=box(p,ce,hs,w)*on*cut; vec3 inside=vec3(.018,.021,.024); if(shop){ float q=hash12(floor(vec2(p.x/.31+sd*77.,p.y/.42))); inside=mix(vec3(.026,.023,.019),vec3(.11,.085,.06),vnoise(vec2(p.x*2.1+sd*77.,p.y*3.))*step(p.y,1.7)*.6*near2+q*0.); } float slat=.72+.28*step(.35,fract(p.y/.075)); slat=mix(slat,.85,clamp(w.y*18.,0.,1.));
      float shut=door||garage?1.:1.-open; vec3 wn=mix(inside,sh*slat,shut); if(wide){ float dn=ce.y+hs.y-2.*hs.y*floor(hash12(id+sd*53.)*4.)/3.2; float bl=smoothstep(-w.y,w.y,p.y-dn); wn=mix(inside,vec3(.52,.50,.45)*(sq>.7?vec3(.45,.30,.20):vec3(1.))*(.80+.20*step(.25,fract(p.y/.055))*(1.-clamp(w.y*22.,0.,1.))),bl); shut=bl; }
      if(garage) wn=(fract(sd*83.)<.5?vec3(.42,.42,.40):sh*1.1)*(.84+.16*step(.10,fract(p.y/.28))); float bar=1.-box(vec2(abs(p.x),p.y),vec2(hs.x*.5,ce.y),vec2(hs.x*.5-.03,hs.y-.05),w); if(!door&&!garage&&(open>.5||wide)) wn=mix(wn,sq>.62&&!shop?vec3(.16,.09,.05):vec3(.45,.43,.38),bar*(wide?1.-shut:1.)); if(door){ wn=(arch?mix(sh,vec3(.13,.065,.03),.75):sh)*(.8+.2*step(.5,fract(p.x/.17))); wn*=1.-.5*near2*(1.-smoothstep(.008,.02,abs(p.x))); if(!arch&&fs>.5&&p.y>1.72&&p.y<2.02) wn=mix(wn,vec3(.02),box(p,vec2(0.,1.87),vec2(.42,.12),w)); }
      c=mix(c,wn,gl); r=mix(r,.62,gl); if(!door&&!garage&&(open>.5||wide)){ gls=gl*(1.-shut)*(1.-bar); if(gls>.01) in_side=room(p,inward(n,v,T),vec3(max(bw*.5,hs.x+.3),2.65,3.6),hash12(id+sd*53.),shop?1.+floor((k-.25)*40.+.5):0.,smoothstep(20.,60.,d))*gls; } 
      float sp=open*step(.3,h)*(door||shop||wide||garage?0.:1.); if(!door&&!shop&&!garage){ float sl=box(p,vec2(0.,ce.y-hs.y-.10),vec2(hs.x+.18,.05),w)*on; c=mix(c,vec3(.62,.58,.50),sl); c*=1.-.35*box(p,vec2(0.,ce.y-hs.y-.21),vec2(hs.x+.16,.06),w)*on*(1.-far); } float s2=box(vec2(abs(p.x),p.y),vec2(ce.x+hs.x*1.5+.08,ce.y),vec2(hs.x*.46,hs.y),w)*on*sp; c=mix(c,sh*slat,s2); 
      { float m=max(gl,max(fr*.8,s2)); N=normalize(mix(N,n,m)); ao=mix(ao,1.,m); } // glass and wood are smooth, whatever the wall is
      // a rain pipe down one side, the cables Spanish fronts carry, a cooling unit under a window
      if(H>3.){ float q=box(vec2(u.x,0.),vec2(fract(sd*71.)<.5?.22:W-.22,0.),vec2(.045,1.),w)*step(.35,fract(sd*23.9)); c=mix(c,vec3(.36,.33,.29),q*.9); float y=fh-.33+.05*sin(u.x*.9+sd*30.)-u.y; q=step(.3,fract(sd*37.7))*(1.-smoothstep(.012,.022+w.y,abs(y)))*near2; c*=1.-.75*q;
        if(wide&&h>.72&&near2>0.){ vec2 q2=p-vec2(0.,ce.y-hs.y-.42); float b=box(p,vec2(0.,ce.y-hs.y-.42),vec2(.40,.27),w); c=mix(c,vec3(.62,.62,.60)*(1.-.75*smoothstep(.21,.19,length(q2-vec2(-.1,0.)))*(.6+.4*step(.5,fract(length(q2-vec2(-.1,0.))/.04)))),b*near2); } }
      // shade under the lintel and the sill
      c*=1.-.5*box(p,ce+vec2(0.,hs.y-.07),vec2(hs.x,.08),w)*on*cut; }
    c*=mix(.55,1.,smoothstep(-.1,.7,u.y))*mix(1.,.72,smoothstep(H-.45,H-.02,u.y)*step(k,.5));
  } else if(k<2.5){ // half-round clay tiles in rows
    float q=u.x/.21,ro=u.y/.36; float f=fract(q),b=sin(f*PI),near=1.-smoothstep(12.,60.,d); float tn=hash12(vec2(floor(q),floor(ro))+sd*50.); vec3 a=mix(vec3(.46,.235,.125),vec3(.60,.37,.21),tn); a=mix(a,vec3(.40,.31,.20),smoothstep(.45,.75,fbm2(vP.xz*.45))*.6); c=a*mix(.86,mix(.38,1.12,b)*(1.-.35*smoothstep(.85,1.,fract(ro))),near);
    c*=.85+.3*fbm2(u*.35+sd*9.); vec3 s=normalize(cross(n,up)+1e-5); N=normalize(n+s*cos(f*PI)*.75*near); r=.85;
  } else if(k<3.5){ c=mix(vec3(.42,.37,.31),vec3(.40,.23,.15),step(.6,sd))*(.75+.5*fbm2(vP.xz*.5)); }
  else if(k>12.5){ r=.95;
#ifdef LITE
    float a=vnoise(vP.xz*1.7),b=vnoise(vP.xz*9.);
#else
    float a=fbm2(vP.xz*1.7),b=vnoise(vP.xz*9.)*.6+vnoise(vP.xz*31.)*.4;
#endif
    if(sd>.6){ float f=vnoise(vP.xz*.5+5.)*.7+a*.3; c=mix(vec3(.085,.120,.034),vec3(.150,.150,.055),smoothstep(.45,.75,f)*.8)*(.55+.7*b); c=mix(c,vec3(.20,.155,.10)*(.7+.6*b),smoothstep(.66,.80,a)*.5); } // a watered lawn, a little worn
    else if(sd>.4) c=vec3(.115,.072,.044)*(.45+1.1*b); // dug earth
    else if(sd<.2){ vec2 q=vP.xz*26.; float e=hash12(floor(q+vnoise(q*.7)*1.6)); c=mix(vec3(.27,.235,.18)*(.55+.8*e),vec3(.25,.215,.165)*(.85+.3*b),smoothstep(10.,34.,d))*(.85+.3*a); } // light chippings
    else c=mix(vec3(.30,.235,.155),vec3(.10,.115,.04),smoothstep(.42,.62,a))*(.7+.6*b);
#ifndef LITE
    N=normalize(n+vec3(b-.5,0.,vnoise(vP.zx*9.+3.)-.5)*.6);
#endif
  }
  else if(k>11.5){ vec2 q=vP.xz*1.3+uTime*vec2(.25,.17); float a=vnoise(q)-vnoise(q+.35),b=vnoise(q.yx*1.7+uTime*.3)-vnoise(q.yx*1.7+.35+uTime*.3); N=normalize(n+vec3(a,0.,b)*.22); vec2 g=abs(fract(vP.xz/.3+vec2(a,b)*.25)-.5); c=mix(vec3(.10,.42,.52),vec3(.06,.30,.42),smoothstep(.42,.5,max(g.x,g.y))); r=.06; }
  else if(k>10.5){ c=vI.yzw; r=.6; }
  else if(k>9.5){ vec2 q=abs(fract(u/vec2(1.05,1.72))-.5),f=abs(fract(u/.172)-.5); float near=1.-smoothstep(12.,45.,d); c=mix(vec3(.012,.018,.040),vec3(.10,.12,.16),step(.47,max(f.x,f.y))*.35*near); c=mix(c,vec3(.45),step(.482,max(q.x,q.y))*(1.-smoothstep(60.,160.,d))); r=.12; }
  else if(k>8.5){ c=vec3(.012,.014,.016)+vI.yzw; r=.07; }
  else if(k>7.5){ c=sd<.34?vec3(.74,.75,.75):sd<.5?vec3(.40,.42,.44):sd<.64?vec3(.10,.11,.12):sd<.76?vec3(.42,.02,.02):sd<.88?vec3(.03,.10,.26):vec3(.45,.39,.28); r=.24;
    float nf=abs(dot(n,vec3(cos(H),0.,sin(H)))),side=1.-step(.27,nf); float gl=smoothstep(.955,.975,u.y)*(1.-smoothstep(1.345,1.365,u.y))*step(n.y,.95); gl*=1.-side*(step(abs(u.x+.42),.045)+step(1.52,-u.x)); gl*=1.-step(.27,nf)*step(nf,.38); 
    c*=1.-.85*side*step(u.y,.93)*(step(abs(u.x+.42),.008)+step(abs(u.x-.68),.008)+step(abs(u.x+1.36),.008)*step(.6,u.y)); vec2 wh=vec2(min(abs(u.x+1.26),abs(u.x-1.28)),u.y-.31); float dk=max(side*step(length(wh),.385),step(u.y,.30)); c=mix(c,vec3(.012),dk); r=mix(r,.9,dk); if(gl>.5){ c=vec3(.010,.012,.014); r=.06; } }
  else if(k>6.5){ float q=step(.5,fract(u.x/.44)); vec3 a=sd<.4?vec3(.06,.26,.14):sd<.7?vec3(.52,.11,.05):vec3(.10,.19,.36); c=mix(vec3(.74,.69,.58),a,q); r=.9; }
  else if(k>5.5){ float q=abs(fract(u.x/.125)-.5)*.125, bar=max(step(q,.012),step(H-.06,u.y)+step(u.y,.05)); if(w.x>.045?mod(floor(gl_FragCoord.x),w.x>.16?3.:2.)>.5&&u.y<H-.09:bar<.5) discard; c=vec3(.03,.032,.035); r=.5; }
  else if(k>4.5){ vec2 q=u/.4; vec2 f=abs(fract(q)-.5); float j=smoothstep(.5-.03,.49,max(f.x,f.y))*(1.-smoothstep(10.,40.,d)); float s1=fbm2(vP.xz*.6),s2=vnoise(vP.xz*2.7)*.6+vnoise(vP.xz*8.)*.4,nr=1.-smoothstep(15.,50.,d); c=mix(vec3(.40,.37,.33),vec3(.41,.35,.28),s1)*(.66+.5*s1)*(.84+.32*hash12(floor(q))); if(sd<=.7){ vec2 g=abs(fract(q*2.)-.5); c*=1.-.16*smoothstep(.44,.5,max(g.x,g.y))*nr; c*=1.-.34*smoothstep(.62,.80,s2)*nr; c=mix(c,vec3(.10,.115,.05),.55*j*smoothstep(.5,.7,vnoise(vP.xz*.9+5.))); } c*=sd>.7?1.15:1.-.5*j; }
  else { c=sd<.1?vec3(.78,.78,.76):sd<.2?vec3(.80,.16,.020):sd<.3?vec3(.60,.016,.016):sd<.4?vec3(.10,.11,.12):sd<.5?vec3(.015,.05,.10):sd<.6?vec3(.02,.34,.36):sd<.7?vec3(.70,.47,.10):sd<.8?vec3(.30,.19,.10):vec3(.36,.36,.36); r=sd>.7?.8:.4; }
  vec3 L=groundL(vP.xz,nearW(vP.xz)); L.x=max(L.x,smoothstep(1.,5.,vP.y-groundH(vP.xz))*.7*step(.02,L.x)); float s=d<420.&&FACING(n)?castShadow(vP,n):1.; 
  outColor=vec4(haze(shade(c,N,v,r,0.,L.x*s,ao*mix(1.,L.y,.7))*daylight(vP)+(gls>0.?in_side*(skyIrr(n)+uSunCol*.10)/PI+gls*mirrored(n,v,vP):vec3(0.)),vP),1.); }`,
  });
}

function sideMat(tex) {
  return mat({
    uniforms: { uAspC: { value: tex.asphalt_c }, uAspN: { value: tex.asphalt_n }, uGndC: { value: tex.ground_c }, uGndN: { value: tex.ground_n } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: VS,
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vI; uniform sampler2D uAspC,uAspN,uGndC,uGndN;
void main(){ vec2 p=vP.xz; vec3 n=normalize(vN); if(n.y<0.) n=-n; float d=distance(vP,uCam),au=abs(vU.x),hw=vI.z; vec4 a=texture(uAspC,p/4.),an=texture(uAspN,p/4.),g=texture(uGndC,p/2.9),gn=texture(uGndN,p/2.9); float e=smoothstep(hw-.35,hw-.1,au+(vnoise(p*1.1)-.5)*.6+(g.a-.5)*.2);float pv=smoothstep(.15,.5,texture(uNearL,nearUV(p)).a*nearW(p)); e*=1.-pv; 
  vec3 ca=a.rgb*a.rgb*1.75; ca=mix(ca,vec3(dot(ca,vec3(.33)))*vec3(1.09,1.02,.93),.6)*(.8+.45*fbm2(p*.2)); vec3 cg=g.rgb*g.rgb*1.45; float t=vI.x,b=floor(vI.w+.5); if(mod(floor(b*(vU.x<0.?.125:.0625)),2.)>.5) e=0.; if(t>.5){ ca=mix(cg*1.15,cg*.7,smoothstep(.5,.1,abs(au-.62))*.35); } if(au>hw-.02) discard; if(e>.5&&hash12(floor(p*18.))<(e-.5)*1.6) discard;
  if(b>.5){ float w=0.; if(mod(b,2.)>.5) w=smoothstep(.062,.048,au)*step(fract(vU.y/9.2),.40); if(mod(floor(b*(vU.x<0.?.5:.25)),2.)>.5) w=max(w,smoothstep(.062,.048,abs(au-hw+.42))); ca=mix(ca,vec3(.62,.61,.57)*(.75+.35*vnoise(p*2.)),w*.85); }
  vec3 c=mix(ca,cg,e); vec2 m=mix(an.xy,gn.xy,max(e,t))*2.-1.; vec3 N=normalize(n+vec3(m.x,0.,m.y)*(1.-smoothstep(15.,70.,d))*.8); vec3 L=groundL(p,nearW(p)); float s=d<420.&&FACING(n)?castShadow(vP,n):1.;
  outColor=vec4(haze(shade(c,N,normalize(uCam-vP),mix(an.z,.95,e),0.,L.x*s,L.y),vP),1.); }`,
  });
}

export function boardMat() {
  return mat({
    uniforms: { uT: { value: null } }, side: THREE.DoubleSide, vertexShader: VS,
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vI; uniform sampler2D uT;
void main(){ vec4 t=texture(uT,vU); if(t.a<.5) discard; t.rgb/=t.a; vec3 n=normalize(vN),v=normalize(uCam-vP); bool back=dot(n,v)<0.; if(back){ n=-n; t.rgb=vec3(.60); } vec3 L=groundL(vP.xz,1.); vec3 c=t.rgb*t.rgb*.85; outColor=vec4(haze(shade(c,n,v,.55,0.,L.x*castShadow(vP,n),L.y)+c*(back?0.:1.)*(uBoard+signShine(vI.x,v)),vP),1.); }`,
  });
}

// the smallest rectangle around a house plan, and how much of it the house fills
function boxOf(p) {
  let best = null, area = 0; const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .8) continue; const x = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const q of p) { const u = q[0] * x + q[1] * z, v = -q[0] * z + q[1] * x; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, x, z, u0, u1, v0, v1 }; }
  if (!best) return null; best.fill = Math.abs(area) / 2 / best.A; best.area = Math.abs(area) / 2; if (best.u1 - best.u0 < best.v1 - best.v0) { const { x, z, u0, u1, v0, v1 } = best; Object.assign(best, { x: -z, z: x, u0: v0, u1: v1, v0: -u1, v1: -u0 }); } return best;
}

// which side of a house in town has a shop: one that looks onto a street
const shopAt = (a, b, out, kind, street) => { const W = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!street || W < 4.6 || kind === 2 || kind === 7 || rnd(a[0], b[1]) > (kind === 4 ? .95 : kind === 5 ? .6 : .34)) return false; const nx = (b[1] - a[1]) / W * out, nz = -(b[0] - a[0]) / W * out, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; return street(x + nx * 4.5, z + nz * 4.5) || street(x + nx * 7.5, z + nz * 7.5); };
// the stone villages of the mountains, where nearly every house is bare stone under a tiled roof: middle, radius, share of stone houses
const STONE = [[-14600, 10880, 420, 1], [-19680, 15060, 520, .6], [-11950, 13980, 600, .45], [-20430, 12850, 260, 1], [-24120, 9350, 1300, 1], [-23600, 7520, 420, 1], [-26230, 13480, 480, .85], [-26620, 13480, 420, .45], [-16227, 5635, 700, .95], [-17111, 6343, 400, .95], [-25780, 8980, 300, 1], [-26780, 10330, 300, 1],
  [-35700, 16060, 560, .9], [-38500, 19780, 420, .95], [-43600, 28250, 520, .4], [4480, 29400, 420, .7], [9250, 26250, 420, .35], [-1200, 34010, 260, .9], [-330, 33900, 140, 1], [-190, 34760, 120, 1]]; // Deià, Llucalcari, Valldemossa old and new, Fornalutx, Biniaraix, Son Marroig, Miramar, Banyalbufar, Estellencs, Andratx, Montuïri, Sant Joan, Randa, Cura, Sant Honorat
const stoneTown = (x, z, r) => STONE.some(([a, b, R, k]) => Math.hypot(x - a, z - b) < R && r < k);
// the name over a shop (the list in shopNames below), and what it sells: `goods` in glsl.js
const sign = (a, b) => Math.floor(rnd(b[0], a[1]) * 16), SELLS = [1, 2, 1, 3, 0, 1, 5, 1, 4, 4, 1, 1, 6, 3, 7, 1];
// part 0: walls and roof, seen from afar; 1: balconies, awnings, steps and shop names, only built close by
function house(M, land, [tag, kind, flat], country, street, names, part, grow, wash) {
  const p = []; for (let i = 0; i < flat.length; i += 2) p.push([flat[i], flat[i + 1]]); const B = boxOf(p); if (!B || B.area < 9) return;
  const big = kind === 2 && B.area >= 700 || kind === 9, old = !big && kind !== 3 && kind !== 6 && stoneTown(p[0][0], p[0][1], rnd(p[0][1], p[0][0])), g = p.map(q => land.height(q[0], q[1])), lo = Math.min(...g), hi = Math.max(...g), y0 = lo - .7, sd = rnd(p[0][0], p[0][1]), white = p[0][0] > 24050 && p[0][1] < -14250, seed = big ? .9 : old ? .67 + sd * .3 : white ? -.35 : kind === 7 ? .7 + sd * .3 : country ? .3 + sd * .62 : sd * .70;
  let H = big ? 8 : tag || (white ? (B.area > 200 ? 4.6 : 3.4) : 0) || (kind === 5 ? (old ? 8 : 12) : kind === 3 ? 6 : B.area < 36 ? 2.7 : B.area < 80 ? 3.2 : sd < (country ? .55 : .3) ? 3.5 : sd < .8 ? 6.2 : country ? 6.2 : 8.8); H = Math.max(2.3, Math.min(old ? 9.6 : 24, H)); const base = lo + Math.min(2.6, (hi - lo) * .75), y1 = base + H;
  if (kind === 1) { if (part) return; // an open roof on posts
    const f = (u, v, y) => [B.x * u - B.z * v, y, B.z * u + B.x * v], t = Math.min(y1, base + 3.6), e = [4, .85, 1, 1]; slab(M, B, t, .22, e); if (B.area > 250) box(M, B, B.u0 + .3, B.u1 - .3, B.v0 + .3, B.v1 - .3, t + .22, t + .27, [10, sd, 1, 1]); // solar panels over a car park
    const n = Math.max(1, Math.round((B.u1 - B.u0) / 7.8)); for (let k = 0; k <= n; k++) for (const v of [B.v0 + .3, B.v1 - .3]) post(M, f(B.u0 + .3 + (B.u1 - B.u0 - .6) * k / n, v, 0), y0, t, .1, e); return;
  }
  const tiled = old && B.fill > .66 && B.v1 - B.v0 < 17 || B.fill > .8 && B.v1 - B.v0 < 15 && kind !== 5 && kind !== 3 && kind !== 6 && !(kind !== 7 && !country && sd > .72);
  const at = (u, v, y) => [B.x * u - B.z * v, y, B.z * u + B.x * v]; let ring = p;
  if (tiled) ring = [at(B.u0, B.v0, 0), at(B.u1, B.v0, 0), at(B.u1, B.v1, 0), at(B.u0, B.v1, 0)].map(q => [q[0], q[2]]);
  const wallTop = tiled ? y1 : y1 + .55, n = ring.length; let turn = 0; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; turn += a[0] * b[1] - b[0] * a[1]; } const out = Math.sign(turn) || 1, shop = ring.map((a, i) => !country && H > 2.6 && shopAt(a, ring[(i + 1) % n], out, kind, street));
  if (part) { if (!kind || kind === 8) dress(M, ring, base, H, seed, sd, land, country, shop, names, grow, street, wash); return; }
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], wallTop, b[1]], [a[0], wallTop, a[1]], [0, y0 - base], [L, y0 - base], [L, wallTop - base], [0, wallTop - base], [kind === 1 || big ? 1 : shop[i] ? .25 + SELLS[sign(a, b)] * .025 : 0, seed, H, L]); }
  if (tiled) {
    const w = (B.v1 - B.v0) / 2, m = (B.v0 + B.v1) / 2, t = .36, rise = w * t, o = .32, e = [2, sd, 0, 0], u0 = B.u0 - o, u1 = B.u1 + o, sl = Math.hypot(1, t), Lu = u1 - u0, dn = o * t;
    M.quad(at(u0, B.v0 - o, y1 - dn + .06), at(u1, B.v0 - o, y1 - dn + .06), at(u1, m, y1 + rise + .06), at(u0, m, y1 + rise + .06), [0, (w + o) * sl], [Lu, (w + o) * sl], [Lu, 0], [0, 0], e); M.quad(at(u1, B.v1 + o, y1 - dn + .06), at(u0, B.v1 + o, y1 - dn + .06), at(u0, m, y1 + rise + .06), at(u1, m, y1 + rise + .06), [0, (w + o) * sl], [Lu, (w + o) * sl], [Lu, 0], [0, 0], e);
    for (const u of [B.u0, B.u1]) M.tri(at(u, B.v0, y1 - .02), at(u, B.v1, y1 - .02), at(u, m, y1 + rise), [0, H], [2 * w, H], [w, H + rise], [1, seed, H + 9, 2 * w]);
    for (const s of [-1, 1]) { const a = at(u0, m + s * (w + o), y1 - dn + .06), b = at(u1, m + s * (w + o), y1 - dn + .06); M.quad(a, b, [b[0], b[1] - .14, b[2]], [a[0], a[1] - .14, a[2]], [0, 0], [Lu, 0], [Lu, .1], [0, .1], e); }
    if (B.area > 70 && sd > .4) { const u = B.u0 + (B.u1 - B.u0) * (.2 + .6 * rnd(B.u0, 3)), v = m + w * .45; box(M, B, u - .35, u + .35, v - .35, v + .35, y1, y1 + rise + .75, [1, seed, 1, 1]); }
  } else {
    const c = ring.map(q => new THREE.Vector2(q[0], q[1])); for (const f of THREE.ShapeUtils.triangulateShape(c, [])) M.tri(...f.map(i => [ring[i][0], y1, ring[i][1]]), ...f.map(i => ring[i]), [3, sd, 0, 0]);
    if (B.area > 120) box(M, B, B.u0 + (B.u1 - B.u0) * .3, B.u0 + (B.u1 - B.u0) * .3 + 2.6, B.v0 + (B.v1 - B.v0) * .4, B.v0 + (B.v1 - B.v0) * .4 + 2.4, y1, y1 + 2.1, [1, seed, 1, 1]);
  }
  if (kind === 2 && B.area < 700) { // a bell wall on the gable of a chapel
    const u = B.u0, m = (B.v0 + B.v1) / 2, y = y1 + (B.v1 - B.v0) * .18; box(M, B, u - .1, u + .5, m - 1.1, m - .45, y, y + 2.2, [1, seed, 9, 1]); box(M, B, u - .1, u + .5, m + .45, m + 1.1, y, y + 2.2, [1, seed, 9, 1]); box(M, B, u - .1, u + .5, m - 1.1, m + 1.1, y + 2.2, y + 2.8, [1, seed, 9, 1]);
  }
}
// balconies over the street, awnings over shop doors and a step at the door, lined up with the windows the walls draw
function dress(M, ring, base, H, seed, sd, land, country, shop, names, grow, street, wash) {
  let area = 0; const n = ring.length; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const out = Math.sign(area) || 1, fl = Math.max(1, Math.floor(H / 2.75 + .15)), fh = H / fl;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], W = Math.hypot(b[0] - a[0], b[1] - a[1]); if (W < 4 || H < 2.4) continue; const x = (b[0] - a[0]) / W, z = (b[1] - a[1]) / W, bays = Math.max(1, Math.floor(W / 3.1)), bw = W / bays, F = { x, z }, u0 = a[0] * x + a[1] * z, v0 = -a[0] * z + a[1] * x, o = -out, P = (u, v, y) => [x * (u0 + u) - z * (v0 + v * o), y, z * (u0 + u) + x * (v0 + v * o)];
    const door = (Math.floor(bays * ((seed * 13 % 1 + 1) % 1)) + .5) * bw, g = P(door, .5, 0), gy = land.height(g[0], g[2]); if (gy < base + .6) { const top = Math.max(base + .02, gy + .05), v = [v0, v0 + .75 * o]; if (top - gy < 1.2) { const k = Math.max(1, Math.ceil((top - gy) / .19)), side = door > W / 2 ? -1 : 1; for (let j = 0; j < k; j++) { const u = [door - .75 * side, door + side * (.75 + j * .29)]; box(M, F, u0 + Math.min(...u), u0 + Math.max(...u), Math.min(...v), Math.max(...v), gy - .6, top - j * (top - gy) / k, [5, .9, 1, 1]); } } }
    // flowers: pots beside some doors, and against some walls a climber that has had years to grow
    if (grow) { const rot = -Math.atan2(z, x), r = k => rnd(a[0] + k * 1.7, b[1] - k * 2.3); if (!shop[i] && gy < base + .6 && r(1) < .5) for (const s of [-1, 1]) { if (r(2 + s) > .7) continue; const p = P(door + s * (1.05 + .2 * r(4)), .34, 0), y = land.height(p[0], p[2]); if (y > base + .5 || y < base - .7 || !grow.open(p[0], p[2])) continue; grow('pot', p[0], y - .02, p[2], .95 + .4 * r(6 + s), rot, r(8 + s)); }
      if (H > 2.8 && W > 5 && r(11) < (country ? .30 : .16)) { const u = door > W / 2 ? 1.3 + r(12) * .5 : W - 1.3 - r(12) * .5, p = P(u, .42, 0), y = land.height(p[0], p[2]); if (y < base + .8 && y > base - 1 && [-1, 0, 1].every(j => [.75, 2.4].every(v => { const q = P(u + j, v, 0); return grow.open(q[0], q[2]); })) && !street?.(...((q) => [q[0], q[2]])(P(u, 1.2, 0)))) grow('climb', p[0], y - .05, p[2], Math.min(1.25, H / 3.1) * (.8 + .3 * r(13)), rot, r(14)); } }
    if (shop[i]) { // the name over the shop
      const y = base + 2.42, w = Math.min(3.4, W * .7), h = .5, m = W / 2, k = sign(a, b), u = k % 4 / 4, v = (k >> 2) / 4, l = o; const q = [P(m - w / 2, .06, y), P(m + w / 2, .06, y), P(m + w / 2, .06, y + h), P(m - w / 2, .06, y + h)], T = l < 0 ? [[u + .25, v + .25], [u, v + .25], [u, v], [u + .25, v]] : [[u, v + .25], [u + .25, v + .25], [u + .25, v], [u, v]]; names.quad(q[1], q[0], q[3], q[2], T[1], T[0], T[3], T[2], [0, 0, 0, 0]);
    }
    if (!country && (shop[i] ? rnd(a[0], b[1]) < .2 : rnd(a[0], b[1]) > .9)) { const y = base + (shop[i] ? 2.4 : 2.72), k = shop[i] ? Math.min(4.2, W / 2 - .3) : 1.5, door = shop[i] ? W / 2 : Math.max(1.6, Math.min(W - 1.6, W / 2)), e = [7, sd, 0, 0]; M.quad(P(door - k, .02, y), P(door + k, .02, y), P(door + k, 1.25, y - .55), P(door - k, 1.25, y - .55), [0, 0], [2 * k, 0], [2 * k, 1.4], [0, 1.4], e); M.quad(P(door - k, 1.25, y - .55), P(door + k, 1.25, y - .55), P(door + k, 1.25, y - .77), P(door - k, 1.25, y - .77), [0, 0], [2 * k, 0], [2 * k, .2], [0, .2], e); }
    if (seed >= .66 && country) continue; for (let f = 1; f < fl; f++) for (let c = 0; c < bays; c++) { const m = (c + .5) * bw, dry = wash ? rnd(b[0] + f * 11, a[1] - c * 5) : 1, R = e => rnd(a[0] + c * 13 + e * 1.9, b[1] + f * 17 - e * 2.7); if (rnd(a[0] + c * 3, a[1] + f * 7) > (country ? .14 : .42)) {
      // a line under a window that does not reach the floor, on two irons
      const st = ((seed * 29.7) % 1 + 1) % 1, y = base + f * fh + fh * .52 - .98, w = Math.min(1.15, bw / 2 - .15); if (dry < (country ? .05 : .15) && (st < .40 || st >= .74) && fh > 2.6 && grow?.open(...(q => [q[0], q[2]])(P(m, .9, 0)))) { for (const s of [-w, w]) box(M, F, u0 + m + s - .012, u0 + m + s + .012, Math.min(v0, v0 + .46 * o), Math.max(v0, v0 + .46 * o), y - .012, y + .012, [4, .45, 1, 1]); hang(wash, P, m - w, m + w, .42, y, .72, R, wash.low); } continue; }
      const y = base + f * fh + .22, d = .85, k = Math.min(1.05, bw / 2 - .1), h = .98, v = [v0, v0 + d * o], pots = grow && rnd(a[1] + c, f * 5 + b[0]) < .32; if (!pots && dry < .42) hang(wash, P, m - k, m + k, d + .05, y + h - .05, 1, R, wash.low); if (pots) for (const s of [-.55, .1, .6]) { const p = P(m + s * k, d - .22, y); if (!grow.open(p[0], p[2])) break; grow('pot', p[0], y, p[2], .75, 0, rnd(p[0], p[2])); } box(M, F, u0 + m - k, u0 + m + k, Math.min(...v), Math.max(...v), y - .14, y, [1, .2, 99, 1]);
      const e = [6, 0, h, 0]; M.quad(P(m - k, d - .03, y), P(m + k, d - .03, y), P(m + k, d - .03, y + h), P(m - k, d - .03, y + h), [0, 0], [2 * k, 0], [2 * k, h], [0, h], e); for (const s of [-k, k]) M.quad(P(m + s, 0, y), P(m + s, d - .03, y), P(m + s, d - .03, y + h), P(m + s, 0, y + h), [0, 0], [d, 0], [d, h], [0, h], e); }
  }
}
export function box(M, B, u0, u1, v0, v1, y0, y1, e) {
  const at = (u, v, y) => [B.x * u - B.z * v, y, B.z * u + B.x * v], c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); M.quad(at(...a, y0), at(...b, y0), at(...b, y1), at(...a, y1), [0, 0], [L, 0], [L, y1 - y0], [0, y1 - y0], e); }
  M.quad(...c.map(q => at(...q, y1)), ...c, e); M.quad(...c.map(q => at(...q, y0)), ...c, e);
}
const slab = (M, B, y, t, e) => box(M, B, B.u0, B.u1, B.v0, B.v1, y, y + t, e);
export function post(M, p, y0, y1, r, e) { box(M, { x: 1, z: 0 }, p[0] - r, p[0] + r, p[2] - r, p[2] + r, y0, y1, e); }

// Where side roads come out: there the road has no edge line and no verge on that side. route.open holds two entries for
// every point of the ride, left and right; road.js reads them when it draws a stretch. route.turnings marks the points near
// a road of our own, onto which a rider may turn
function mouths(route, roads) {
  const open = route.open = new Uint8Array(route.n * 2), turn = route.turnings = new Uint8Array(route.n), S = 16, key = (x, z) => Math.floor(x / S) * 65536 + Math.floor(z / S), wide = new Set(), at = new Map();
  route.p.forEach((p, i) => { const k = key(p[0], p[2]); if (!at.has(k)) { at.set(k, []); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) wide.add(key(p[0] + u * S, p[2] + v * S)); } at.get(k).push(i); });
  const near = (x, z, fx, fz, hw, ours) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) for (const i of at.get(key(x + u * S, z + v * S)) || []) { const p = route.p[i], f = route.f[i]; if (Math.abs(f[0] * fx + f[1] * fz) > (ours ? .88 : .975)) continue; const c = Math.hypot(p[0] - x, p[2] - z); for (const d of [-1, 1]) if (!open[i * 2 + (d > 0 ? 1 : 0)] && c > 1.5 && ((x - p[0]) * -f[1] + (z - p[2]) * f[0]) * d > 0 && Math.hypot(p[0] - f[1] * 3.7 * d - x, p[2] + f[0] * 3.7 * d - z) < Math.min(hw, 3) + (ours ? 2.5 : .5)) { open[i * 2 + (d > 0 ? 1 : 0)] = 1; if (ours) turn.fill(1, Math.max(0, i - 7), i + 8); } } };
  for (const l of roads) { const hw = l[1], c = l[2]; if (hw < 1.7) continue; for (let i = 0; i < c.length - 2; i += 2) { const dx = c[i + 2] - c[i], dz = c[i + 3] - c[i + 1], L = Math.hypot(dx, dz), n = Math.ceil(L / 12); for (let k = 0; k < n; k++) { const m = (k + .5) / n; if (!wide.has(key(c[i] + dx * m, c[i + 1] + dz * m))) continue; for (let t = k / n; t < (k + 1) / n; t += .8 / L) near(c[i] + dx * t, c[i + 1] + dz * t, dx / L, dz / L, hw, l[3]); } } }
}

export function makePlaces(world, data, stone, streetData, signs = makeSigns) {
  const { scene, stream, land, route, tex } = world, hm = houseMat(tex), sm = sideMat(tex), bm = boardMat();
  const solid = new THREE.Group(), flat = new THREE.Group(); solid.userData.cast = true; scene.add(solid, flat);
  const tiles = new Map(), tile = (x, z) => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = i + '_' + j; let t = tiles.get(k); if (!t) tiles.set(k, t = { x: (i + .5) * TILE, z: (j + .5) * TILE, b: [], r: [], w: [] }); return t; };
  // a road the riders are on is drawn by road.js; the others are side roads, each with its own number
  const ridden = l => { const c = l[2], i = c.length >> 2 << 1; return route.parts.some(q => q.id === l[3]) && route.p.some(p => Math.hypot(p[0] - c[i], p[2] - c[i + 1]) < 3) || l[3] && world.paved.near([c[i], null, c[i + 1]], 3) < 3; }; // a stretch of one of our own roads that this ride uses
  mouths(route, data.r.concat(data.old?.r || [])); const joins = openRoad(world, route, data.j);
  // own: our roads that nobody rides yet. When a rider turns onto one, what lies on it is made again without it (roads: 1)
  const own = new Set(), taken = (id, x, z) => own.has(id) && world.paved.near([x, null, z], 3) < 3;
  const lined = []; // the side roads that have lines on them
  data.r = data.r.filter(l => !l[3] || !ridden(l)).map((l, i) => { if (l[3]) own.add(i); lined.push(l[3] ? LINES[l[3]]?.centre ? 1 : 0 : l[0] < 3 && l[1] >= 2.9 && !l[4] ? 1 : 0); return [l[0], l[1], i, l[2]]; });
  for (const b of data.b) tile(b[2][0], b[2][1]).b.push(b);
  // long lines are cut where they cross into another tile
  const cut = (list, key) => { for (const l of list) { const c = l[l.length - 1]; let run = [c[0], c[1]], t = tile(c[0], c[1]); for (let i = 2; i < c.length; i += 2) { const n = Math.ceil(Math.hypot(c[i] - c[i - 2], c[i + 1] - c[i - 1]) / 120), x0 = c[i - 2], z0 = c[i - 1]; for (let k = 1; k <= n; k++) { const x = x0 + (c[i] - x0) * k / n, z = z0 + (c[i + 1] - z0) * k / n, u = tile(x, z); run.push(x, z); if (u !== t) { t[key].push([...l.slice(0, -1), run]); run = [x, z]; t = u; } } } if (run.length > 2) t[key].push([...l.slice(0, -1), run]); } };
  cut(data.r, 'r'); cut(data.w, 'w');
  // is there a side road here?
  const sg = new Map(), sk = (x, z) => Math.floor(x / 4) * 65536 + Math.floor(z / 4); data.near = (x, z) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (sg.has(sk(x + u * 4, z + v * 4))) return true; return false; };
  // how far the edge of the nearest side road is, up to 8 m or so; plants.js asks
  { let cells = null; const C = 8, was = world.sideGap, gap = (x, z) => { if (!cells) { cells = new Map(); for (const [cl, hw, c] of [...data.r.map(l => [l[0], l[1], l[3]]), ...(data.old?.r || []).map(l => [l[0], l[1], l[2]])]) if (cl < 9) for (let i = 0; i < c.length - 2; i += 2) { const q = [c[i], c[i + 1], c[i + 2] - c[i], c[i + 3] - c[i + 1], hw], m = C + hw; for (let a = Math.floor((Math.min(c[i], c[i + 2]) - m) / C); a <= (Math.max(c[i], c[i + 2]) + m) / C; a++) for (let b = Math.floor((Math.min(c[i + 1], c[i + 3]) - m) / C); b <= (Math.max(c[i + 1], c[i + 3]) + m) / C; b++) { const k = a * 65536 + b; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); } } }
      let d = C; for (const [X, Z, u, v, hw] of cells.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) || []) { const t = Math.max(0, Math.min(1, ((x - X) * u + (z - Z) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(X + u * t - x, Z + v * t - z) - hw); } return d; };
    world.sideGap = was ? (x, z) => Math.min(was(x, z), gap(x, z)) : gap; }
  const other = (x, z, id) => { const k = sg.get(sk(x, z)); return k !== undefined && k !== id; }; // a different street here?
  const walk = function* (c, gap) { let left = 0; for (let i = 0; i < c.length - 2; i += 2) { const dx = c[i + 2] - c[i], dz = c[i + 3] - c[i + 1], l = Math.hypot(dx, dz); if (l < .01) continue; const n = Math.max(1, Math.round(l / gap)); for (let k = 0; k < n; k++) yield [c[i] + dx * k / n, c[i + 1] + dz * k / n, dx / l, dz / l, left + l * k / n]; left += l; if (i + 4 >= c.length) yield [c[i + 2], c[i + 3], dx / l, dz / l, left]; } };
  const rg = new Set(); for (const p of route.p) rg.add(sk(p[0], p[2])); const street0 = (x, z) => { if (data.near(x, z)) return true; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (rg.has(sk(x + u * 4, z + v * 4))) return true; return false; };
  let nm = null; const shopNames = () => { if (nm) return nm; const c = document.createElement('canvas'); c.width = 2048; c.height = 384; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; const L = [['CAFÈ', '#20382c', '#f1e6c9'], ['FORN', '#6d2f1a', '#f6e8cf'], ['RESTAURANT', '#f3efe4', '#1f3a5a'], ['FARMÀCIA', '#f4f6f4', '#0a7a3c'], ['SUPERMERCAT', '#b3231d', '#ffffff'], ['GELATERIA', '#f6d9dc', '#8c2743'], ['BICICLETES', '#15181c', '#e9c33b'], ['PIZZERIA', '#1e4d2b', '#ffffff'], ['SOUVENIRS', '#1d6f8f', '#ffffff'], ['LLIBRERIA', '#3c2a1c', '#e8d9b0'], ['BAR', '#7a1420', '#f4e7c8'], ['HOTEL', '#f1ead8', '#4a3a22'], ['FRUITERIA', '#3f7a2a', '#fdf6d8'], ['PERRUQUERIA', '#e9e6e0', '#2a2a2e'], ['PEIXATERIA', '#0f4c81', '#ffffff'], ['TAPES I VINS', '#4b1d2a', '#ecd9ae']]; L.forEach(([t, bg, fg], i) => { const X = i % 4 * 512, Y = (i >> 2) * 96; x.fillStyle = bg; x.fillRect(X, Y, 512, 96); x.strokeStyle = fg; x.globalAlpha = .5; x.lineWidth = 3; x.strokeRect(X + 8, Y + 8, 496, 80); x.globalAlpha = 1; x.fillStyle = fg; let px = 62; do { x.font = `600 ${px}px ${i % 3 ? 'Oswald, "Arial Narrow", Arial, sans-serif' : 'Georgia, serif'}`; px -= 2; } while (x.measureText(t).width > 450); x.fillText(t, X + 256, Y + 51); }); const T = new THREE.CanvasTexture(c); T.flipY = false; T.anisotropy = 4; T.generateMipmaps = true; nm = boardMat(); nm.uniforms.uT.value = T; return nm; };
  // plants that belong to a house are handed to plants.js when the house is built close by
  const potted = world.potted ||= { climb: new Map(), pot: new Map(), cypress: new Map(), had: new Set() }, grow = (kind, x, y, z, s, rot, r) => { const id = kind + x.toFixed(1) + ',' + y.toFixed(1) + ',' + z.toFixed(1); if (potted.had.has(id)) return; potted.had.add(id); const k = Math.floor(x / 32) * 65536 + Math.floor(z / 32), m = potted[kind]; if (!m.has(k)) m.set(k, []); m.get(k).push(x, y, z, s, rot, r, 0, r * 7.7 % 1); for (const L of world.plants?.layers || []) if (L.at === kind) L.cells.delete(k); };
  // is there no house at this point? A house with a tiled roof stands on the rectangle around its plan (house, above)
  const plots = new Map(), in_ = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }; for (const [, , f] of [...data.b, ...data.old?.b || []]) { const k = Math.floor(f[0] / 64) * 65536 + Math.floor(f[1] / 64); if (!plots.has(k)) plots.set(k, []); plots.get(k).push({ f }); }
  grow.open = (x, z) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) for (const h of plots.get((Math.floor(x / 64) + u) * 65536 + Math.floor(z / 64) + v) || []) { if (!h.p) { h.p = []; for (let i = 0; i < h.f.length; i += 2) h.p.push([h.f[i], h.f[i + 1]]); h.B = boxOf(h.p); } const B = h.B, a = B && x * B.x + z * B.z, b = B && -x * B.z + z * B.x; if (in_(h.p, x, z) || B && B.fill > .66 && a > B.u0 && a < B.u1 && b > B.v0 && b < B.v1) return false; } return true; };
  world.house = (x, z) => !grow.open(x, z); // cats.js looks for walls
  for (const t of tiles.values()) {
    const country = t.b.length < 26;
    if (t.b.length) { const S = country ? null : street0;
      stream.add({ x: t.x, z: t.z, r: 1650, ground: 1, into: solid, *make() { const M = new Mesher(4); let n = 0; for (const b of t.b) { house(M, land, b, country, S, null, 0); if (++n % 4 === 0) yield; } yield; return M.empty ? null : new THREE.Mesh(M.geo(), hm); } });
      const near = new Map(); for (const b of t.b) { const k = Math.floor(b[2][0] / 144) + '_' + Math.floor(b[2][1] / 144); if (!near.has(k)) near.set(k, []); near.get(k).push(b); }
      for (const [k, l] of near) { const [i, j] = k.split('_').map(Number); stream.add({ x: (i + .5) * 144, z: (j + .5) * 144, r: world.q.level > 1 ? 400 : 270, ground: 1, into: solid, *make() { const M = new Mesher(4), N = new Mesher(4), C = new Mesher(4); C.low = world.q.level === 0; const way = route.p.filter((p, e) => e % 8 === 0 && Math.hypot(p[0] - (i + .5) * 144, p[2] - (j + .5) * 144) < 160), see = C.low ? 32 : 60, by = b => way.some(p => Math.hypot(p[0] - b[2][0], p[2] - b[2][1]) < see); let n = 0; for (const b of l) { house(M, land, b, country, S, N, 1, grow, by(b) ? C : null); // washing only where a rider may see it
        if (++n % 3 === 0) yield; } if (M.empty && N.empty) return null; const G = new THREE.Group(); if (!M.empty) G.add(new THREE.Mesh(M.geo(), hm)); yield; if (!N.empty) G.add(new THREE.Mesh(N.geo(), shopNames())); if (!C.empty) G.add(new THREE.Mesh(C.geo(), clothMat())); return G; } }); } }
    if (t.r.length) stream.add({ x: t.x, z: t.z, r: 900, ground: 1, roads: t.r.some(l => own.has(l[2])), into: flat, *make() {
      const P = [], T = [], E = [], I = []; for (const [cl, hw, id, c] of t.r) { let prev = -1, m = 0; const e = [cl === 7 ? 1 : 0, 0, hw, 0], pts = [...walk(c, 3)]; for (let q = 0; q < pts.length; q++) { const [x, z, , , s] = pts[q]; if (taken(id, x, z)) { prev = -1; continue; } const a = pts[Math.max(0, q - 1)], b = pts[Math.min(pts.length - 1, q + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, k = P.length / 3; if (cl < 7) { const o = world.junctions.paint(x, z, fx, fz, hw); e[3] = (lined[id] ? country ? o & 7 : o & 1 : 0) | o & 24; } for (let v = -2; v <= 2; v++) { const X = x - fz * hw * v / 2, Z = z + fx * hw * v / 2; P.push(X, land.height(X, Z) + .06, Z); T.push(hw * v / 2, s); E.push(...e); } if (prev >= 0) for (let v = 0; v < 4; v++) I.push(prev + v, prev + v + 1, k + v, prev + v + 1, k + v + 1, k + v); prev = k; if (++m % 60 === 0) yield; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(E, 4)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, sm); o.renderOrder = .5; return o; } });
    if (t.w.length) stream.add({ x: t.x, z: t.z, r: 700, ground: 1, into: solid, *make() { // dry-stone walls round the fields
      const M = new Mesher(); let m = 0; for (const [k, c] of t.w) { if (k > 1) continue; let a = null; for (const p of walk(c, 4)) { const y = land.height(p[0], p[1]); if (a) { const h = k ? 1.25 : .95, w = .27, L = p[4] - a[4], q = (r, sd, up) => [r[0] - r[3] * w * sd, r[5] + up, r[1] + r[2] * w * sd], b = [...p, y]; b[2] = a[2] = p[2]; b[3] = a[3] = p[3]; for (const sd of [-1, 1]) M.quad(q(a, sd, -.9), q(b, sd, -.9), q(b, sd, h), q(a, sd, h), [a[4], 0], [a[4] + L, 0], [a[4] + L, h + .9], [a[4], h + .9]); M.quad(q(a, -1, h), q(b, -1, h), q(b, 1, h), q(a, 1, h), [a[4], 0], [a[4] + L, 0], [a[4] + L, .5], [a[4], .5]); } a = p[4] === 0 && a ? null : [...p, y]; if (++m % 40 === 0) yield; } } return M.empty ? null : new THREE.Mesh(M.geo(), stone); } });
  }

  for (const [cl, , id, c] of data.r) if (cl < 8) for (const p of walk(c, 3)) { const k = sk(p[0], p[1]); sg.set(k, sg.has(k) && sg.get(k) !== id ? -1 : id); }

  (data.old?.r || []).forEach((l, i) => { if (l[0] < 8 && !(l[3] && ridden(l))) for (const p of walk(l[2], 3)) { const k = sk(p[0], p[1]); sg.set(k, sg.has(k) && sg.get(k) !== -2 - i ? -1 : -2 - i); } }); // those that stand there already

  // cars parked along the streets of the towns
  const clear = (x, z, id) => { for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const k = sk(x + u * 4, z + v * 4); if (rg.has(k) || sg.has(k) && sg.get(k) !== id) return false; } return true; };
  for (const t of tiles.values()) if (t.b.length >= 26 && t.r.length) stream.add({ x: t.x, z: t.z, r: 620, ground: 1, roads: t.r.some(l => own.has(l[2])), into: solid, *make() {
    const M = new Mesher(4); let n = 0; for (const [cl, hw, id, c] of t.r) { if (cl < 2 || cl > 6 || hw < 2) continue; for (const [x, z, fx, fz] of walk(c, 7)) { const r = rnd(x, z); if (r > .3) continue; const s = rnd(z, x) < .8 ? 1 : -1, X = x - fz * (hw - .55) * s, Z = z + fx * (hw - .55) * s; if (!clear(x, z, id) || taken(id, x, z)) continue; const a = land.height(X - fx * 1.3, Z - fz * 1.3), b = land.height(X + fx * 1.3, Z + fz * 1.3); car(M, X, Z, fx * s, fz * s, (a + b) / 2 + .06, (b - a) / 2.6 * s, r / .3); if (++n % 2 === 0) yield; } }
    return M.empty ? null : new THREE.Mesh(M.geo(), hm); } });

  const fresh = s => s === null || route.again(s) ? null : s; // where something is still to be built, or null where it stands already
  // pavements where houses stand close to the road
  const town = new Uint8Array(route.n); { const g = new Map(); for (const b of data.b.concat(data.old?.b || [])) { const k = Math.floor(b[2][0] / 40) + '_' + Math.floor(b[2][1] / 40); g.set(k, (g.get(k) || 0) + 1); } for (let i = 0; i < route.n; i += 10) { const p = route.p[i], a = Math.floor(p[0] / 40), b = Math.floor(p[2] / 40); let n = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) n += g.get((a + u) + '_' + (b + v)) || 0; if (n >= 7 && !route.again(i * route.step) && !route.wild(i * route.step)) town.fill(1, Math.max(0, i - 20), i + 30); } } route.town = town; const walks = world.walks ||= new Map(); // where people can walk (life.js)
  for (let a = 0; a < route.n - 1; a += 46) { if (!town.subarray(a, a + 46).some(v => v)) continue; const c = route.p[Math.min(route.n - 1, a + 23)]; stream.add({ x: c[0], z: c[2], r: 520, ground: 1, roads: route.turnings.subarray(Math.max(0, a - 4), a + 50).some(v => v), into: flat, *make() {
    const M = new Mesher(4), o = {}, lines = [], e = [5, .5, 1, 1], q = (i, x, y) => { const p = route.p[i], f = route.f[i]; return [p[0] - f[1] * x, p[1] + y, p[2] + f[0] * x]; }, open = (i, sd) => { const p = q(i, sd * 5.2, 0); const far = q(i, sd * 8, 0); return !data.near(far[0], far[2]) && !world.junctions.on(p[0], p[2]) && !kit.track(...[0, 2].map(k => q(i, sd * 4, 0)[k])) && !(route.turnings[i] && [3.1, 4.9].some(x => { const p = q(i, sd * x, 0); return world.paved.near([p[0], null, p[2]], 3) < 2.95; })); }; // nor where a rider turned off
    // where the ground stands above the street, a stone wall holds it back and the pavement is narrower
    const bank = (i, sd) => { let up = 0; for (const x of [5.4, 6.6, 7.8]) { const p = q(i, sd * x, 0); up = Math.max(up, land.height(p[0], p[2]) - p[1]); } let end = 0; while (end < 9 && town[i - end] && town[i + end]) end++; return up > .55 ? Math.min(2.7, up + .12, end * .32) : 0; }, MARES = [1, .9, 99, 99];
    for (const sd of [-1, 1]) for (let i = a; i < Math.min(route.n - 1, a + 46); i++) { if (!town[i] || route.round(i * route.step, 3) || !open(i, sd) || !open(i + 1, sd)) continue; const k = sd * 2.93, h0 = bank(i, sd), h1 = bank(i + 1, sd), rail = route.railSide(i * route.step) === sd, wall = !rail && h0 && h1, w = sd * (wall || rail ? 3.95 : 5.05), s = i * 2; if (!wall && !rail) { const l = lines[lines.length - 1], n = q(i + 1, sd * 3.95, .165); if (l && l.i === i && l.sd === sd) { l.i++; l.push(n); } else lines.push(Object.assign([q(i, sd * 3.95, .165), n], { i: i + 1, sd })); } if (wall) { const t = sd * 4.45; M.quad(q(i, w, -.2), q(i + 1, w, -.2), q(i + 1, w, h1), q(i, w, h0), [s, 0], [s + 2, 0], [s + 2, h1 + .2], [s, h0 + .2], MARES); M.quad(q(i, w, h0), q(i + 1, w, h1), q(i + 1, t, h1), q(i, t, h0), [s, 0], [s + 2, 0], [s + 2, .5], [s, .5], MARES); } M.quad(q(i, k, .14), q(i + 1, k, .14), q(i + 1, w, .17), q(i, w, .17), [s, 0], [s + 2, 0], [s + 2, 1.9], [s, 1.9], e); M.quad(q(i, k, -.1), q(i + 1, k, -.1), q(i + 1, k, .14), q(i, k, .14), [s, 0], [s + 2, 0], [s + 2, .1], [s, .1], [5, .9, 1, 1]); M.quad(q(i, w, -.5), q(i + 1, w, -.5), q(i + 1, w, .17), q(i, w, .17), [s, 0], [s + 2, 0], [s + 2, .1], [s, .1], [5, .9, 1, 1]); }
    lines.main = 1; walks.set('r' + c[0] + ',' + c[2], lines); yield; return M.empty ? null : new THREE.Mesh(M.geo(), hm); } }); }

  // and a few pulled in beside the road at the places people stop, where the ground is level enough
  for (const [id, a, side] of [['calobra', 26380, 1], ['calobra', 32338, 1], ['calobra', 37700, -1], ['calobra', 47700, -1], ['calobra', 1200, 1], ['formentor', 8560, -1]]) { const m = fresh(route.on(id, a)); if (m === null) continue; const c = route.at(m, {}); stream.add({ x: c.x, z: c.z, r: 420, ground: 1, into: solid, *make() {
    const M = new Mesher(4), q = {}; for (let k = -4; k <= 4; k++) { const s = m + k * 6.1, r = rnd(a + k * 13, side); if (r > .40 || s < 10 || s > route.length - 10) continue; route.at(s, q); const e = 5.4 + r * .7, X = q.x - q.fz * e * side, Z = q.z + q.fx * e * side, h = (u, v) => land.height(X + q.fx * u - q.fz * v, Z + q.fz * u + q.fx * v), y = [h(-1.3, -.8), h(1.3, -.8), h(-1.3, .8), h(1.3, .8)], lo = Math.min(...y), hi = Math.max(...y); if (hi - lo > .5 || Math.abs(hi - q.y) > 1 || data.near(X, Z)) continue; const d = r > .2 ? 1 : -1; car(M, X, Z, q.fx * d, q.fz * d, (y[0] + y[1] + y[2] + y[3]) / 4, (y[1] + y[3] - y[0] - y[2]) / 5.2 * d, r / .40); yield; }
    return M.empty ? null : new THREE.Mesh(M.geo(), hm); } }); }

  // ---- signs and landmarks
  const at = (s, x = 0, y = 0) => { const q = route.at(s, {}); return [q.x - q.fz * x, q.y + y, q.z + q.fx * x]; };
  const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t; };
  const fit = (x, text, px, w, weight = 700) => { do { x.font = `${weight} ${px}px Oswald, "Arial Narrow", Arial, sans-serif`; px -= 2; } while (x.measureText(text).width > w && px > 10); };
  const near = (s, r, make, ground = 0) => { const p = at(s); stream.add({ x: p[0], z: p[2], r, ground, into: solid, make }); };
  const face = (M, a, b, c, d) => M.quad(a, b, c, d, [0, 1], [1, 1], [1, 0], [0, 0], [0, 0, 0, 0]);
  const board = (M, t) => { const m = bm.clone(); Object.assign(m.uniforms, bm.uniforms, { uT: { value: t } }); const o = new THREE.Mesh(M.geo(), m); o.userData.own = [t, m]; return o; };
  // a panel across or beside the road, readable by riders going in direction dir
  const panel = (s, x0, x1, y0, y1, dir) => { const M = new Mesher(4), a = [at(s, x0 * dir, y0), at(s, x1 * dir, y0), at(s, x1 * dir, y1), at(s, x0 * dir, y1)], q = route.at(s, {}), o = [-q.fx * .06 * dir, 0, -q.fz * .06 * dir]; face(M, ...a.map(p => [p[0] + o[0], p[1], p[2] + o[2]])); return M; };

  // where each climb starts and ends: a dotted white line across the road (the signs beside it are in signs.js)
  const line = s => { const M = new Mesher(4), y = x => .098 - Math.abs(x) * .012; for (let x0 = -2.44; x0 < 2.4; x0 += .78) { const x1 = x0 + .42; M.quad(at(s - .21, x0, y(x0)), at(s - .21, x1, y(x1)), at(s + .21, x1, y(x1)), at(s + .21, x0, y(x0)), [0, 0], [1, 0], [1, 1], [0, 1], [4, .05, 1, 1]); } return M; };
  for (const s of new Set(route.climbs.flatMap(c => [c.a, c.b]).filter(s => fresh(s) !== null))) near(s, 300, function* () { return new THREE.Mesh(line(s).geo(), hm); });
  for (const t of route.towns) near(t.s, 420, function* () { // white place-name boards, black edge
    const G = new THREE.Group(), d = t.side, e = route.railSide(t.s) === d ? 3.3 : 0, M = new Mesher(4), p0 = at(t.s, (4.5 + e) * d), p1 = at(t.s, (6.3 + e) * d); for (const p of [p0, p1]) post(M, p, land.height(p[0], p[2]) - .4, p[1] + 2.3, .035, [4, .85, 1, 1]); G.add(new THREE.Mesh(M.geo(), hm)); yield;
    G.add(board(panel(t.s, 4.3 + e, 6.5 + e, 1.55, 2.3, d), picture(512, 176, (x, w, h) => { x.fillStyle = '#111'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f3ee'; x.fillRect(8, 8, w - 16, h - 16); x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, t.name, 92, w - 60); x.fillText(t.name, w / 2, h / 2 + 4); }))); return G;
  }, 1);
  // kilometre stones
  const km = (s, name, n, cap) => near(s, 230, function* () { const G = new THREE.Group(); for (const d of [1, -1]) G.add(board(panel(s, 3.35, 3.85, -.1, .72, d), picture(96, 160, (x, w, h) => { x.fillStyle = cap; x.beginPath(); x.moveTo(0, h); x.lineTo(0, 40); x.arc(w / 2, 48, w / 2, Math.PI, 0); x.lineTo(w, h); x.fill(); x.fillStyle = '#f2f0ea'; x.fillRect(0, 62, w, h - 62); x.fillStyle = '#16181a'; x.textAlign = 'center'; x.font = '700 27px Arial'; x.fillText(name, w / 2, 48); x.font = '700 52px Arial'; x.fillText(n, w / 2, 122); }))); return G; }, 1);
  for (const k of route.stones) if (!route.tunnelAt(k.s, 6)) km(k.s, k.road, k.n, k.cap);

  const arcs = fresh(route.on('calobra', 35069)), garage = world.had.has('garage') ? null : route.on('calobra', 26450) ?? route.on('inca', 90); if (garage !== null) world.had.add('garage');
  // The gap in the rock on the way down to Sa Calobra
  for (const g of route.gaps) if (fresh(g) !== null) near(g, 1000, () => makeGap((u, x) => at(g + u, x), land, tex), 1);

  // Els Arcs: the aqueduct over the road at the turn for Sa Calobra
  if (arcs !== null) near(arcs, 1500, function* () {
    const a = [-9032.3, 1862.8], b = [-9014.7, 1764.6]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), F = { x: (b[0] - a[0]) / L, z: (b[1] - a[1]) / L }, u0 = a[0] * F.x + a[1] * F.z, v0 = -a[0] * F.z + a[1] * F.x, M = new Mesher(4), q = {}, off = s => { route.at(s, q); return Math.abs(-q.x * F.z + q.z * F.x - v0); }; let under = arcs; for (let s = arcs - 60; s <= arcs + 60; s += .5) if (off(s) < off(under)) under = s; route.at(under, q); const ur = q.x * F.x + q.z * F.z - u0, top = q.y + 8.4, w = .85, span = 6.4, pier = 1.35, step = span + pier, e = [1, .9, 99, 99];
    const g = u => land.height(F.x * (u0 + u) - F.z * v0, F.z * (u0 + u) + F.x * v0), P = (u, v, y) => [F.x * (u0 + u) - F.z * (v0 + v), y, F.z * (u0 + u) + F.x * (v0 + v)];
    const first = ur - step / 2 - Math.floor((ur - step / 2) / step) * step - step; for (let c = first; c < L + step; c += step) {
      const m = c + step / 2; if (m < 1 || m > L - 1) continue; const spring = top - 1.2 - span / 2, bot = Math.min(g(c), g(c + step)) - 1; for (const [x0, x1] of [[c, c + pier / 2], [c + step - pier / 2, c + step]]) box(M, F, u0 + x0, u0 + x1, v0 - w, v0 + w, bot, top, e);
      const N = 12; for (let i = 0; i < N; i++) { const A = Math.PI * i / N, B = Math.PI * (i + 1) / N, ua = m - Math.cos(A) * span / 2, ub = m - Math.cos(B) * span / 2, ya = Math.max(spring + Math.sin(A) * span / 2, spring), yb = spring + Math.sin(B) * span / 2; for (const s of [-1, 1]) M.quad(P(ua, s * w, ya), P(ub, s * w, yb), P(ub, s * w, top), P(ua, s * w, top), [ua, ya - bot], [ub, yb - bot], [ub, top - bot], [ua, top - bot], e); M.quad(P(ua, -w, ya), P(ub, -w, yb), P(ub, w, yb), P(ua, w, ya), [0, ua], [0, ub], [2 * w, ub], [2 * w, ua], e); } yield;
    }
    box(M, F, u0, u0 + L, v0 - w - .12, v0 + w + .12, top, top + .75, e); return new THREE.Mesh(M.geo(), hm);
  }, 1);

  // The garage at Coll de sa Batalla: canopy, pumps and price totem on the forecourt beside the Inca road, against the shop
  if (garage !== null) near(garage, 1300, function* () {
    const G = new THREE.Group(), M = new Mesher(4), c = [-3441.6, 2237.4], F = { x: .196, z: .981 }, u = c[0] * F.x + c[1] * F.z, v = -c[0] * F.z + c[1] * F.x, y = land.height(c[0], c[1]) + .05; const at2 = (a, b, h) => [F.x * (u + a) - F.z * (v + b), y + h, F.z * (u + a) + F.x * (v + b)];
    box(M, F, u - 7.5, u + 7.5, v - 2.6, v + 2.6, y + 4.5, y + 4.65, [4, .05, 1, 1]); box(M, F, u - 7.6, u + 7.6, v - 2.7, v + 2.7, y + 4.65, y + 5.35, [4, .15, 1, 1]); box(M, F, u - 7.62, u + 7.62, v - 2.72, v + 2.72, y + 4.52, y + 4.66, [4, .25, 1, 1]);
    for (const a of [-5, 5]) { box(M, F, u + a - .18, u + a + .18, v - .18, v + .18, y - 1, y + 4.6, [4, .05, 1, 1]); box(M, F, u + a - 1.6, u + a + 1.6, v - .6, v + .6, y - 1, y + .16, [4, .95, 1, 1]); for (const b of [-.85, .85]) { box(M, F, u + a + b - .3, u + a + b + .3, v - .28, v + .28, y + .16, y + 1.75, [4, .05, 1, 1]); box(M, F, u + a + b - .31, u + a + b + .31, v - .29, v + .29, y + 1.35, y + 1.76, [4, .15, 1, 1]); } } yield;
    const p = [-3446.6, 2224], g = land.height(...p); box(M, { x: 1, z: 0 }, p[0] - .75, p[0] + .75, p[1] - .14, p[1] + .14, g - .6, g + 5.4, [4, .05, 1, 1]); box(M, { x: 1, z: 0 }, p[0] - .77, p[0] + .77, p[1] - .16, p[1] + .16, g + 4.1, g + 5.42, [4, .15, 1, 1]); G.add(new THREE.Mesh(M.geo(), hm)); yield;
    const name = (bg, w, h) => picture(w, h, x => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, 'REPSOL', h * .8, w * .9, 800); x.fillText('REPSOL', w / 2, h * .54); });
    for (const s of [-1, 1]) { const m = new Mesher(4); face(m, at2(-4.4 * s, 2.74 * s, 4.68), at2(4.4 * s, 2.74 * s, 4.68), at2(4.4 * s, 2.74 * s, 5.32), at2(-4.4 * s, 2.74 * s, 5.32)); for (let i = 0; i < 4; i++) m.T[i * 2] = m.T[i * 2]; G.add(board(m, name('#e4591a', 512, 64))); const e = new Mesher(4); face(e, at2(7.64 * s, 2.2 * s, 4.68), at2(7.64 * s, -2.2 * s, 4.68), at2(7.64 * s, -2.2 * s, 5.32), at2(7.64 * s, 2.2 * s, 5.32)); G.add(board(e, name('#e4591a', 512, 64)));
      const t = new Mesher(4), z = p[1] + .17 * s; face(t, [p[0] - .72 * s, g + 4.4, z], [p[0] + .72 * s, g + 4.4, z], [p[0] + .72 * s, g + 5.1, z], [p[0] - .72 * s, g + 5.1, z]); G.add(board(t, name('#e4591a', 256, 124))); const q = new Mesher(4); face(q, [p[0] - .7 * s, g + 1.6, z], [p[0] + .7 * s, g + 1.6, z], [p[0] + .7 * s, g + 4, z], [p[0] - .7 * s, g + 4, z]); G.add(board(q, picture(128, 220, (x, w, h) => { x.fillStyle = '#f5f4f0'; x.fillRect(0, 0, w, h); ['95', '98', 'Diesel', 'Café'].forEach((k, i) => { x.fillStyle = '#1b2a4a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 30px Arial'; x.fillText(k, w / 2, 30 + i * 54); }); }))); }
    return G;
  }, 1);

  const street = readStreet(route, streetData, world.had), kit = { solid, flat, hm, sm, at, box, post, car, boxOf, rnd, board, picture, near: data.near, taken, own, side: other, town, street, houseMat: vs => houseMat(tex, vs), boardMat: t => { const m = boardMat(); m.uniforms.uT.value = t; return m; } };
  { const cells = world.tracks ||= new Set(), key = (x, z) => Math.floor(x) * 262144 + Math.floor(z); for (const p of [...data.rail || [], ...data.track || []]) for (const q of p) for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) if (u * u + v * v < 8) cells.add(key(q[0] + u, q[2] + v)); kit.track = (x, z) => cells.has(key(x, z)); } // is this on the tram's rails?
  const townKit = makeTown(world, kit, data, tiles, walk); makeJunctions(world, kit, joins, townKit.paint); makePlain(world, kit, data, townKit); for (const [x, z] of data.cypress || []) stream.add({ x, z, r: 1100, ground: 1, into: solid, *make() { grow('cypress', x, land.height(x, z), z, .78 + .4 * rnd(x, z), rnd(z, x) * 6.28, rnd(x, z + 1)); } }); makeCountry(world, kit, data, stone); const { live, rack } = makeStreet(world, kit, street); makeMarkets(world, kit, townKit, grow.open); makeCafes(world, kit, townKit, grow.open, grow, rack); world.marks = paintRoad(route, stream, scene); signs(world, kit, street);
  if (data.lake?.length) makeLakes(world, kit, data.lake); if (data.dome?.length) makeDomes(world, kit, data.dome); if (data.rail?.length || data.track?.length) live.push(makeTram(world, kit, data.rail || [], data.track)); if (data.rock?.length) makeHeadland(world, kit).catch(e => console.warn(e)); // it can come a little later
  return { solid, flat, live };
}
