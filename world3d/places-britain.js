// What people have built around Broughton: brick houses with pantile roofs, farm sheds, stone churches, side roads,
// pavements, garden walls, telegraph poles and power lines. Signs are in signs-britain.js, landmarks in landmarks-britain.js.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT, WET } from './glsl.js';
import { Mesher, drain } from './stream.js';
import { box, post, rnd, boardMat } from './places.js';
import { makeCourse } from './course-britain.js';
import { car } from './cars.js';
import { shape } from './road-britain.js';
import { makeLandmarks } from './landmarks-britain.js';
import { clearVillage, makeVillage, corner, built } from './broughton-village.js';
import { clearStreet, makeStreet, front } from './highstreet-britain.js';
import { makeAdverts } from './adverts-britain.js';
import { byLot } from './lots-britain.js';
import { makeJunctions } from './junctions-britain.js';

const TILE = 576, VS = `in vec4 info; out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; flat out vec4 vI; void main(){ vP=position; vQ=near_(vP); vN=normal; vU=uv; vI=info; gl_Position=projectionMatrix*toEye(vP); }`;

// info: kind, seed, height of the wall, length of the wall
// kinds: 0 brick wall with windows, 1 plain brick wall, 2 roof tiles, 3 flat felt roof, 4 paint in the colour the seed picks, 5 paving,
// 6 steel cladding, 7 church stone, 8 car paint, 9 dark glass, 10 solar panels, 11 timber, 12 garage door side
function brickMat(tex) {
  return mat({
    uniforms: { uC: { value: tex.wall_c }, uN: { value: tex.wall_n } }, side: THREE.DoubleSide, vertexShader: VS,
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + WET + /* glsl */`in vec3 vP; in vec3 vQ; in vec3 vN; in vec2 vU; flat in vec4 vI; uniform sampler2D uC,uN;
float box(vec2 p,vec2 c,vec2 h,vec2 w){ vec2 d=(h-abs(p-c))/max(w,1e-4)+.5; d=clamp(d,0.,1.); return d.x*d.y; }
vec3 brick(vec2 u,float sd,vec2 w,float d,out float ao){ float a=fract(sd*7.31); vec3 b=a<.40?vec3(.150,.043,.027):a<.68?vec3(.205,.062,.033):a<.77?vec3(.29,.195,.110):vec3(.112,.045,.031);
  float ro=floor(u.y/.075); vec2 q=vec2(u.x/.225+.5*mod(ro,2.),u.y/.075),id=floor(q),f=fract(q); float h=hash12(id+sd*71.),near=1.-smoothstep(10.,45.,d); vec2 m=smoothstep(vec2(0.),vec2(.045,.13)+w/vec2(.225,.075),f)*smoothstep(vec2(0.),vec2(.045,.13)+w/vec2(.225,.075),1.-f); float mo=m.x*m.y;
  vec3 c=b*mix(1.,mix(.55,1.45,h),near*.8+.1); c=mix(c,c*vec3(.55,.5,.55),step(.90,hash12(id*1.7+3.))*near*.7); vec3 mt=vec3(.20,.18,.15); c=mix(mix(mt,c,.80),mix(mt,c,mo),near); ao=mix(1.,.8+.2*mo,near); if(sd>1.5) c*=.66; c=mix(c,c*vec3(1.35,1.45,1.5)+.012,smoothstep(.62,.80,fbm2(u*vec2(.5,.32)+sd*17.))*.5); return c*(.70+.58*fbm2(u*.45+sd*30.)); }
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; float k=vI.x,sd=vI.y,H=vI.z,W=vI.w; vec2 u=vU,ux=dFdx(u),uy=dFdy(u),w=abs(ux)+abs(uy); float d=distance(vP,uCam),r=.9,ao=1.; vec3 c,N=n; float far=smoothstep(60.,220.,d); vec3 glow_=vec3(0.);
  vec3 up=vec3(0,1,0),T=normalize(cross(up,n)+1e-5);
  if(k<1.5||k>11.5){
    float ty=fract(sd*3.77),dirt=fbm2(u*.55+sd*40.); c=brick(u,sd,w,d,ao);
    if(ty>.88){ c=vec3(.50,.48,.435)*mix(vec3(1.),vec3(1.05,.96,.76),step(.94,ty))*(.80+.28*dirt); c*=1.-vec3(.34,.33,.38)*smoothstep(.45,.85,vnoise(vec2(u.x*2.1+sd*60.,u.y*.35)))*(1.-smoothstep(.0,1.6,u.y)*.75); ao=1.; } // render, stained where the rain splashes up
    else if(ty>.80){ float ro=floor(u.y/.15); vec2 q=vec2(u.x/(.26+.12*hash12(vec2(ro,3.)))+.37*ro,u.y/.15),f=abs(fract(q)-.5); float nr=1.-smoothstep(14.,55.,d); vec4 s=TEXG(uC,u/1.3,ux/1.3,uy/1.3),m=TEXG(uN,u/1.3,ux/1.3,uy/1.3); c=mix(vec3(.46,.40,.285),s.rgb*s.rgb*vec3(2.0,1.75,1.25),.22)*mix(1.,.74+.46*hash12(floor(q)),nr)*(1.-.28*smoothstep(.40,.49,max(f.x,f.y))*nr)*(.84+.3*dirt); vec2 t=(m.xy*2.-1.)*(1.-far); N=normalize(n+T*t.x*.7+up*t.y*.7); ao=mix(m.w,1.,far); } // Lincolnshire limestone
    if((k<.5||k>11.5)&&W>2.4&&H>2.1){
      float fl=max(1.,floor(H/2.45)),fh=H/fl,bays=max(1.,floor(W/2.9+.2)),bw=W/bays; vec2 id=floor(vec2(u.x/bw,u.y/fh)),p=vec2(u.x-(id.x+.5)*bw,u.y-id.y*fh);
      float h=hash12(id+sd*91.),on=step(.10,h)*step(0.,id.y)*step(id.y,fl-.5)*step(0.,u.y),dx=floor(bays*fract(sd*13.)); bool door=id.y<.5&&id.y>-.5&&abs(id.x-dx)<.5&&k<.5,gar=k>11.5&&id.y>-.5&&abs(id.x-dx)<.5; if(k>11.5&&!gar) on=0.;
      vec2 ce=door?vec2(0.,1.02):gar?vec2(0.,1.02):vec2(0.,id.y<.5?1.42:fh*.5+.10),hs=door?vec2(.46,1.02):gar?vec2(min(1.15,bw*.45),1.02):vec2(id.y<.5?mix(.62,1.05,step(.45,fract(sd*17.))):mix(.5,.78,step(.4,h)),id.y<.5?.62:.54); hs.x=min(hs.x,bw*.44); if(door||gar) on=1.;
      float lint=box(p,vec2(0.,ce.y+hs.y+.10),vec2(hs.x+.13,.105),w)*on; vec3 lc=ty>.8?c*1.05:mix(c*vec3(1.2,1.05,.95),vec3(.34,.32,.28),step(.5,fract(sd*29.))); lc*=mix(1.,.72+.28*step(.12,fract(p.x/.075)),(1.-far)*step(d,25.)); c=mix(c,lc,lint);
      float sill=box(p,vec2(0.,ce.y-hs.y-.05),vec2(hs.x+.08,.05),w)*on*(door||gar?0.:1.); c=mix(c,vec3(.36,.345,.31),sill);
      float op=box(p,ce,hs,w)*on; vec3 fr=vec3(.72,.72,.70); if(fract(sd*41.)>.9) fr=vec3(.10,.11,.12); vec3 wn;
      if(door){ vec3 dc=fract(sd*5.3)<.3?vec3(.02,.06,.13):fract(sd*5.3)<.5?vec3(.24,.02,.02):fract(sd*5.3)<.65?vec3(.02,.09,.05):fract(sd*5.3)<.85?vec3(.70):vec3(.03); wn=mix(fr,dc,box(p,ce,hs-.06,w)); float g1=box(p,vec2(0.,1.55),vec2(.26,.26),w); wn=mix(wn,vec3(.03,.035,.04),g1); r=mix(r,.35,op); }
      else if(gar){ wn=mix(vec3(.62),vec3(.10,.13,.11),step(.7,fract(sd*8.8)))*(.82+.18*step(.12,fract(p.y/.24))); r=mix(r,.5,op); }
      else { float nb=hs.x>.9?3.:2.,px=fract((p.x+hs.x)/(2.*hs.x)*nb),cw=2.*hs.x/nb; float pane=box(vec2((px-.5)*cw,p.y),ce,vec2(cw*.5-.045,hs.y-.055),w); float top=box(p,vec2(0.,ce.y+hs.y*.42),vec2(hs.x,.022),w)*step(.5,fract(sd*23.)); vec3 ins=vec3(.020,.022,.025); float cu=step(.55,hash12(id+sd*37.)); ins=mix(ins,vec3(.34,.31,.27)*(.7+.3*sin(p.x*46.)),cu*step(hs.x*.62,abs(p.x))); ins=mix(ins,vec3(.40,.38,.34),step(.86,h)*step(ce.y-hs.y*.1,p.y)); wn=mix(fr,ins,pane*(1.-top)); r=mix(r,mix(.4,.08,pane),op); }
#ifdef NIGHT
      // somebody is at home: a warm room behind the glass, brighter through a gap in the curtains, and a lamp over some doors
      if(!gar){ float in_=step(hash12(id+sd*57.),id.y<.5?.46:.30),cl=step(.45,hash12(id+sd*37.)); vec2 g=p-ce; float room=door?box(p,vec2(0.,1.55),vec2(.26,.26),w)*.5:box(p,ce,hs-.05,w)*(cl>.5?.30+.75*smoothstep(.10,.02,abs(g.x))+.12*sin(p.x*46.):.75+.35*smoothstep(-.3,.5,g.y))*(1.-.75*step(abs(fract((p.x+hs.x)/(2.*hs.x)*(hs.x>.9?3.:2.))-.5)*-1.,-.46)); glow_=mix(vec3(1.,.60,.28),vec3(1.,.80,.58),hash12(id+sd*11.))*room*in_*on*(.35+.9*hash12(id+sd*19.)); }
#endif
      c=mix(c,wn,op); N=normalize(mix(N,n,max(op,max(lint,sill)))); ao=mix(ao,1.,op); c*=1.-.45*box(p,ce+vec2(0.,hs.y-.05),vec2(hs.x,.06),w)*on; }
    c*=mix(.62,1.,smoothstep(-.1,.55,u.y)); c*=mix(1.,.66,smoothstep(H-.32,H-.02,u.y)*step(u.y,H)*step(k,.5)); // damp course, shade under the eaves
  } else if(k<2.5){ // roofs: clay pantiles, concrete tiles or slate
    float ty=fract(sd*9.17),q=u.x/(ty<.68?.23:.30),ro=u.y/(ty<.68?.31:.24),near=1.-smoothstep(10.,55.,d); if(ty>.68) q+=.5*mod(floor(ro),2.); float f=fract(q),tn=hash12(vec2(floor(q),floor(ro))+sd*50.); vec3 a=ty<.34?vec3(.225,.072,.040):ty<.52?vec3(.150,.058,.040):ty<.68?vec3(.092,.060,.048):ty<.86?vec3(.085,.088,.098):sd>1.5?vec3(.066,.056,.047):vec3(.112,.066,.051);
    a*=mix(1.,.70+.6*tn,near*.8); a=mix(a,vec3(.105,.105,.055),smoothstep(.48,.78,fbm2(vP.xz*.5+sd*9.))*.5); a=mix(a,vec3(.05),smoothstep(.6,.8,fbm2(vP.xz*.21+3.))*.25); float s1=ty<.68?mix(.45,1.1,sin(f*PI)):1.-.4*smoothstep(.06,.0,min(f,1.-f)); c=a*mix(.88,s1*(1.-.45*smoothstep(.86,1.,fract(ro))),near);
    if(ty<.68){ vec3 s=normalize(cross(n,up)+1e-5); N=normalize(n+s*cos(f*PI)*.6*near); } r=.86;
  } else if(k<3.5){ c=vec3(.10,.10,.105)*(.75+.5*fbm2(vP.xz*.5)); }
  else if(k<4.5){ c=sd<.1?vec3(.76,.76,.74):sd<.2?vec3(.72,.42,.015):sd<.3?vec3(.52,.012,.012):sd<.4?vec3(.035,.037,.04):sd<.5?vec3(.012,.026,.062):sd<.6?vec3(.02,.12,.055):sd<.7?vec3(.32,.31,.29):sd<.8?vec3(.15,.095,.055):vec3(.34,.35,.355); r=sd>.6?.85:.45; }
  else if(k<5.5){ vec2 q=u/vec2(.9,.62); if(sd<.5){ q.x+=.5*mod(floor(q.y),2.); } vec2 f=abs(fract(q)-.5); float j=smoothstep(.47,.495,max(f.x,f.y))*(1.-smoothstep(10.,40.,d)); c=sd>.8?vec3(.205,.20,.185)*(.62+.72*fbm2(vP.xz*1.7)):sd<.5?vec3(.25,.24,.225)*(.78+.4*fbm2(vP.xz*.6))*(.88+.24*hash12(floor(q)))*(1.-.5*j):vec3(.095,.093,.092)*(.8+.5*fbm2(vP.xz*.8)); }
  else if(k<6.5){ float q=abs(fract(u.x/.2)-.5)*2.,near=1.-smoothstep(25.,90.,d); float ty=fract(sd*6.1); vec3 a=ty<.35?vec3(.11,.145,.105):ty<.6?vec3(.30,.31,.31):ty<.8?vec3(.19,.24,.27):vec3(.27,.255,.22); c=a*(1.-.35*smoothstep(.55,.75,q)*near); if(H>0.&&u.y<1.3&&sd<.7) c=vec3(.33,.32,.30)*(.7+.5*fbm2(u*.7)); c*=1.-.35*smoothstep(.45,.75,vnoise(vec2(u.x*1.9,u.y*.2)))*.6; c=mix(c,vec3(.16,.075,.035),smoothstep(.66,.8,fbm2(u*vec2(.8,.25)+sd*7.))*.5); r=.6;
    if(W>9.&&H>3.2){ float g=box(u,vec2(W*.5,min(H-.6,4.2)*.5),vec2(2.3,min(H-.6,4.2)*.5),w); c=mix(c,vec3(.018),g*step(.35,sd)); } }
  else if(k<7.5){ vec4 s=TEXG(uC,u/3.1,ux/3.1,uy/3.1),m=TEXG(uN,u/3.1,ux/3.1,uy/3.1); vec2 q=vec2(u.x/.52+.5*mod(floor(u.y/.27),2.),u.y/.27),f=abs(fract(q)-.5); float near=1.-smoothstep(18.,70.,d); c=mix(vec3(.42,.36,.25),s.rgb*s.rgb*vec3(2.0,1.7,1.2),.35)*(.8+.4*hash12(floor(q))*near)*(1.-.35*smoothstep(.44,.5,max(f.x,f.y))*near); if(sd>.25&&sd<.35) c=mix(c*vec3(.80,.82,.86),vec3(.34,.205,.085)*(.75+.5*hash12(floor(q)+7.)),.55*smoothstep(.45,.62,fbm2(floor(q)*vec2(.21,.13)+9.))*step(.25,hash12(floor(q)+3.))); c*=.70+.5*fbm2(u*.5+4.); c*=1.-.4*smoothstep(.4,.75,vnoise(vec2(u.x*1.4,u.y*.12))); vec2 t=(m.xy*2.-1.)*near; N=normalize(n+T*t.x*.4+up*t.y*.4);
    if(H>3.&&W>3.&&W<90.){ float bays=max(1.,floor(W/3.9)),bw=W/bays,x=u.x-(floor(u.x/bw)+.5)*bw; float hw=min(.62,bw*.2),y0=H*.30,y1=H*.66; if(sd>.5){ y0=H*.80; y1=H*.90; hw=min(.5,W*.12); x=u.x-W*.5; if(abs(x)>W*.12) x=abs(x)-W*.17; } float ar=y1+sqrt(max(0.,1.-pow(clamp(abs(x)/hw,0.,1.),1.6)))*hw*1.5; float wi=smoothstep(w.x,-w.x,abs(x)-hw)*step(y0,u.y)*smoothstep(w.y,-w.y,u.y-ar); float fr=smoothstep(w.x,-w.x,abs(x)-hw-.16)*step(y0-.12,u.y)*smoothstep(w.y,-w.y,u.y-ar-.18); c=mix(c,vec3(.47,.42,.32),fr*.7); vec3 gl=vec3(.022,.024,.028); gl=mix(gl,vec3(.36,.32,.24),step(abs(x),.05)); if(sd>.5) gl=mix(vec3(.05,.045,.04),vec3(.13,.115,.09),step(.5,fract(u.y/.28))); c=mix(c,gl,wi); r=mix(r,.25,wi*step(sd,.5)); } }
  else if(k<8.5){ c=sd<.26?vec3(.74,.75,.75):sd<.46?vec3(.34,.35,.37):sd<.66?vec3(.05,.055,.06):sd<.78?vec3(.38,.02,.02):sd<.92?vec3(.03,.085,.22):vec3(.22,.24,.20); r=.24;
    float nf=abs(dot(n,vec3(cos(H),0.,sin(H)))),side=1.-step(.27,nf); float gl=smoothstep(.955,.975,u.y)*(1.-smoothstep(1.345,1.365,u.y))*step(n.y,.95); gl*=1.-side*(step(abs(u.x+.42),.045)+step(1.52,-u.x)); gl*=1.-step(.27,nf)*step(nf,.38);
    c*=1.-.85*side*step(u.y,.93)*(step(abs(u.x+.42),.008)+step(abs(u.x-.68),.008)+step(abs(u.x+1.36),.008)*step(.6,u.y)); vec2 wh=vec2(min(abs(u.x+1.26),abs(u.x-1.28)),u.y-.31); float dk=max(side*step(length(wh),.385),step(u.y,.30)); c=mix(c,vec3(.012),dk); r=mix(r,.9,dk); if(gl>.5){ c=vec3(.010,.012,.014); r=.06; } }
  else if(k<9.5){ c=vec3(.012,.014,.016); r=.07; if(sd>.5) glow_=vec3(1.,.66,.36)*(.22+.30*vnoise(vP.xy*1.7+vP.zz)); }
  else if(k<10.5){ vec2 q=abs(fract(u/vec2(1.05,1.72))-.5),f=abs(fract(u/.172)-.5); float near=1.-smoothstep(12.,45.,d); c=mix(vec3(.010,.013,.024),vec3(.08,.09,.11),step(.47,max(f.x,f.y))*.3*near); c=mix(c,vec3(.32),step(.482,max(q.x,q.y))*(1.-smoothstep(60.,160.,d))); r=.12; }
  else { c=mix(vec3(.098,.068,.045),vec3(.165,.135,.105),vnoise(vec2(u.x*20.,u.y*.8)+sd*30.))*(.8+.35*sd); r=.9; }
  vec3 L=groundL(vP.xz,nearW(vP.xz)); L.x=max(L.x,smoothstep(1.,5.,vP.y-groundH(vP.xz))*.7*step(.02,L.x)); float s=d<420.&&FACING(n)?castShadow(vP,n):1.; if(k>4.5&&k<5.5&&n.y>.5) wetten(c,r,N,n,vP.xz,-.35); else if(k>1.5&&k<3.5) c*=1.-.35*uWet;
  outColor=vec4(haze(shade(c,N,v,r,0.,L.x*s,ao*mix(1.,L.y,.7))+(k>4.5&&k<5.5?lampShine(N,v,r):vec3(0.))+glow_*uNight*.42,vP),1.); }`,
  });
}
function laneMat(tex) {
  return mat({
    uniforms: { uAspC: { value: tex.tarmac_c }, uAspN: { value: tex.tarmac_n }, uGndC: { value: tex.ground_c }, uGndN: { value: tex.ground_n } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: VS,
    fragmentShader: COMMON + SHADOW + GROUND + LIGHT + WET + /* glsl */`in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vI; uniform sampler2D uAspC,uAspN,uGndC,uGndN;
void main(){ vec2 p=vP.xz; vec3 n=normalize(vN); if(n.y<0.) n=-n; float d=distance(vP,uCam),au=abs(vU.x),hw=vI.z,t=vI.x,sd=vI.y; vec3 a=texture(uAspC,p/2.).rgb; vec4 an=texture(uAspN,p/2.),g=texture(uGndC,p/2.6),gn=texture(uGndN,p/2.6);
  float e=au-hw+.20+(vnoise(p*.9)-.5)*.34+(g.a-.5)*.14; if(e>0.) discard; float ch=fract(sd*7.7),k2=step(.5,ch); vec3 c=vec3(1.02,1.,.96)*mix(.075,.145,fract(ch*2.))*(1.+(mix(a.g,a.r,k2)-.5)*2.3)*(.8+.4*fbm2(p*.2)); vec2 m=mix(an.zw,an.xy,k2); float r=.9;
  if(t>.5){ c=g.rgb*g.rgb*vec3(1.0,.88,.72)*(t>1.5?1.35:1.); float mid=smoothstep(.55,.15,au)*smoothstep(.35,.6,fbm2(p*.5)); c=mix(c,vec3(.075,.10,.03)*(.6+.8*g.a),max(mid*.8,smoothstep(-.35,-.05,e)*.7)); m=gn.xy; r=.95; }
  else if(sd<0.){ float li=smoothstep(.055,.045,au)*step(mod(vU.y,9.),2.); c=mix(c,vec3(.6),li*.75); }
  c=mix(c,vec3(.11,.088,.06),smoothstep(-.55,-.05,e)*.5*step(t,.5)); vec3 N=normalize(n+vec3(m.x*2.-1.,0.,m.y*2.-1.)*(1.-smoothstep(15.,70.,d))*.8),L=groundL(p,nearW(p)); float s=d<420.&&FACING(n)?castShadow(vP,n):1.; if(t<.5) wetten(c,r,N,n,p,0.);
  outColor=vec4(haze(shade(c,N,normalize(uCam-vP),r,0.,L.x*s,L.y),vP),1.); }`,
  });
}
// wires and lattice steel: thin lines that never get thinner than a pixel, only fainter
export function wireMat() {
  return mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `in vec3 to; in vec3 info; out vec3 vP; out float vA; out float vS; void main(){ vec3 d=normalize(to),v=uEyeA+uEyeB-position; float l=length(v); vec3 s=normalize(cross(d,v)+1e-6); float w=max(info.y,l*.00085); vA=clamp(info.y/w,0.,1.); vS=info.z; vP=position+s*info.x*w*.5; gl_Position=projectionMatrix*toEye(vP); }`,
    fragmentShader: COMMON + `in vec3 vP; in float vA; in float vS; void main(){ vec3 c=vS<.5?vec3(.035):vec3(.23,.24,.245); vec3 o=c/PI*(skyIrr(vec3(0,1,0))*.8+uSunCol*.45); outColor=vec4(haze(o,vP),sqrt(vA)*.92); }`,
  });
}
export class Wires { // lines from a to b with a thickness, all in one mesh
  constructor() { this.P = []; this.T = []; this.E = []; this.I = []; }
  line(a, b, t, tone = 0) { const k = this.P.length / 3, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (const p of [a, b]) for (const s of [-1, 1]) { this.P.push(...p); this.T.push(...d); this.E.push(s, t, tone); } this.I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  sag(a, b, dip, t, n = 8) { let p = a; for (let i = 1; i <= n; i++) { const u = i / n, q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * dip * u * (1 - u), a[2] + (b[2] - a[2]) * u]; this.line(p, q, t); p = q; } }
  mesh(m) { if (!this.I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('to', new THREE.Float32BufferAttribute(this.T, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(this.E, 3)); g.setIndex(this.I); const o = new THREE.Mesh(g, m); o.renderOrder = 6; return o; }
}

const at = (R, u, v, y) => [R.X + R.x * u - R.z * v, y, R.Z + R.z * u + R.x * v];
// four walls of a rectangle; kind of the long and the short sides
function walls(M, R, y0, y1, base, sd, kl, ks) { const a = R.l / 2, b = R.w / 2, c = [[-a, -b], [a, -b], [a, b], [-a, b]]; for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], L = i & 1 ? R.w : R.l; M.quad(at(R, ...p, y0), at(R, ...q, y0), at(R, ...q, y1), at(R, ...p, y1), [0, y0 - base], [L, y0 - base], [L, y1 - base], [0, y1 - base], [i & 1 ? ks : kl, sd, y1 - base, L]); } }
function roof(M, R, y, t, o, sd, kr, kg, hip = 0, gs = sd) { // ridge along the length
  const a = R.l / 2 + (hip ? o : o * .5), b = R.w / 2, rise = b * t, dn = o * t, sl = Math.hypot(1, t), hp = hip * (b + o), e = [kr, sd, 0, 0], top = y + rise + .05;
  for (const s of [-1, 1]) { const A = at(R, -a * s, s * (b + o), y - dn + .05), B = at(R, a * s, s * (b + o), y - dn + .05), C = at(R, (a - hp) * s, 0, top), D = at(R, (hp - a) * s, 0, top), v = (b + o) * sl; M.quad(A, B, C, D, [0, v], [2 * a, v], [2 * a - hp, 0], [hp, 0], e); M.quad(A, B, [B[0], B[1] - .17, B[2]], [A[0], A[1] - .17, A[2]], [0, 0], [1, 0], [1, .1], [0, .1], [4, kr === 2 ? .05 : .85, 1, 1]);
    if (hip) M.tri(at(R, s * a, -b - o, y - dn + .05), at(R, s * a, b + o, y - dn + .05), at(R, s * (a - hp), 0, top), [0, v], [2 * (b + o), v], [b + o, 0], e); else M.tri(at(R, s * R.l / 2, -b, y - .02), at(R, s * R.l / 2, b, y - .02), at(R, s * R.l / 2, 0, y + rise), [0, 99], [R.w, 99], [b, 99 + rise], [kg, gs, 0, 0]); }
  return y + rise;
}
const rect = q => ({ X: q[0], Z: q[1], x: Math.cos(q[2]), z: Math.sin(q[2]), l: q[3], w: q[4] });
const bx = (M, R, u0, u1, v0, v1, y0, y1, e) => box(M, { x: R.x, z: R.z }, R.X * R.x + R.Z * R.z + u0, R.X * R.x + R.Z * R.z + u1, -R.X * R.z + R.Z * R.x + v0, -R.X * R.z + R.Z * R.x + v1, y0, y1, e);

const facing = world => { const P = [], far = p => { let b = 1e9; for (const [u, v] of P) b = Math.min(b, (u - p[0]) ** 2 + (v - p[2]) ** 2); return b; }; for (const q of world.routes) for (let i = 0; i < q.n; i += 8) P.push([q.p[i][0], q.p[i][2]]); return R => far(at(R, 0, 6, 0)) < far(at(R, 0, -6, 0)) ? 1 : -1; };
let glows = new Map(), ahead = () => 1; // small lamps by the doors and in the gardens, for lights.js
function building(M, land, [kind, h, solar, rs, name, shop, look], street) { // street: beside the ride, where a blank end wall would show
  const Rs = []; for (let i = 0; i < rs.length; i += 5) Rs.push(rect(rs.slice(i, i + 5))); const A = Rs[0], sd = look?.sd ?? rnd(A.X, A.Z), rf = look?.rf ?? sd, old = sd < .45;
  const ground = R => { let lo = 1e9, hi = -1e9; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = at(R, u * R.l / 2, v * R.w / 2, 0), y = land.height(p[0], p[2]); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; };
  if (kind === 2) return church(M, land, Rs, sd, name, ground);
  if (kind === 7) { const [lo] = ground(A), r = Math.max(1.4, A.w / 2), H = h > 4 ? h : r * 2.2, n = 18; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, q, y) => [A.X + Math.cos(t) * q, y, A.Z + Math.sin(t) * q]; M.quad(p(a, r, lo - .5), p(b, r, lo - .5), p(b, r, lo + H), p(a, r, lo + H), [0, 5], [1, 5], [1, 5 + H], [0, 5 + H], [6, .75, 0, 1]); M.tri(p(a, r, lo + H), p(b, r, lo + H), [A.X, lo + H + r * .45, A.Z], [0, 9], [1, 9], [.5, 9], [6, .75, 0, 1]); } return; }
  Rs.forEach((R, i) => {
    const [lo, hi] = ground(R), base = lo + Math.min(1.2, (hi - lo) * .7), y0 = lo - .6, area = R.l * R.w;
    if (kind === 3 || kind === 4) { let H = h > 2.5 ? Math.min(16, h) : kind === 4 ? 7 : area < 90 ? 3 : 4.8; if (i) H *= .8; const flat = kind === 4 && area > 900 && R.w > 34, k = kind === 3 && area < 260 && sd < .4 ? 1 : 6; walls(M, R, y0, base + H, base, sd, k, k); if (flat) { M.quad(at(R, -R.l / 2, -R.w / 2, base + H - .2), at(R, R.l / 2, -R.w / 2, base + H - .2), at(R, R.l / 2, R.w / 2, base + H - .2), at(R, -R.l / 2, R.w / 2, base + H - .2), [0, 9], [R.l, 9], [R.l, 9 + R.w], [0, 9 + R.w], [6, .75, 0, 0]); } else roof(M, R, base + H, k === 1 ? .7 : .24, .15, k === 1 ? sd : .72 + sd * .25, k === 1 ? 2 : 6, k); return; }
    if (kind === 5) { const H = 2.25; walls(M, R, y0, base + H, base, sd, 1, area > 11 ? 12 : 1); if (sd < .35 || R.w > 7) bx(M, R, -R.l / 2 - .1, R.l / 2 + .1, -R.w / 2 - .1, R.w / 2 + .1, base + H, base + H + .16, [3, .2, 0, 0]); else roof(M, R, base + H, .6, .2, sd, 2, 1); return; }
    if (kind === 6) { walls(M, R, y0, base + 3, base, .5, 9, 9); roof(M, R, base + 3, .5, 0, .5, 9, 9); return; }
    if (kind === 8) { bx(M, R, -R.l / 2, R.l / 2, -R.w / 2, R.w / 2, base + .3, base + 2.5, [4, .05, 1, 1]); roof(M, R, base + 2.5, .16, .1, .85, 6, 4); return; }
    if (kind === 1) { bx(M, R, -R.l / 2, R.l / 2, -R.w / 2, R.w / 2, base + 3.2, base + 3.7, [4, .05, 1, 1]); for (const u of [-1, 1]) for (const v of [-1, 1]) bx(M, R, u * R.l * .42 - .12, u * R.l * .42 + .12, v * R.w * .38 - .12, v * R.w * .38 + .12, y0, base + 3.2, [4, .85, 1, 1]); return; }
    // houses: bungalows and two storeys, a lower wing where the plan has one
    const big = kind === 9, two = h > 0 ? h > 4.1 : sd < .62, H = i && area < 26 ? 2.35 : big ? Math.max(3.4, Math.min(12, h * .95)) : two ? 4.9 + rnd(A.Z, 1) * .35 : 2.45; walls(M, R, y0, base + H, base, sd, 0, R.w > 7 && sd > .3 || shop || street && R.w > 3.4 ? 0 : 1);
    if (i && area < 26 && sd > .4 || big && R.w > 14) { bx(M, R, -R.l / 2 - .12, R.l / 2 + .12, -R.w / 2 - .12, R.w / 2 + .12, base + H, base + H + .2, [3, .2, 0, 0]); return; }
    const t = R.w > 11 ? .5 : .74 + rnd(A.X, 2) * .2, hip = !old && !i && !big && rnd(A.X, 5) < .28 ? .8 : 0, top = roof(M, R, base + H, t, .28, rf, 2, 1, hip, sd);
    if (i || big) return;
    const n = R.l > 11 ? [-1, 1] : [rnd(A.Z, 7) < .5 ? -1 : 1]; if (rnd(A.X, 8) < .82) for (const s of n) { const u = s * (R.l / 2 - (hip ? R.l * .28 : .45)); bx(M, R, u - .32, u + .32, -.5, .5, top - 1, top + .95, [1, sd, 0, 0]); for (const v of [-.24, .24]) bx(M, R, u - .11, u + .11, v - .11, v + .11, top + .95, top + 1.28, [4, .72, 1, 1]); }
    // after dark: a lamp beside some front doors, and here and there a few low ones along a garden bed
    if (!shop) { const q = rnd(A.X, 11), key = 'h' + Math.round(A.X * 9) + '_' + Math.round(A.Z * 9); if (q < .42 && !glows.has(key)) { const n = Math.max(1, Math.floor(R.l / 2.9 + .2)), k = Math.floor(n * (sd * 13 % 1)), s = ahead(R), u = -s * ((k + .5) * R.l / n + .74 - R.l / 2), p = at(R, u, s * (R.w / 2 + .14), base + 1.95); glows.set(key, [...p, .24, 'warm', .9, 1.5]); if (q < .13) for (let i = 0; i < 3; i++) { const g = at(R, s * (R.l * (.12 + i * .16)), s * (R.w / 2 + 1.3), 0); glows.set(key + i, [g[0], land.height(g[0], g[2]) + .34, g[2], .15, 'warm', .5, .35]); bx(M, { ...R, X: g[0], Z: g[2] }, -.03, .03, -.03, .03, land.height(g[0], g[2]) - .1, land.height(g[0], g[2]) + .36, [4, .35, 1, 1]); } } }
    // porch or bay
    if (two && !shop && rnd(A.Z, 4) < .4) { const s = rnd(A.Z, 6) < .5 ? -1 : 1, u = (rnd(A.X, 6) - .5) * R.l * .4; bx(M, R, u - 1, u + 1, s > 0 ? R.w / 2 : -R.w / 2 - .7, s > 0 ? R.w / 2 + .7 : -R.w / 2, y0, base + 2.4, [1, sd, 0, 0]); bx(M, R, u - .85, u + .85, s > 0 ? R.w / 2 + .1 : -R.w / 2 - .72, s > 0 ? R.w / 2 + .72 : -R.w / 2 - .1, base + .8, base + 2.05, [9, rnd(A.X, 13) < .45 ? .8 : 0, 0, 0]); bx(M, R, u - 1.1, u + 1.1, s > 0 ? R.w / 2 : -R.w / 2 - .85, s > 0 ? R.w / 2 + .85 : -R.w / 2, base + 2.4, base + 2.58, [4, .05, 1, 1]); }
    if (solar && !hip) { const s = R.x > 0 ? 1 : -1, w = R.w / 2, f = (u, k) => at(R, u, s * w * k, base + H + w * t * (1 - k) + .13), a = Math.min(R.l * .36, 4.2), sl = Math.hypot(1, t) * w; M.quad(f(-a, .82), f(a, .82), f(a, .18), f(-a, .18), [0, 0], [2 * a, 0], [2 * a, sl * .64], [0, sl * .64], [10, 0, 0, 0]); }
  });
}
// a village church: nave and chancel from its real plan, a square tower with battlements at the west end
function church(M, land, Rs, sd, name, ground) {
  let main = Rs[0], [lo, hi] = ground(main), base = lo + (hi - lo) * .4; const chapel = main.l * main.w < 90 || /Methodist|Chapel|Hall|Baptist|Kingdom/.test(name || '');
  if (chapel) { walls(M, main, lo - .6, base + 4.6, base, sd * .75, 0, 0); roof(M, main, base + 4.6, .85, .2, sd, 2, 1); return; }
  let tower = null; for (const R of Rs.slice(1)) if (R.l < R.w * 1.5 && R.w > 3.5 && R.w < 9.5 && R.X < main.X && (!tower || R.X < tower.X)) tower = R;
  if (!tower) { const s = main.x > 0 ? -1 : 1, w = Math.max(4.6, Math.min(6.6, main.w * .55)), p = at(main, s * (main.l / 2 - w * .3), 0, 0); tower = { X: p[0], Z: p[2], x: main.x, z: main.z, l: w, w }; }
  for (const R of Rs) { if (R === tower) continue; const H = R === main ? Math.min(7.2, 3.6 + R.w * .28) : Math.min(5.2, 2.4 + R.w * .35); walls(M, R, lo - .6, base + H, base, .2, 7, 7); roof(M, R, base + H, R.w > 11 ? .38 : .62, .1, .95, 2, 7); }
  const T = tower, H = 14 + Math.min(6, T.w * .8) + sd * 2, a = T.l / 2, b = T.w / 2; walls(M, T, lo - .6, base + H, base, .8, 7, 7); for (const y of [.35, .68]) bx(M, T, -a - .08, a + .08, -b - .08, b + .08, base + H * y, base + H * y + .22, [7, .1, 0, 0]); bx(M, T, -a - .12, a + .12, -b - .12, b + .12, base + H - .1, base + H + .25, [7, .1, 0, 0]);
  const n = 4; for (const [u0, v0, du, dv, L] of [[-a, -b, 1, 0, T.l], [-a, b, 1, 0, T.l], [-a, -b, 0, 1, T.w], [a, -b, 0, 1, T.w]]) for (let i = 0; i < n; i++) { const c = L * (i + .5) / n, w = L / n * .29; bx(M, T, u0 + du * (c - w) - dv * .15, u0 + du * (c + w) + dv * .15, v0 + dv * (c - w) - du * .15, v0 + dv * (c + w) + du * .15, base + H + .2, base + H + 1.05, [7, .1, 0, 0]); }
  for (const u of [-1, 1]) for (const v of [-1, 1]) { const p = at(T, u * a, v * b, base + H + .2); for (const [r, y] of [[.24, 1.4], [.13, 2.3]]) bx(M, T, u * a - r, u * a + r, v * b - r, v * b + r, p[1], p[1] + y, [7, .1, 0, 0]); for (const [k, y] of [[.34, H * .82], [.62, H * .45]]) bx(M, T, u * a - k * .7, u * a + k * .7, v * b - k * .7, v * b + k * .7, lo - .6, base + y, [7, .1, 0, 0]); }
}

export const makePlaces = (...a) => drain(steps(...a));
export function* steps(world, data, stone, street, makeSigns) {
  glows = world.glows; ahead = facing(world); // which long side of a house looks at the road
  const made = clearVillage(data), high = clearStreet(data, world.had.has('street')), { scene, stream, land, route, tex } = world, hm = brickMat(tex), sm = laneMat(tex), wm = wireMat(); shape(route, street, world.paved); yield;
  const solid = new THREE.Group(), flat = new THREE.Group(), thin = new THREE.Group(); solid.userData.cast = true; scene.add(solid, flat, thin); const live = [];
  const tiles = new Map(), tile = (x, z) => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = i + '_' + j; let t = tiles.get(k); if (!t) tiles.set(k, t = { x: (i + .5) * TILE, z: (j + .5) * TILE, b: [], r: [], f: [], p: [], far: [] }); return t; };
  { const sh = data.sh || []; let n = 0; for (const b of data.b) { if (++n % 300 === 0) yield; const R = b[3], r = Math.hypot(R[3], R[4]) / 2 + .3; if (sh.some(s => Math.abs(s[0] - R[0]) < r && Math.abs(s[1] - R[1]) < r && Math.hypot(s[0] - R[0], s[1] - R[1]) < r)) b[5] = 1; } }
  // a ride that turned off another one: what the first brought stands already (data.old). mine: spots on the road of this ride
  const later = world.routes.length > 1, stood = data.old || {}, before = later ? world.bare : null, mine = (x, z) => world.paved.near([x, null, z], 3, n => n === route.paved) < 3;
  // a side road that somebody can ride now has a surface of its own, so it is left out here. on: which points of it lie on a ride
  const ridden = (pts, from = 0) => { const on = pts.map(p => world.paved.near([p[0], null, p[1]], 3, n => n >= from) < 2.4); return on.map((v, i) => v && (on[i - 1] || on[i + 1]) && (on[i - 2] || on[i + 2])); };
  // when a road was laid along any of these since n were there, they are made again without it (see World.extend)
  const redo = (o, roads) => { const make = o.make; o.n = world.routes.length; o.make = () => { o.n = world.routes.length; return make(); }; Object.defineProperty(o, 'roads', { get: () => o.n < world.routes.length && roads.some(l => ridden([...walk(l[4], 6)], o.n).some(v => v)) }); return o; };
  data.r = data.r.map((l, i) => [l[0], l[1], i, l[2], l[3]]); for (const b of data.b) { const R = b[3], t = tile(R[0], R[1]); t.b.push(b); }
  yield; const cut = function* (list, key) { let n = 0; for (const l of list) { if (++n % 100 === 0) yield; const c = l[l.length - 1]; let run = [c[0], c[1]], t = tile(c[0], c[1]); for (let i = 2; i < c.length; i += 2) { const n = Math.ceil(Math.hypot(c[i] - c[i - 2], c[i + 1] - c[i - 1]) / 120), x0 = c[i - 2], z0 = c[i - 1]; for (let k = 1; k <= n; k++) { const x = x0 + (c[i] - x0) * k / n, z = z0 + (c[i + 1] - z0) * k / n, u = tile(x, z); run.push(x, z); if (u !== t) { t[key].push([...l.slice(0, -1), run]); run = [x, z]; t = u; } } } if (run.length > 2) t[key].push([...l.slice(0, -1), run]); } };
  yield* cut(data.r, 'r'); yield* cut(data.h.filter(h => h[0]).map(h => [h[0], h[1], h[3]]), 'f');
  const sk = (x, z) => Math.floor(x / 4) * 65536 + Math.floor(z / 4), sg = new Map(), rg = new Set(), ways = new Set(), drives = new Set(); // ways: only the streets; drives: only what is smaller
  const walk = function* (c, gap) { let left = 0; for (let i = 0; i < c.length - 2; i += 2) { const dx = c[i + 2] - c[i], dz = c[i + 3] - c[i + 1], l = Math.hypot(dx, dz); if (l < .01) continue; const n = Math.max(1, Math.round(l / gap)); for (let k = 0; k < n; k++) yield [c[i] + dx * k / n, c[i + 1] + dz * k / n, dx / l, dz / l, left + l * k / n]; left += l; if (i + 4 >= c.length) yield [c[i + 2], c[i + 3], dx / l, dz / l, left]; } };
  let n = 0; for (const [cl, , id, , c] of data.r) if (cl < 9 && (++n % 60 || (yield, 1))) for (const p of walk(c, 3)) { const k = sk(p[0], p[1]); (cl < 6 ? ways : drives).add(k); sg.set(k, sg.has(k) && sg.get(k) !== id ? -1 : id); }
  for (const [i, l] of (stood.r || []).entries()) { if (i % 40 === 0) yield; if (l[0] < 9) for (const p of walk(l[3] ?? l[2], 3)) if (!mine(p[0], p[1])) { const k = sk(p[0], p[1]); (l[0] < 6 ? ways : drives).add(k); sg.set(k, sg.has(k) && sg.get(k) !== -2 - i ? -1 : -2 - i); } } yield;
  for (const p of route.p) rg.add(sk(p[0], p[2]));
  const near = data.near = (x, z) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (sg.has(sk(x + u * 4, z + v * 4))) return true; return false; };
  const onStreet = (x, z) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (ways.has(sk(x + u * 4, z + v * 4))) return true; return false; };
  // nothing grows under a building or on a lane
  const bare = new Set(), roads = new Set(), bk = (x, z) => Math.floor(x / 2) * 262144 + Math.floor(z / 2); for (const [cl, hw, , , c] of data.r) if (cl < 9 && (++n % 25 || (yield, 1))) for (const p of walk(c, 1.6)) for (let v = -hw; v <= hw; v += 1.3) { const k = bk(p[0] - p[3] * v, p[1] + p[2] * v); bare.add(k); if (cl < 6) roads.add(k); }
  for (const b of data.b) for (let i = 0; i < b[3].length; i += 5) { if (++n % 120 === 0) yield; const R = rect(b[3].slice(i, i + 5)); for (let u = -R.l / 2 - .8; u <= R.l / 2 + .8; u += 1.6) for (let v = -R.w / 2 - .8; v <= R.w / 2 + .8; v += 1.6) { const p = at(R, u, v, 0); bare.add(bk(p[0], p[2])); } } 
  // is this spot inside a building? m: how far in it has to be. Paths and fences on the map now and then cross one
  const plans = world.plans ||= new Map(); for (const b of data.b) for (let i = 0; i < b[3].length; i += 5) { if (++n % 300 === 0) yield; const R = rect(b[3].slice(i, i + 5)), r = Math.hypot(R.l, R.w) / 2 + 1; for (let u = Math.floor((R.X - r) / 16); u * 16 <= R.X + r; u++) for (let v = Math.floor((R.Z - r) / 16); v * 16 <= R.Z + r; v++) { const k = u * 65536 + v; if (!plans.has(k)) plans.set(k, []); plans.get(k).push(R); } }
  const inside = world.inside = (x, z, m = .15) => { for (const R of plans.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16)) || []) { const a = x - R.X, b = z - R.Z; if (Math.abs(a * R.x + b * R.z) < R.l / 2 - m && Math.abs(b * R.x - a * R.z) < R.w / 2 - m) return true; } return false; }, through = (a, b, m) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .7)); for (let i = 0; i <= n; i++) if (inside(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, m)) return true; return false; };
  // the height of a bridge at a point of its road, or -99 where the road lies on the ground
  const deck = (br, x, z) => { let y = -99; for (let i = 0; i < (br ? br.length : 0); i += 4) { const dx = br[i + 2] - br[i], dz = br[i + 3] - br[i + 1], t = ((x - br[i]) * dx + (z - br[i + 1]) * dz) / (dx * dx + dz * dz || 1); if (t >= 0 && t <= 1 && Math.abs((x - br[i]) * dz - (z - br[i + 1]) * dx) / Math.hypot(dx, dz) < 12) { const a = land.height(br[i], br[i + 1]); y = Math.max(y, a + (land.height(br[i + 2], br[i + 3]) - a) * t); } } return y; };
  world.bare = before ? (x, z) => before(x, z) || bare.has(bk(x, z)) : (x, z) => bare.has(bk(x, z)) || built(x, z);

  const beside = R => { const x = Math.floor(R[0] / 4), z = Math.floor(R[1] / 4); for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) if (rg.has((x + u) * 65536 + z + v)) return true; return false; };
  for (const t of tiles.values()) {
    const big = t.b.filter(b => b[0] === 2 || b[0] === 4 || b[0] === 7 || b[3][3] * b[3][4] > 420), sm_ = t.b.filter(b => !big.includes(b));
    for (const [list, r] of [[sm_, 1500], [big, 4200]]) if (list.length) stream.add({ x: t.x, z: t.z, r, ground: r < 2000 ? 1 : 0, into: solid, *make() { const M = new Mesher(4); let n = 0; for (const b of list) { building(M, land, b, beside(b[3])); if (++n % 3 === 0) yield; } yield; return M.empty ? null : new THREE.Mesh(M.geo(), hm); } });
    if (t.r.length) stream.add(redo({ x: t.x, z: t.z, r: 950, ground: 1, into: flat, *make() {
      const P = [], T = [], E = [], I = [], R = new Mesher(4); for (const [cl, hw, id, br, c] of t.r) { let prev = -1, m = 0; let homes = 0; for (const [x, z] of walk(c, 25)) if (home(x, z)) homes++; const e = [cl === 7 ? 1 : cl === 6 && !homes && rnd(id, 3) < .6 && !byLot(c[0], c[1]) ? 2 : 0, cl < 5 ? -.3 - rnd(id, 1) * .3 : rnd(id, 1), hw, 0], pts = [...walk(c, 3)], gone = ridden(pts), D = pts.map(p => deck(br, p[0], p[1])); let rail = null; for (let q = 0; q < pts.length; q++) { if (gone[q] || corner(pts[q][0], pts[q][1], 13) || inside(pts[q][0], pts[q][1])) { prev = -1; rail = null; continue; } const [x, z, , , s] = pts[q], a = pts[Math.max(0, q - 1)], b = pts[Math.min(pts.length - 1, q + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, k = P.length / 3; for (let v = -2; v <= 2; v++) { const X = x - fz * hw * v / 2, Z = z + fx * hw * v / 2; P.push(X, Math.max(land.height(X, Z), D[q]) + .07, Z); T.push(hw * v / 2, s); E.push(...e); } if (prev >= 0) for (let v = 0; v < 4; v++) I.push(prev + v, prev + v + 1, k + v, prev + v + 1, k + v + 1, k + v); prev = k;
        if (D[q] > -99 && cl < 9) { const y = Math.max(land.height(x, z), D[q]), now = [-1, 1].map(v => [x - fz * (hw + .1) * v, y, z + fx * (hw + .1) * v, s]); if (rail) now.forEach((p, i) => { const a = rail[i], h = cl > 6 ? 1.05 : .95, low = cl < 2 ? -1.1 : -.5, e = cl > 6 ? [11, .4, 0, 0] : cl < 2 ? [5, .75, 1, 1] : [1, .3, 0, 0], o = (i ? 1 : -1) * .22, c = (t, u, w) => [t[0] - fz * o * w, t[1] + u, t[2] + fx * o * w]; for (const w of [0, 1]) R.quad(c(a, low, w), c(p, low, w), c(p, h, w), c(a, h, w), [a[3], 0], [s, 0], [s, h - low], [a[3], h - low], e); R.quad(c(a, h, 0), c(p, h, 0), c(p, h, 1), c(a, h, 1), [a[3], 0], [s, 0], [s, .2], [a[3], .2], [5, .9, 1, 1]); }); if (rail) { const u = cl < 2 ? -1.1 : -.5, d = t => [t[0], t[1] + u, t[2]]; R.quad(d(rail[0]), d(now[0]), d(now[1]), d(rail[1]), [rail[0][3], 0], [s, 0], [s, hw * 2], [rail[0][3], hw * 2], [5, .55, 1, 1]); } rail = now; } else rail = null; // a bridge has a wall on each side, and is closed from below
        if (++m % 60 === 0) yield; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(E, 4)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, sm); o.renderOrder = .5; if (R.empty) return o; const g2 = new THREE.Group(); g2.add(o, new THREE.Mesh(R.geo(), hm)); return g2; } }, t.r));
    // post and rail, or post and wire, where the map has a fence; brick where it has a wall
    if (t.f.length) stream.add({ x: t.x, z: t.z, r: 520, ground: 1, into: solid, *make() { const M = new Mesher(4); let m = 0; for (const [k, h, c] of t.f) { let a = null; const rail = rnd(c[0], c[1]) < .4; for (const p of walk(c, k === 2 ? 4 : 2.6)) { if (inside(p[0], p[1])) { a = null; continue; } if (a && through(a, p)) a = null; const y = land.height(p[0], p[1]); if (k === 3) { post(M, [p[0], y, p[1]], y - .4, y + h + .05, .055, [5, .9, 0, 0]); if (a) M.quad([a[0], a[2] - .1, a[1]], [p[0], y - .1, p[1]], [p[0], y + h, p[1]], [a[0], a[2] + h, a[1]], [a[3], 0], [p[4], 0], [p[4], h], [a[3], h], [11, rnd(c[0], c[1]), 0, 0]); a = [p[0], p[1], y, p[4]]; if (++m % 40 === 0) yield; continue; } if (k === 1) post(M, [p[0], y, p[1]], y - .4, y + h, .05, [11, rnd(p[0], p[1]), 0, 0]); if (a) for (const [u0, u1] of k === 2 ? [[-.3, h]] : rail ? [[.35, .45], [.68, .78], [1.0, 1.1]] : [[.4, .43], [.75, .78], [1.08, 1.11]]) M.quad([a[0], a[2] + u0, a[1]], [p[0], y + u0, p[1]], [p[0], y + u1, p[1]], [a[0], a[2] + u1, a[1]], [a[3], u0], [p[4], u0], [p[4], u1], [a[3], u1], k === 2 ? [1, rnd(c[0]), 0, 0] : [rail ? 11 : 4, rail ? .5 : .85, 0, 0]); a = [p[0], p[1], y, p[4]]; if (++m % 40 === 0) yield; } } return M.empty ? null : new THREE.Mesh(M.geo(), hm); } });
  }

  // parked cars along village streets
  const clear = (x, z, id) => { for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const k = sk(x + u * 4, z + v * 4); if (rg.has(k) || sg.has(k) && sg.get(k) !== id) return false; } return true; };
  for (const t of tiles.values()) if (t.b.length >= 14 && t.r.length) stream.add({ x: t.x, z: t.z, r: 560, ground: 1, into: solid, *make() {
    const M = new Mesher(4); let n = 0; for (const [cl, hw, id, , c] of t.r) { if (cl < 3 || cl > 6 || hw < 1.7) continue; const drive = cl === 6; for (const [x, z, fx, fz] of walk(c, 7)) { const r = rnd(x, z); if (r > (drive ? .14 : .2)) continue; const s = rnd(z, x) < .6 ? 1 : -1, o = drive ? .3 : hw - .7, X = x - fz * o * s, Z = z + fx * o * s; if (!clear(x, z, id)) continue; const a = land.height(X - fx * 1.3, Z - fz * 1.3), b = land.height(X + fx * 1.3, Z + fz * 1.3); car(M, X, Z, fx * s, fz * s, (a + b) / 2 + .06, (b - a) / 2.6 * s, r / .2 % 1); if (++n % 2 === 0) yield; } }
    return M.empty ? null : new THREE.Mesh(M.geo(), hm); } });

  // the middle of the pavements, for the people of life.js: lists of points, broken off where the pavement is
  const walks = world.walks ||= new Map(), step = (l, half, x, y, z) => { const L = l[l.length - 1]; if (L?.open) L.push([x, y, z]); else l.push(Object.assign([[x, y, z]], { open: 1, half })); }, stop = l => { if (l.length) l[l.length - 1].open = 0; };
  // kerb and pavement along both sides of the side streets that have houses on them
  for (const t of tiles.values()) if (t.b.length >= 8 && t.r.some(r => r[0] > 2 && r[0] < 6)) stream.add(redo({ x: t.x, z: t.z, r: 520, ground: 1, into: solid, *make() {
    const M = new Mesher(4), on = [], kerb = [5, .9, 1, 1]; let n = 0; for (const [cl, hw, id, br, c] of t.r) { if (cl < 3 || cl > 5) continue; const slab = [5, rnd(id, 5) < .1 ? .3 : .6, 1, 1], w = 1.45, pts = [...walk(c, 3)], gone = ridden(pts); for (const sd of [-1, 1]) { let a = null; stop(on); for (const [q, [x, z, fx, fz, s]] of pts.entries()) { if (gone[q] || corner(x, z) || deck(br, x, z) > -99 || [hw + .1, hw + w].some(o => inside(x - fz * o * sd, z + fx * o * sd))) { a = null; stop(on); continue; } const h = clear(x, z, id) && home(x - fz * 14 * sd, z + fx * 14 * sd) ? .12 : 0; const P = (o, y) => { const X = x - fz * o * sd, Z = z + fx * o * sd; return [X, land.height(X, Z) + y, Z]; }, b = { h, s, k: P(hw, -.1), t: P(hw, h ? .13 : .04), e: P(hw + w, h ? .15 : .04), f: P(hw + w, -.25) };
      if (a && (h || a.h)) { M.quad(a.k, b.k, b.t, a.t, [a.s, 0], [s, 0], [s, .2], [a.s, .2], kerb); M.quad(a.t, b.t, b.e, a.e, [a.s, 0], [s, 0], [s, w], [a.s, w], slab); M.quad(a.f, b.f, b.e, a.e, [a.s, 0], [s, 0], [s, .2], [a.s, .2], kerb); } if (h) step(on, w / 2, (b.t[0] + b.e[0]) / 2, (b.t[1] + b.e[1]) / 2, (b.t[2] + b.e[2]) / 2); else stop(on); a = b; if (++n % 50 === 0) yield; } } }
    walks.set('s' + t.x + ',' + t.z, on); return M.empty ? null : new THREE.Mesh(M.geo(), hm); } }, t.r));

  // ---- the village street: kerbs and pavements, then a low wall, hedge or fence in front of the gardens
  const q = {}, pt = (i, x, y) => { const p = route.p[i], f = route.f[i]; return [p[0] - f[1] * x, p[1] + y, p[2] + f[0] * x]; }, K = i => route.kerb[i], open = (i, sd, x) => { const p = pt(i, sd * x, 0); return !onStreet(p[0], p[2]); }, cross = (i, sd) => { const p = pt(i, sd * (route.hw[i] + 1.2), 0); return sg.has(sk(p[0], p[2])); }; // cross: a drive or path comes out here, and the kerb is dropped for it
  // what stands in front of each garden, in plots of 14 m: nothing, a wall, a fence or a hedge; a gap for the drive
  const homes = new Set(); for (const b of data.b.concat(stood.b || [])) if (b[0] === 0 || b[0] === 9) homes.add(Math.floor(b[3][0] / 16) * 65536 + Math.floor(b[3][1] / 16));
  const home = (x, z) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (homes.has((Math.floor(x / 16) + u) * 65536 + Math.floor(z / 16) + v)) return true; return false; };
  const self = (i, sd) => { const p = pt(i, sd * (route.hw[i] + 1.6), 0); return !route.self(p[0], p[2], i); }, mid = i => corner(route.p[i][0], route.p[i][2], 13.4), over = (i, sd) => { const p = pt(i, sd * (route.hw[i] + .9), 0); return !roads.has(bk(p[0], p[2])) && !inside(p[0], p[2]); }, paved = (i, sd) => i >= 0 && i < route.n - 1 && !mid(i) && !mid(i + 1) && K(i) && K(i + 1) && over(i, sd) && over(i + 1, sd) && self(i, sd) && self(i + 1, sd), wide = (i, sd) => (rnd(Math.floor(i / 300), 3) < .5 ? 1 : -1) === sd ? 1.75 : 1.35;
  const PLOT = 7, plots = [new Map(), new Map()]; data.g = data.g ? [...data.g] : [];
  for (let k = 0; k * PLOT < route.n - PLOT; k++) for (const sd of [-1, 1]) {
    if (sd < 0 && k % 60 === 0) yield; const i = k * PLOT, m = pt(i + 3, sd * (route.hw[i + 3] + 13), 0); if (!K(i + 3) || route.again((i + 3) * route.step) || !home(m[0], m[2])) continue; const r = rnd(m[0], m[2]), w = route.hw[i + 3] + wide(i, sd), o = { r, kind: r < .42 ? 1 : r < .72 ? 2 : r < .79 ? 3 : 0, drive: rnd(m[2], 4) < .72 }, f = front(m[0], m[2]); if (f !== null) { o.kind = f; o.drive = f > 0 && o.drive; if (!f) continue; } plots[sd < 0 ? 0 : 1].set(k, o);
    if (o.kind === 2) { const c = []; for (let j = o.drive ? 2 : 0; j <= PLOT; j++) if (paved(i + j, sd)) { const q = pt(i + j, sd * (route.hw[i + j] + wide(i, sd) + .55), 0); if (!near(q[0], q[2])) c.push(q[0], q[2]); } if (c.length > 2) data.h.push([0, .8 + r * 1.1, 0, c]); }
    for (let n = 0; n < 5; n++) { const j = 2 + Math.floor(rnd(m[0], n) * 5), q = pt(i + j, sd * (w + 1.3 + rnd(m[2], n + 9) * 6), 0); if (rnd(n, m[0]) < .62 && !world.bare(q[0], q[2]) && !near(q[0], q[2])) data.g.push([q[0], q[2], .45 + rnd(m[2] + n, 3) * .75]); }
  }
  // where people walk or drive and where a wall stands: strips [x, z, direction, from and to on its right, half its length]. In the way of a plant?
  const strips = world.strips ||= new Map(), strip = (x, z, fx, fz, lo, hi, l) => { const k = Math.floor(x / 8) * 65536 + Math.floor(z / 8); if (!strips.has(k)) strips.set(k, []); strips.get(k).push([x, z, fx, fz, lo, hi, l]); };
  for (let i = 0; i < route.n - 1; i++) { if (i % 600 === 0) yield; if (!K(i)) continue; const p = route.p[i], f = route.f[i]; for (const sd of [-1, 1]) if (paved(i, sd)) { const o = plots[sd < 0 ? 0 : 1].get(Math.floor(i / PLOT)), a = route.hw[i], b = a + wide(i, sd) + (o && (o.kind === 1 || o.kind === 3) ? .4 : .05); strip(p[0], p[2], f[0], f[1], Math.min(a * sd, b * sd), Math.max(a * sd, b * sd), 1.1); } }
  for (const [cl, hw, id, , c] of data.r) if (cl < 9) { if (++n % 20 === 0) yield; for (const [x, z, fx, fz] of walk(c, 3)) { const w = sd => cl > 2 && cl < 6 && clear(x, z, id) && home(x - fz * 14 * sd, z + fx * 14 * sd) ? hw + 1.5 : hw - .1; strip(x, z, fx, fz, -w(-1), w(1), 1.6); } }
  for (const [k, , , c] of data.h) if (k > 1) { if (++n % 40 === 0) yield; for (const [x, z, fx, fz] of walk(c, 3)) strip(x, z, fx, fz, -.12, .12, 1.5); }
  world.blocked ||= (x, z, r) => { const X = Math.floor(x / 8), Z = Math.floor(z / 8); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) for (const q of strips.get((X + u) * 65536 + Z + v) || []) { const dx = x - q[0], dz = z - q[1], b = dz * q[2] - dx * q[3]; if (b > q[4] - r && b < q[5] + r && Math.abs(dx * q[2] + dz * q[3]) < q[6] + r * .3) return true; } return false; };
  // for the cars that drive (traffic.js): where it is busy, and how fast they go: the limit, less on a narrow lane
  const far = [];
  route.town = new Uint8Array(route.n); for (let i = 0; i < route.n; i++) if (K(i)) route.town[i] = 1;
  for (let i = 0; i < route.n; i++) { const v = Math.min(route.mph?.[i] || 60, route.hw[i] < 2.3 ? 30 : route.hw[i] < 2.7 ? 40 : route.hw[i] < 3 ? 50 : 60) * 1.609, l = far[far.length - 1]; if (l && l[2] === v) l[1] = i * route.step + route.step; else far.push([i * route.step, i * route.step + route.step, v]); }
  route.speeds = far;
  makeJunctions(world, { solid, hm, post, bx }, (x, z) => drives.has(sk(x, z))); yield;
  for (let a = 0; a < route.n - 1; a += 46) { if (a % 1840 === 0) yield; if (!route.kerb.subarray(a, a + 46).some((v, j) => v && !route.again((a + j) * route.step))) continue; const c = route.p[Math.min(route.n - 1, a + 23)]; stream.add({ x: c[0], z: c[2], r: 560, ground: 1, into: solid, *make() {
    const M = new Mesher(4), on = [], slab = [5, .6, 1, 1], kerb = [5, .9, 1, 1], Y = (g, y) => [g[0], y, g[2]];
    for (const sd of [-1, 1]) for (let i = a; i < Math.min(route.n - 1, a + 46); i++) { if (i === a) stop(on); if (route.again((i + .5) * route.step) || !paved(i, sd)) { stop(on); continue; }
      const wd = wide(i, sd), k0 = sd * (route.hw[i] + .02), k1 = sd * (route.hw[i + 1] + .02), g = sd * .13, w0 = k0 + sd * wd, w1 = k1 + sd * wd, s = i * 2, k = Math.floor(i / PLOT), plot = plots[sd < 0 ? 0 : 1].get(k), j = i - k * PLOT, drive = plot?.drive && j < 2, low0 = cross(i, sd), low1 = cross(i + 1, sd), h0 = low0 ? .03 : !paved(i - 1, sd) && !mid(i) && !(i && mid(i - 1)) || drive && j < 1 ? .02 : drive ? .03 : .135, h1 = low1 ? .03 : !paved(i + 1, sd) && !(i < route.n - 2 && mid(i + 2)) || drive && j < 1 ? .03 : j === PLOT - 1 && plots[sd < 0 ? 0 : 1].get(k + 1)?.drive ? .02 : .135; // the kerb drops at the ends and across each drive
      M.quad(pt(i, k0, -.1), pt(i + 1, k1, -.1), pt(i + 1, k1, h1), pt(i, k0, h0), [s, 0], [s + 2, 0], [s + 2, .2], [s, .2], kerb); M.quad(pt(i, k0, h0), pt(i + 1, k1, h1), pt(i + 1, k1 + g, h1), pt(i, k0 + g, h0), [s, 0], [s + 2, 0], [s + 2, .2], [s, .2], kerb); M.quad(pt(i, k0 + g, h0), pt(i + 1, k1 + g, h1), pt(i + 1, w1, h1 + .03), pt(i, w0, h0 + .03), [s, 0], [s + 2, 0], [s + 2, wd], [s, wd], slab); M.quad(pt(i, w0, -.6), pt(i + 1, w1, -.6), pt(i + 1, w1, h1 + .03), pt(i, w0, h0 + .03), [s, 0], [s + 2, 0], [s + 2, .2], [s, .2], kerb);
      if (!on[on.length - 1]?.open) step(on, wd / 2, ...pt(i, (k0 + w0) / 2 + g / 2, h0 + .015)); step(on, wd / 2, ...pt(i + 1, (k1 + w1) / 2 + g / 2, h1 + .015));
      if (!plot) continue; const G = (i, x, y) => { const p = pt(i, x, 0); return [p[0], land.height(p[0], p[2]) + y, p[2]]; };
      if (drive) { // tarmac, slabs or gravel up to the house, sometimes with a car on it
        const e = [5, plot.r * 7 % 1 < .35 ? .3 : .6, 1, 1]; for (let v = 0; v < 8; v += 2) { const q = [G(i, w0 + sd * v, .05), G(i + 1, w1 + sd * v, .05), G(i + 1, w1 + sd * (v + 2), .05), G(i, w0 + sd * (v + 2), .05)]; if (!v) { q[0] = pt(i, w0, h0 + .03); q[1] = pt(i + 1, w1, h1 + .03); } if (world.bare(...[0, 2].map(n => (q[2][n] + q[3][n]) / 2))) break; M.quad(...q, [s, v], [s + 2, v], [s + 2, v + 2], [s, v + 2], e); }
        if (j === 1 && plot.r * 13 % 1 < .5) { const A = G(i, w0 + sd * 2.4, 0), B = G(i, w0 + sd * 5, 0), l = Math.hypot(B[0] - A[0], B[2] - A[2]), X = (A[0] + B[0]) / 2, Z = (A[2] + B[2]) / 2; if (!world.bare(B[0], B[2]) && !near(X, Z)) car(M, X, Z, (B[0] - A[0]) / l, (B[2] - A[2]) / l, (A[1] + B[1]) / 2 + .06, (B[1] - A[1]) / l, plot.r * 29 % 1); } continue; }
      if (plot.kind !== 1 && plot.kind !== 3 || low0 || low1) continue; const r = plot.r, p = pt(i, w0 + sd * .12, 0), n = pt(i + 1, w1 + sd * .12, 0); if (near(p[0], p[2]) || near(n[0], n[2]) || through([p[0], p[2]], [n[0], n[2]], -.3)) continue; const u = pt(i, w0 + sd * .33, 0), v = pt(i + 1, w1 + sd * .33, 0), y0 = land.height(u[0], u[2]), y1 = land.height(v[0], v[2]), h = plot.kind === 1 ? .5 + r * .9 : r < .77 ? 1.0 : 1.6, e = plot.kind === 1 ? [1, r * 2.0, 0, 0] : [11, r, 0, 0], b0 = Math.min(y0, p[1]) - .3, b1 = Math.min(y1, n[1]) - .3, t0 = p[1] + .16 + h, t1 = n[1] + .16 + h;
      M.quad(Y(p, b0), Y(n, b1), Y(n, t1), Y(p, t0), [s, 0], [s + 2, 0], [s + 2, h + .3], [s, h + .3], e); M.quad(Y(u, b0), Y(v, b1), Y(v, t1), Y(u, t0), [s, 0], [s + 2, 0], [s + 2, h + .3], [s, h + .3], e); M.quad(Y(p, t0), Y(n, t1), Y(v, t1), Y(u, t0), [s, 0], [s + 2, 0], [s + 2, .2], [s, .2], plot.kind === 1 ? kerb : e);
      if (j === (plot.drive ? 2 : 0)) M.quad(Y(p, b0), Y(u, b0), Y(u, t0), Y(p, t0), [0, 0], [.21, 0], [.21, h + .3], [0, h + .3], e); if (j === PLOT - 1) M.quad(Y(n, b1), Y(v, b1), Y(v, t1), Y(n, t1), [0, 0], [.21, 0], [.21, h + .3], [0, h + .3], e);
    }
    on.main = 1; walks.set('r' + c[0] + ',' + c[2], on); yield; return M.empty ? null : new THREE.Mesh(M.geo(), hm); } }); }

  // ---- poles and wires
  const span = (list, r, make) => { for (const c of list) for (let i = 0; i < c.length; i += 2) stream.add({ x: c[i], z: c[i + 1], r, ground: r < 1500 ? 1 : 0, into: thin, *make() { const W = new Wires(), M = new Mesher(4), p = k => k >= 0 && k < c.length ? [c[k], land.height(c[k], c[k + 1]), c[k + 1]] : null; make(W, M, p(i), p(i + 2), p(i - 2)); yield; const g = new THREE.Group(), w = W.mesh(wm); if (w) g.add(w); if (!M.empty) g.add(new THREE.Mesh(M.geo(), hm)); return g; } }); };
  const arm = (a, b, z) => { const n = b || z || a, dx = n[0] - a[0], dz = n[2] - a[2], l = Math.hypot(dx, dz) || 1; return b ? [-dz / l, dx / l] : [dz / l, -dx / l]; };
  const pole = (M, a, h, e = [11, rnd(a[0], a[2]), 0, 0]) => post(M, a, a[1] - .8, a[1] + h, .13, e);
  span(data.p, 1000, (W, M, a, b, z) => { const n = arm(a, b, z), H = 9.2; pole(M, a, H); const c = u => [a[0] + n[0] * u, a[1] + H - .1, a[2] + n[1] * u]; W.line(c(-1.15), c(1.15), .11, 0); if (b) { const m = n; for (const u of [-1.1, 0, 1.1]) W.sag([a[0] + n[0] * u, a[1] + H + .12, a[2] + n[1] * u], [b[0] + m[0] * u, b[1] + H + .12, b[2] + m[1] * u], Math.hypot(b[0] - a[0], b[2] - a[2]) * .012, .022); } });
  span((data.pp || []).map(p => [p[0], p[1]]), 700, (W, M, a) => pole(M, a, 7.6));
  // telegraph poles down one side of the villages and many of the lanes, with a wire between them and one or two to the houses
  { let last = null, i = 20; for (; i < route.n - 20; i += 21) { const blk = Math.floor(i / 420), on = K(i) || rnd(blk, 9) < .38, sd = rnd(blk, 4) < .5 ? 1 : -1, p = pt(i, sd * (route.hw[i] + (K(i) ? 1.9 : 1.7)), 0); if (!on || near(p[0], p[2]) || route.again(i * 2) || world.bare(p[0], p[2]) || corner(p[0], p[2])) { last = last && i - last.i < 30 && on ? last : null; if (!on) last = null; continue; } const L = last && last.sd === sd ? last : null, P = p, b = data.b, me = { i, sd, p }; last = me; stream.add({ x: p[0], z: p[2], r: 620, ground: 1, into: thin, *make() {
      const W = new Wires(), M = new Mesher(4), y = Math.min(P[1], land.height(P[0], P[2])), H = 7.4, top = [P[0], y + H, P[2]]; pole(M, [P[0], y, P[2]], H); post(M, [P[0], 0, P[2]], y + H - .45, y + H - .25, .2, [4, .85, 0, 0]); if (L) { const yb = Math.min(L.p[1], land.height(L.p[0], L.p[2])); W.sag([P[0], y + H - .3, P[2]], [L.p[0], yb + H - .3, L.p[2]], .45, .018); }
      if (K(i)) { let n = 0; for (const t of [tile(P[0], P[2])]) for (const h of t.b) { if (h[0] || n > 3) continue; const R = h[3], d = Math.hypot(R[0] - P[0], R[1] - P[2]); if (d > 9 && d < 34 && rnd(R[0], 5) < .6) { W.sag(top, [R[0], land.height(R[0], R[1]) + 5, R[1]], .5, .012, 5); n++; } } } yield; const g = new THREE.Group(), w = W.mesh(wm); if (w) g.add(w); g.add(new THREE.Mesh(M.geo(), hm)); return g; } }); } }

  const kit = { solid, flat, thin, hm, sm, wm, box, post, car, bx, rect, rnd, near, pt, live, Wires, Mesher, walls, roof, boardMat: t => { const m = boardMat(); m.uniforms.uT.value = t; return m; } };
  if (later) world.later.push(data); else world.later = []; world.things = data; yield; makeVillage(world, kit, made); yield; makeStreet(world, kit, high); yield; if (makeSigns) yield* makeSigns(world, kit, street); yield; makeAdverts(world, kit); yield; yield* makeLandmarks(world, kit, data, street); if (route.circuit) yield* makeCourse(world, kit, street);
  return { solid, flat, live };
}
