// Life in the towns: people who walk along the pavements, stop for a chat or a look at the phone, and sit on the benches,
// and cars that drive on the road (traffic.js). The people are six figures (data/folk*.bin), each baked in all its poses with the cloth hanging as it does in that pose;
// the graphics chip picks the points itself, so that everybody of one degree of detail is drawn in one go.
//   Where people can be comes from whatever lays the pavements: world.walks is a Map of lists of lines, each line a list of
//   points [x, y, z] along the middle of a pavement; a line may carry `half`, half the width of a narrow one, and a list
//   may carry `main` (the pavements of the road that is ridden, where most people go). world.seats is a Map of lists of [x, y, z, fx, fz]: benches, where y is
//   the ground and (fx, fz) the way you look when you sit there.
//   How much: world.q.life = [cars, people], the most drawn at once.
import * as THREE from './lib/three.module.min.js';
import { mat, mode, COMMON, SHADOW, LIGHT } from './glsl.js';
import { gunzip } from './decode.js';
import { Traffic } from './traffic.js';

const WALK = 16, TW = 1024; // poses of a step; width of the pictures that hold the points
const SKIN = [[.52, .30, .20], [.44, .24, .15], [.60, .38, .27], [.33, .17, .10], [.13, .065, .04]], HAIR = [[.018, .012, .009], [.045, .026, .015], [.10, .055, .026], [.26, .17, .08], [.30, .29, .28]];
const TOPS = [[.62, .62, .60], [.62, .62, .60], [.028, .045, .11], [.10, .22, .36], [.40, .05, .045], [.55, .40, .10], [.08, .20, .13], [.50, .24, .20], [.035, .035, .04], [.32, .42, .50], [.52, .47, .36], [.30, .10, .22]];
const LOWS = [[.30, .24, .16], [.40, .35, .26], [.045, .06, .10], [.03, .035, .05], [.09, .11, .15], [.16, .17, .13], [.45, .44, .40], [.10, .07, .05]];
const HOWMUCH = q => q.life || [[4, 10], [6, 20], [10, 40], [14, 60]][q.level];
const pick = a => a[Math.floor(Math.random() * a.length)], clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const POINTS = /* glsl */`uniform highp isampler2D uFolk; uniform highp usampler2D uTris; uniform ivec4 uN; // points of a figure, poses, corners of its triangles
in vec4 iPos; in vec4 iTurn; in vec4 iAnim; in vec4 iTop; in vec4 iLow; // place and size; heading, turn of the head, chance; two poses and how far between them, who it is
uniform vec4 uNeck[6]; uniform float uWrist[6];
ivec4 point(int who,int pose,int id){ int i=(who*uN.y+pose)*uN.x+id; return texelFetch(uFolk,ivec2(i&${TW - 1},i>>${Math.log2(TW)}),0); }
vec3 unpackN(int w){ w+=32768; vec2 e=vec2(w>>8,w&255)/127.-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
vec3 person(out vec3 n,out vec3 rest,out int part){
  int w=int(iAnim.w+.5),who=w&7,k=who*uN.z+gl_VertexID; int id=int(texelFetch(uTris,ivec2(k&${TW - 1},k>>${Math.log2(TW)}),0).r); ivec4 m=point(who,uN.y-1,id); rest=vec3(m.xyz)/8000.; part=m.w;
  if(part==6&&(w&8)==0||part==7&&(w&16)==0){ n=vec3(0.,1.,0.); return vec3(0.); }
  ivec4 a=point(who,int(iAnim.x),id),b=point(who,int(iAnim.y),id); vec3 p=mix(vec3(a.xyz),vec3(b.xyz),iAnim.z)/8000.; n=normalize(mix(unpackN(a.w),unpackN(b.w),iAnim.z));
  vec2 at=rest.xz-vec2(0.,uNeck[who].z); if(part==5&&(w&8)!=0) p.xz-=at*.16*smoothstep(.045,.07,rest.y-uNeck[who].w); // hair lies flat under a hat
#ifdef COLD
  if(part==6){ float l=length(at); if(l>.135){ p.xz-=at*(1.-.122/l); p.y-=.012; } } // a woolly hat has no brim
  if(part==0&&rest.y<uNeck[who].w-.13){ float x=abs(rest.x); p+=n*.011*(x>.17?smoothstep(uWrist[who]+.004,uWrist[who]-.012,x):smoothstep(uNeck[who].w*.53,uNeck[who].w*.45,rest.y)*smoothstep(.10,.16,rest.y)); } // thick sleeves and trousers over bare arms and legs
#endif
  float h=smoothstep(uNeck[who].y,uNeck[who].y+.09,rest.y+.9*max(0.,uNeck[who].z-rest.z))*step(abs(rest.x),.3); if(part==7) h=0.; if(h>0.){ float t=iTurn.z*h,c=cos(t),s=sin(t); vec2 o=vec2(0.,uNeck[who].z); mat2 r=mat2(c,-s,s,c); p.xz=r*(p.xz-o)+o; n.xz=r*n.xz; }
  // a figure looks along -z; turn that to its heading
  mat2 q=mat2(-iTurn.y,iTurn.x,-iTurn.x,-iTurn.y); n.xz=q*n.xz; p.xz=q*p.xz; return iPos.xyz+p*iPos.w; }`;
export const VS = POINTS + `out vec3 vP; out vec3 vN; out vec3 vR; flat out int vK; flat out vec4 vT; flat out vec4 vL; flat out float vD; flat out vec3 vE; flat out float vH;
void main(){ int who=int(iAnim.w+.5)&7; vH=uNeck[who].z-.085; vP=person(vN,vR,vK); vT=iTop; vL=iLow; vD=iTurn.w; vE=vec3(uNeck[who].x,uNeck[who].w,float(who)); gl_Position=projectionMatrix*toEye(vP); }`;
export const DV = POINTS + 'void main(){ vec3 n,r; int k; gl_Position=projectionMatrix*toEye(person(n,r,k)); }';
export const FS = COMMON + SHADOW + LIGHT + /* glsl */`in vec3 vP; in vec3 vN; in vec3 vR; flat in int vK; flat in vec4 vT; flat in vec4 vL; flat in float vD; flat in vec3 vE; flat in float vH; uniform vec3 uSkin[5]; uniform vec3 uHair[5]; uniform float uMouth[6]; uniform float uWrist[6];
vec3 puffed(vec3 n,float h){ vec3 a=dFdx(vP),b=dFdy(vP),x=cross(b,n),y=cross(n,a); float d=dot(a,x); vec3 g=dFdx(h)*x+dFdy(h)*y; float l=length(g),m=abs(d)*.8; if(!(m>1e-12)) return n; if(l>m) g*=m/l; /* seen from very close the sums are rough: never tip over */ return normalize(abs(d)*n-sign(d)*g); }
float ln_(float d,float w,float px){ return smoothstep(w+px,w*.4,d)*smoothstep(.010,.003,px); } // a seam, gone before it gets too thin to draw
void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP),c; float dv=dot(n,v); bool inside=dv<-.3; if(inside) n=-n; else if(dv<.02) n=normalize(n+v*(.02-dv)); /* a rounded edge is not the inside of a sleeve */ int who=int(vE.z+.5); bool old=who==1,dress=who==2,male=who<2||who==4; float r=.85,ao=mix(.55,1.,smoothstep(0.,.9,vR.y)),hh=0.,sk=0.,near=1.-smoothstep(.004,.014,length(fwidth(vR))); vec3 skin=uSkin[int(vT.w)],hair=uHair[int(vL.w)%8]; float px=length(fwidth(vR));
  bool cold=false; int kind=int(vL.w)/8; // 7: on a run
#ifdef COLD
  cold=vK==0&&vR.y<vE.y-.13&&abs(vR.x)<uWrist[who]; // long sleeves and trousers over bare arms and legs; the hands stay bare
  if(vK==0&&vR.y<vE.y*.45) cold=true;
#endif
  vec3 coat=kind==7?vT.rgb*.85:mix(vec3(dot(vT.rgb,vec3(.3,.6,.1))),vT.rgb,.75)*.42; if(cold){ c=vR.y>vE.y*.5?coat:vL.rgb*.6; r=.85; } else if(vK==0&&abs(vR.x)<.19&&vR.y<vE.y*(dress?.835:.868)&&vR.y>vE.y*.50) c=vR.y>vE.y*.70||dress?vT.rgb:vL.rgb; /* under the clothes */ else if(vK==0){ sk=1.; c=skin; r=.7; float up=vR.y-vE.y,x=abs(vR.x),f=(vR.z-vH)/.12; c*=.81+.19*vnoise(vR.xy*31.+vR.z*17.);
    if(vR.z<-.05&&up>-.16){ float s=px+.0010; // the face: cheeks and nose, sockets, eyes with a lid and an iris, brows, lips
      float mo=up-uMouth[who]; c*=mix(vec3(1.),vec3(1.10,.84,.80),.8*(smoothstep(.028,.0,length(vec2(x-.041,up+.036)))+smoothstep(.016,.0,length(vec2(vR.x,up+.034))))); c*=mix(1.,.80,smoothstep(.024+s,.0,length(vec2((x-vE.x)/1.35,up-.006)))); c*=1.-.25*smoothstep(.010,.0,length(vec2(vR.x*.7,up+.047)));
      vec2 e=vec2(x-vE.x,up+.0005); float fade=smoothstep(.0045,.0012,px),in_=1.-smoothstep(.80,1.12+px*40.,length(e/vec2(.0125,.0046))); c=mix(c,vec3(.045,.03,.022),in_*mix(.75,.92,fade)); // where the eyes are: from afar only something dark
      c=mix(c,vec3(.02,.014,.01),.75*fade*smoothstep(.0018+px*.5,.0004,abs(e.y-.0056+e.x*e.x*20.))*step(abs(e.x),.0150)); float bd=length(vec2((x-vE.x-.002)/.020,(up-.0205+max(0.,x-vE.x)*.25)/(male?.0040:.0030))); c=mix(c,hair*.7+skin*.08,(male?.75:.62)*(1.-smoothstep(.6,1.25+px*50.,bd)));
      vec2 m=vec2(vR.x/.0235,mo/.0078); c=mix(c,skin*(male?vec3(.88,.58,.55):vec3(1.05,.46,.45)),.8*(1.-smoothstep(.7,1.15+px*50.,length(m)))); c*=1.-.50*smoothstep(.0012+px*.4,.0002,abs(mo-vR.x*vR.x*7.))*step(abs(vR.x),.023); }
    if(male&&up>-.15) c=mix(c,hair*.9+skin*.25,(vD>.45?.50:.14)*smoothstep(-.044,-.064,up)*smoothstep(.07,-.02,vR.z-vH)*(1.-smoothstep(.9,.6,length(vec2(vR.x/.027,(up-uMouth[who])/.010))))*(.6+.6*vnoise(vR.xy*700.))); // a beard, or a chin shaved this morning
    // the skin under the hair is dark, so that nothing light shows between
    float line=(old?.099:who==4?.079:male?.075:.076)-(male?.04:.080)*clamp((x-.045)/.03,0.,1.)-clamp((f-.55)/.35,0.,1.)*(male?.105:.13),h=smoothstep(.0,.008+px,up-line)*step(-.17,up)*step(x,.13); c=mix(c,hair*.6,h*(old?.6:.95)); sk*=1.-h; ao*=1.-.25*smoothstep(.030,.0,abs(up-line+.012))*(1.-h); if(up<-.10) ao*=.80; }
  else if(vK==1){ vec2 e=vec2(abs(vR.x)-vE.x,vR.y-vE.y); float l=length(e),w=px*.6; vec3 iris=mix(vec3(.050,.026,.012),vec3(.09,.14,.17),step(.62,fract(vD*7.3+vT.w*.31))*step(vT.w,2.5)); c=mix(vec3(.46,.43,.40),iris*(.6+60.*l),1.-smoothstep(.0056-w,.0060+w,l)); c=mix(c,vec3(.006),1.-smoothstep(.0024-w,.0028+w,l)); c*=.45+.55*smoothstep(.0055,-.001,e.y); r=.18; ao*=.8; }
  else if(vK==2){ c=vT.rgb; float t=.5; if(vD>.66&&(who==0||who==3)){ t=smoothstep(-px*9.,px*9.,sin(vR.y*${(Math.PI * 2 / .062).toFixed(1)})*.05); t=mix(t,.5,smoothstep(.012,.035,px)); c=mix(c,mix(vec3(.66),vec3(.05,.07,.13),step(.4,dot(vT.rgb,vec3(.34)))),t); } else if(old&&vD>.4){ vec2 q=abs(fract(vec2(vR.x,vR.y)*16.)-.5); c*=1.-.45*smoothstep(.12+px*16.,.08,min(q.x,q.y))*smoothstep(.03,.01,px); } }
  else if(vK==3){ c=dress?mix(vT.rgb,vL.rgb,step(.55,vD)):vL.rgb; if(dress&&vD<.35){ float a=vnoise(vR.xy*38.+vD*90.); c=mix(c,vec3(.62,.60,.55),smoothstep(.62,.70,a)*smoothstep(.02,.006,px)); } }
  else if(vK==4){ bool sport=vD<.5; float y=vR.y; c=sport?mix(vec3(.50),vL.rgb*.5+.02,step(.3,fract(vD*13.))):mix(vec3(.05,.035,.025),vec3(.16,.08,.035),step(.75,vD)); if(y<(sport?.026:.012)) c=sport?vec3(.52):vec3(.025); else if(sport&&!dress){ float k=vR.z-vH; c=mix(c,vec3(.55),smoothstep(.35,.25,abs(fract(vR.z*75.)-.5))*step(abs(k+.065),.032)*step(.052,y)*smoothstep(.006,.002,px)); } r=sport?.8:.45; }
  else if(vK==5){ float up=vR.y-vE.y,a=atan(vR.x,vR.z-vH-.085),l=male?22.:15.; vec2 q=vec2(a*l,up*(male?26.:7.)+a*2.); float st=vnoise(q)*.6+vnoise(q*vec2(2.9,1.7))*.4; st=mix(.5,st,smoothstep(.012,.003,px)); c=hair*(.42+1.05*st+.35*smoothstep(-.05,.13,up)); hh+=st*.0018*near; ao*=.60+.40*smoothstep(-.16,.08,up); r=.78; if(old) c=mix(c,vec3(.30),.3); }
  else if(vK==6){ c=vD<.6?vec3(.46,.36,.20):vec3(.5,.48,.44); c*=.86+.14*sin(vR.y*420.)*smoothstep(.006,.002,px); float b=vR.y-vE.y; if(b>.062&&b<.088&&length(vR.xz)<.17) c=vec3(.03,.03,.035); }
  else { c=vD<.5?vec3(.24,.13,.06):vec3(.42,.33,.20); r=.6; }
#ifdef COLD
  if(vK==6) c=vec3(.035,.035,.042)*(.8+.4*vnoise(vR.xy*90.)); // wool
  if(vK==2) c=coat; else if(vK==3) c=dress&&vD<.55?coat:vL.rgb*.6;
#endif
  // folds in the cloth (children-britain.js paints costumes just before this line), seams, hems and pockets: out of the armpits, round the waist, behind the knees
  if(vK==2){ float y=vR.y/vE.y,x=abs(vR.x); bool shirt=old||who==0&&vD<.24; if(shirt&&vR.z<0.){ c*=1.-.35*ln_(abs(x-.017),.0014,px); vec2 q=vec2(vR.x,fract(vR.y*11.)/11.-.045); c=mix(c,vec3(.55),smoothstep(.0055,.0040,length(q))*smoothstep(.006,.002,px)); } if(who==4&&vD>.5) c=mix(c,vT.rgb*.35+.01,smoothstep(-px,px,y-.775)); if(who==4) c*=1.-.35*max(ln_(abs(y-.565),.0016,px),ln_(abs(y-.895),.0014,px)); if(who==5&&vR.z<vH+.10){ float o=.030+.055*smoothstep(.52,.86,y)*(1.-smoothstep(.86,.90,y)); c=mix(c,mix(vec3(.52,.50,.46),vec3(.05,.06,.10),step(.6,vD)),smoothstep(-px,px,o-x)); c*=1.-.45*ln_(abs(x-o-.003),.0030,px); } if(who==0&&vD>=.24&&vD<.46) c=mix(c,dot(c,vec3(.33))>.2?vec3(.035,.055,.12):vec3(.60,.57,.50),smoothstep(-px,px,.0235-abs(y-.775)*vE.y)); 
    c*=1.-.30*ln_(abs(y-.878),.0020,px); vec2 q=vec2(x-.17,vR.y-vE.y*.80); float d=length(q); hh+=.007*(vnoise(q/max(d,1e-3)*2.4+vec2(sign(vR.x)*7.+vD*9.,d*8.))-.5)*smoothstep(.30,.06,d)+.003*(vnoise(vec2(vR.x*7.+vD*30.,vR.y*30.+vnoise(vR.xy*6.)*3.))-.5)*smoothstep(.76,.62,y); }
  if(vK==3){ float y=vR.y/vE.y; if(!dress){ hh+=.007*(vnoise(vec2(vR.x*6.+vR.z*9.,vR.y*26.+vD*20.))-.5)*(smoothstep(.10,.0,abs(y-.30))+smoothstep(.06,.0,abs(y-.51))+smoothstep(.12,.0,y-.03)); c*=1.-.35*ln_(abs(vR.z),.0016,px)*step(.10,abs(vR.x)); if(dot(vL.rgb,vec3(.33))<.12) c*=mix(vec3(1.),vec3(1.5,1.55,1.6),smoothstep(.34,.12,abs(y-.38))*smoothstep(.02,-.06,vR.z)*.55); }
    else hh+=.005*(vnoise(normalize(vR.xz+1e-5)*3.4+vec2(vR.y*1.3,vD*20.))-.5)*smoothstep(.62,.40,y); }
  if(inside&&(vK==2||vK==3)) ao*=.40; // the inside of a sleeve or a hem
  if(vK==2||vK==3||hh!=0.) n=puffed(n,hh*near);
  if(vK==2||vK==3){ float f=vnoise(vec2(vR.x*22.+vD*50.,vR.y*7.))-.5; ao*=1.-.22*f*smoothstep(.03,.008,px); n=normalize(n+vec3(f*.18,0.,f*.10)); }
  float s=castShadow(vP,n); vec3 o; if(sk>.5){ vec3 w=vec3(.34,.15,.09),l=clamp((vec3(dot(n,uSun))+w)/(1.+w),0.,1.); o=c/PI*(uSunCol*l*s+skyIrr(n)*ao)+uSunCol*s*.010*pow(max(dot(n,normalize(uSun+v)),0.),14.)*step(0.,dot(n,uSun)); } else { o=shade(c,n,v,r,0.,s,ao); if(vK==2||vK==3) o+=c*.35*pow(1.-clamp(dot(n,v),0.,1.),3.)*(uSunCol*s*.06+skyIrr(n)*.25); }
  outColor=vec4(haze(o,vP),1.); }`;

export async function read(file) { // one file: a header, then for each degree of detail the points as differences and the triangles
  const res = await fetch(new URL('data/' + file, import.meta.url)); if (!res.ok) throw new Error(file + ' ' + res.status); const b = await gunzip(new Uint8Array(await res.arrayBuffer())), dv = new DataView(b.buffer, b.byteOffset), n = dv.getUint32(0, true), info = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let o = 4 + n;
  const MANY = info.who.length; info.lod.forEach(l => {
    const V = l.v, F = l.f, N = MANY * F * V * 4, lo = b.subarray(o, o + N), hi = b.subarray(o + N, o + 2 * N); o += 2 * N; const H = Math.ceil(MANY * F * V / TW), out = new Int16Array(TW * H * 4);
    let i = 0; for (let w = 0; w < MANY; w++) for (let f = 0; f < F; f++) for (let c = 0; c < 4; c++) { let a = 0; for (let v = 0; v < V; v++, i++) { a = (a + ((lo[i] | hi[i] << 8) << 16 >> 16)) << 16 >> 16; const at = ((w * F + f) * V + v) * 4 + c, was = f > 0 && f < F - 1 ? out[at - V * 4] : 0; out[at] = a + was; } }
    const T = l.t * 3, K = Math.ceil(MANY * T / TW), tri = new Uint16Array(TW * K); for (let k = 0; k < MANY * T; k++) tri[k] = b[o + 2 * k] | b[o + 2 * k + 1] << 8; o += 2 * MANY * T;
    const tex = (d, h, f, t, i) => { const x = new THREE.DataTexture(d, TW, h, f, t); x.internalFormat = i; x.minFilter = x.magFilter = THREE.NearestFilter; x.unpackAlignment = 1; x.needsUpdate = true; return x; };
    l.points = tex(out, H, THREE.RGBAIntegerFormat, THREE.ShortType, 'RGBA16I'); l.tris = tex(tri, K, THREE.RedIntegerFormat, THREE.UnsignedShortType, 'R16UI');
  });
  return info;
}

export class People {
  static async load(world, files) {
    const p = new this(); p.w = world; p.all = []; p.max = this.MANY?.[world.q.level] ?? HOWMUCH(world.q)[1]; const low = world.q.level === 0; p.reach = low ? 70 : 150; const [far, fine] = files || await Promise.all([read('folk.bin'), low ? null : read('folk-fine.bin')]); p.who = far.who;
    p.sets = (low ? [far.lod[0], far.lod[1]] : [fine.lod[0], far.lod[0], far.lod[1]]).map((l, i) => p.set(l, (low ? [4, p.max] : [world.q.level > 1 ? 14 : 8, 24, p.max])[i])); p.step = low ? [25, 1e9] : [world.q.level > 1 ? 19 : 13, 45, 1e9]; p.tris = far.lod[1].t; return p;
  }
  shaders() { return [VS, FS, DV]; }
  set(l, MAX) {
    const [vs, fs, dv] = this.shaders().map((s, i) => mode.cold && i !== 1 ? '#define COLD 1\n' + s : s);
    const g = new THREE.InstancedBufferGeometry(), neck = this.who.map(w => new THREE.Vector4(Math.abs(w.eye[0]), w.eye[1] - .115, w.eye[2] + .085, w.eye[1])); for (const k of ['iPos', 'iTurn', 'iAnim', 'iTop', 'iLow']) { const q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); } g.setDrawRange(0, l.t * 3); g.instanceCount = 0;
    const uniforms = { uFolk: { value: l.points }, uTris: { value: l.tris }, uN: { value: new THREE.Vector4(l.v, l.f, l.t * 3, 0) }, uNeck: { value: neck }, uSkin: { value: SKIN.map(c => new THREE.Vector3(...c)) }, uHair: { value: HAIR.map(c => new THREE.Vector3(...c)) }, uMouth: { value: this.who.map(w => w.mouth) }, uWrist: { value: this.who.map(w => w.wrist) } };
    const o = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, uniforms, vertexShader: vs, fragmentShader: fs })); o.userData.depth = mat({ side: THREE.DoubleSide, uniforms, vertexShader: dv, fragmentShader: 'void main(){ outColor=vec4(1.); }' }); o.userData.cast = this.w.q.level > 0; o.userData.castMax = 1; o.frustumCulled = false; o.visible = false; this.w.scene.add(o); return { o, g, MAX };
  }
  // the pavements close enough to be seen, measured once a second
  near(p) { const out = []; let sum = 0, pull = 0; for (const lines of this.w.walks?.values() || []) for (const L of lines) { if (L.length < 2) continue; const m = L[L.length >> 1]; if (Math.hypot(m[0] - p.x, m[2] - p.z) > this.reach + 90) continue; if (!L.way) { let s = 0; L.way = L.map((q, i) => i ? s += Math.hypot(q[0] - L[i - 1][0], q[2] - L[i - 1][2]) : 0); L.len = s; } if (L.len < 8) continue; L.pull = L.len * (lines.main ? 6 : 1); out.push(L); sum += L.len; pull += L.pull; } this.lines = out; this.sum = sum; this.pull = pull; return out; }
  on(L, s, o = {}) { let i = 0, j = L.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (L.way[m] <= s) i = m; else j = m; } const a = L[i], b = L[j], l = L.way[j] - L.way[i] || 1, t = clamp((s - L.way[i]) / l, 0, 1); o.x = a[0] + (b[0] - a[0]) * t; o.y = a[1] + (b[1] - a[1]) * t; o.z = a[2] + (b[2] - a[2]) * t; o.fx = (b[0] - a[0]) / l; o.fz = (b[2] - a[2]) / l; return o; }
  dress(m) { const who = pick(mode.cold ? [0, 1, 2, 3, 3, 4, 4, 4, 5, 5, 5] : [0, 0, 1, 2, 2, 3, 3, 4, 4, 5, 5]), old = who === 1, she = who === 2 || who === 3 || who === 5, dark = Math.random() > .8; return Object.assign(m, { who, hat: !mode.cold && Math.random() < (old ? .4 : .16), bag: she ? Math.random() < .55 : Math.random() < .12, size: .95 + Math.random() * .09, d: Math.random(), top: pick(TOPS), low: pick(LOWS), skin: dark ? 3 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 3), hair: old || who === 5 && Math.random() < .4 ? 4 : Math.floor(Math.random() * (dark ? 2 : 4)), pace: (old ? .95 : 1.22) + Math.random() * .22, ph: Math.random(), yaw: 0, look: Math.random() < .6 }); }
  add(p, first, ride) {
    const o = {}, seats = []; if (Math.random() < .3) for (const l of this.w.seats?.values() || []) for (const b of l) { const d = Math.hypot(b[0] - p.x, b[2] - p.z); if (d < this.reach && (first || d > this.reach * .6) && !this.all.some(m => m.seat === b)) seats.push(b); }
    if (seats.length) { const b = pick(seats); this.all.push(this.dress({ seat: b, kind: 3, x: b[0], y: b[1], z: b[2], fx: b[3], fz: b[4] })); return; }
    for (let k = 0; k < 8; k++) {
      let r = Math.random() * this.pull, L = null; for (const l of this.lines) if ((r -= l.pull) < 0) { L = l; break; } if (!L) return; const s = Math.random() * L.len, q = this.on(L, s, o), d = Math.hypot(q.x - p.x, q.z - p.z), ahead = (q.x - p.x) * ride.fx + (q.z - p.z) * ride.fz; if (d > this.reach || !first && (d < this.reach * .55 || ahead < 0)) continue;
      if (this.all.some(m => Math.hypot(m.x - q.x, m.z - q.z) < 1.6)) continue; const way = Math.random() < .5 ? 1 : -1, still = Math.random();
      if (still < .22) { // two who stopped to talk
        const a = Math.random() * 6.283, x = Math.cos(a) * .42, z = Math.sin(a) * .42; for (const e of [-1, 1]) if (this.all.length < this.max) this.all.push(this.dress({ kind: e > 0 ? 1 : pick([1, 2]), L, x: q.x + x * e, y: q.y, z: q.z + z * e, fx: -Math.cos(a) * e, fz: -Math.sin(a) * e, chat: 1 })); return; }
      if (still < .34) { const e = Math.random() < .5 ? 1 : -1, h = Math.min(.4, (L.half ?? 9) - .3); this.all.push(this.dress({ kind: 1 + Math.floor(Math.random() * 3) % 3, L, x: q.x - q.fz * h * e, y: q.y, z: q.z + q.fx * h * e, fx: q.fz * e, fz: -q.fx * e, phone: 1 })); return; }
      const pair = Math.random() < .35, one = this.dress({ kind: 0, L, s, way, side: pair ? .02 : .32 + Math.random() * .1 }); this.all.push(one); if (pair && this.all.length < this.max) { const two = this.dress({ kind: 0, L, s: s + .15, way, side: .62 }); two.pace = one.pace; this.all.push(two); } for (const m of [one, this.all[this.all.length - 1]]) this.walk(m, 0); return;
    }
  }
  walk(m, dt) {
    m.s += m.pace * dt * m.way; m.ph = (m.ph + m.pace * dt / ((m.stride || this.who[m.who].stride) * m.size)) % 1; const L = m.L, q = m.q ||= {};
    if (m.s < .3 && m.way < 0 || m.s > L.len - .3 && m.way > 0) { // the end: on along the next pavement if there is one, or back
      const e = L[m.way > 0 ? L.length - 1 : 0]; let to = null; for (const K of this.lines) if (K !== L) for (const [i, w] of [[0, 1], [K.length - 1, -1]]) if (Math.hypot(K[i][0] - e[0], K[i][2] - e[2]) < 2.5 && Math.abs(K[i][1] - e[1]) < .5) to = [K, w]; if (to) { m.L = to[0]; m.way = to[1]; m.s = m.way > 0 ? .3 : m.L.len - .3; } else m.way *= -1; }
    this.on(m.L, clamp(m.s, 0, m.L.len), q); const side = Math.min(m.side, (m.L.half ?? 9) - .3), x = q.x - q.fz * side * m.way, z = q.z + q.fx * side * m.way, k = dt ? 1 - Math.exp(-dt * 3) : 1, f = [q.fx * m.way, q.fz * m.way]; m.x = m.x === undefined || !dt ? x : m.x + (x - m.x) * Math.min(1, dt * 4); m.z = m.z === undefined || !dt ? z : m.z + (z - m.z) * Math.min(1, dt * 4); m.y = q.y;
    if (!dt) [m.fx, m.fz] = f; else { const a = Math.atan2(m.fx * f[1] - m.fz * f[0], m.fx * f[0] + m.fz * f[1]) * k, c = Math.cos(a), s = Math.sin(a); [m.fx, m.fz] = [m.fx * c - m.fz * s, m.fz * c + m.fx * s]; }
  }
  get busy() { return 1; }
  frame(m) { // two poses and how far it is from one to the other
    if (m.kind === 0) { const f = m.ph * WALK, a = Math.floor(f) % WALK; return [a, (a + 1) % WALK, f - Math.floor(f)]; }
    let a = WALK + (m.kind === 3 ? 6 : (m.kind - 1) * 2 % 6); if (m.kind === 1 && m.d > .55) a = WALK + 2; if (m.kind === 2) a = m.phone ? WALK + 4 : WALK + 2; return [a, a + 1, .5 + .5 * Math.sin(this.t * (.5 + m.d * .5) + m.d * 40)];
  }
  update(dt, ride) {
    const p = this.w.focus, me = ride; this.t = (this.t || 0) + dt; if ((this.scan = (this.scan ?? 0) - dt) <= 0 || !this.lines) { this.scan = 1; this.near(p); } const want = Math.min(this.max, Math.round(this.sum / 26 * this.busy));
    if (!this.begun && this.sum) { this.begun = true; for (let k = 0; k < want * 2 && this.all.length < want; k++) this.add(p, true, me); } else if (this.all.length < want && (this.gap = (this.gap || 0) - dt) < 0) { this.gap = .35; this.add(p, false, me); }
    let left = this.w.q.level ? 1e9 : 6000 - (this.w.cars.movers?.length || 0) * 900; const show = [];
    for (let i = this.all.length; i--;) { const m = this.all[i]; if (!m.seat && !this.lines.includes(m.L)) { this.all.splice(i, 1); continue; } if (m.kind === 0) this.walk(m, dt); const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d > this.reach + 25 || d > 30 && dx * me.fx + dz * me.fz < -12) { this.all.splice(i, 1); continue; } show.push([d, m, dx, dz]); }
    this.draw(show, dt, left);
  }
  // the nearest get the finest figures, as many as there is room for
  draw(show, dt, left = 1e9) {
    const at = this.sets.map(() => 0); show.sort((a, b) => a[0] - b[0]); for (const [d, m, dx, dz] of show) {
      if ((left -= this.tris) < 0) break; let k = this.step.findIndex(v => d < v || v === 0); if (k < 0) k = this.sets.length - 1; while (k < this.sets.length - 1 && at[k] >= this.sets[k].MAX) k++; const S = this.sets[k], i = at[k]; if (i >= S.MAX) continue; at[k]++;
      // some turn their head to the cyclists going by
      let yaw = 0; if (m.look && d < 22) { yaw = Math.atan2(m.fx * -dz - m.fz * -dx, m.fx * -dx + m.fz * -dz); yaw = Math.abs(yaw) > 1.9 ? 0 : clamp(yaw, -1.1, 1.1); } else if (m.chat) yaw = .15 * Math.sin(this.t * .7 + m.d * 9); m.yaw += (yaw - m.yaw) * Math.min(1, dt * 3);
      const [a, b, t] = this.frame(m);
      const A = S.g.attributes; A.iPos.setXYZW(i, m.x, m.y, m.z, m.size); A.iTurn.setXYZW(i, m.fx, m.fz, m.yaw, m.d); A.iAnim.setXYZW(i, a, b, t, m.who + (m.hat ? 8 : 0) + (m.bag ? 16 : 0) + (m.flag || 0)); A.iTop.setXYZW(i, ...m.top, m.skin); A.iLow.setXYZW(i, ...m.low, m.hair);
    }
    this.sets.forEach((S, k) => { S.o.visible = at[k] > 0; S.o.userData.vis = undefined; if (at[k] || S.g.instanceCount) { S.g.instanceCount = at[k]; for (const n in S.g.attributes) S.g.attributes[n].needsUpdate = true; } });
  }
}

export class Life {
  static async load(ride) { const l = new Life(); l.r = ride; l.traffic = ride.w.route.place.traffic === false ? null : new Traffic(ride); if (ride.w.day && ride.w.route.place.live) l.people = await (await import('./people-britain.js')).Villagers.load(ride.w); else { const files = await Promise.all([read('folk.bin'), ride.w.q.level ? read('folk-fine.bin') : null]); l.people = await People.load(ride.w, files); l.cafes = await (await import('./cafe.js')).Patrons.load(ride.w, files); if (ride.w.beach?.length) { const { Bathers, Gulls } = await import('./beach.js'); l.beach = await Bathers.load(ride.w, files); l.gulls = new Gulls(ride.w); } } if (ride.w.route.place.left && !ride.w.route.circuit) l.tractors = new (await import('./tractors-britain.js')).Tractors(ride.w); if (mode.fest === 'halloween') l.kids = await (await import('./children-britain.js')).Kids.load(ride.w, l.people.files); return l; }
  update(dt) { const r = this.r; this.traffic?.update(dt); const a = r.w.route.at(r.s, this.a ||= {}), f = this.f ||= {}; f.fx = a.fx * r.dir; f.fz = a.fz * r.dir; this.people.update(dt, f); this.beach?.update(dt, f); this.cafes?.update(dt, f); this.gulls?.update(dt); this.kids?.update(dt, f); this.tractors?.update(dt, { s: r.s, dir: r.dir }); }
  follow(was, to, dir) { this.traffic?.follow(was, to, dir); this.tractors?.follow(); }
}
