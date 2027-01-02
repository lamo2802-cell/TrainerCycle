// The roads around Broughton: worn grey tarmac with grass right up to it, dashed white lines down the middle of the wider
// roads and none on the lanes. Widths and lines come from the road's class, held in the street file as [from, to, width, line].
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT, WET } from './glsl.js';
import { trackDefs } from './ground-britain.js';
import { CHUNK } from './road.js';
import { drain } from './stream.js';
import { load as junctions, at as junctionAt } from './junctions-britain.js';
import { load as lots } from './lots-britain.js';
import { paint } from './lines-britain.js';

// pictures of its own, fetched with the rest while the world loads
export const load = (tex, T) => Promise.all([junctions(), lots(), ...['_c', '_n'].map(k => tex('land-broughton/tarmac' + k + '.webp', { resize: 1 }).then(t => { T['tarmac' + k] = t; }))]);

export const stretch = (route, part, a, b) => route.span({ ...part, cut: true }, a, b); // from and to in metres of the ride, or null

// width of the tarmac and the kind of centre line at each point of the route
export function* steps(route, street, paved) {
  if (route.hw) return; const hw = route.hw = new Float32Array(route.n).fill(2.6), ln = route.ln = new Uint8Array(route.n), kb = route.kerb = new Uint8Array(route.n); route.mouth = [new Float32Array(route.n), new Float32Array(route.n)]; // where a side road opens on the left and right
  // only as much of each road as is ridden: a ride that turned off another one has parts of them
  for (const part of route.parts) { const o = street[part.id] || {}; const put = (list, f) => { for (const [a, b, ...v] of list || []) { const r = stretch(route, part, a, b); if (r) for (let i = Math.max(0, Math.round(r[0] / route.step)); i <= Math.min(route.n - 1, Math.round(r[1] / route.step)); i++) f(i, v); } }; put(o.road, (i, [w, l]) => { hw[i] = w / 2; ln[i] = l; }); put(o.kerb, i => { kb[i] = 1; });
    for (const [s, side, cl] of o.side || []) { const at = route.own(part, s); if (at === null) continue; const c = at / route.step, d = part.d, w = (cl < 5 ? 3.6 : cl < 6 ? 3.0 : 1.7) / route.step + .5, M = route.mouth[side * d < 0 ? 0 : 1]; for (let i = Math.max(0, Math.ceil(c - w)); i <= Math.min(route.n - 1, c + w); i++) M[i] = 1; } }
  // the kerbs run on to the corners of the next junction in a village, and over short gaps
  { const own = kb.slice(); for (let i = 0; i < route.n; i++) if (!own[i] && junctionAt(route.p[i][0], route.p[i][2], 26)?.k) kb[i] = 1; for (let i = 1, z = 0; i < route.n; i++) if (!kb[i]) { if (kb[i - 1]) z = i; } else if (!kb[i - 1] && z && i - z < 13) kb.fill(1, z, i); }
  // is this spot on another part of the ride's own road, further than 40 m away along it?
  const near = new Map(); for (let i = 0; i < route.n; i++) { const p = route.p[i], k = Math.floor(p[0] / 8) * 65536 + Math.floor(p[2] / 8); if (!near.has(k)) near.set(k, []); near.get(k).push(i); } yield;
  route.self = (x, z, i, more = 1.2) => { const X = Math.floor(x / 8), Z = Math.floor(z / 8); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) for (const j of near.get((X + u) * 65536 + Z + v) || []) if (Math.abs(j - i) > 20 && !(route.circuit && route.n - Math.abs(j - i) < 22) && Math.hypot(route.p[j][0] - x, route.p[j][2] - z) < hw[j] + more) return true; return false; };
  for (let i = 0; i < route.n; i++) for (const k of [0, 1]) { if (!k && i % 800 === 0) yield; const x = (k ? 1 : -1) * (hw[i] + .8), p = route.p[i], f = route.f[i]; if (route.self(p[0] - f[1] * x, p[2] + f[0] * x, i, 0) || route.paved && paved.near([p[0] - f[1] * x, null, p[2] + f[0] * x], 3, n => n < route.paved) < 2.8) route.mouth[k][i] = 1; } // and no verge where it leaves a road that was there before
  // nor on the outside of a corner the ride cuts across, where the other roads go on
  for (let i = 0; i < route.n; i++) { if (i % 800 === 0) yield; const p = route.p[i], f = route.f[i], j = junctionAt(p[0], p[2], 0); if (!j?.a[0].p) continue; const dx = j.x - p[0], dz = j.z - p[2], v = dz * f[0] - dx * f[1]; if (Math.abs(v) > 2.2 && Math.abs(v) < 8 && Math.abs(dx * f[0] + dz * f[1]) < 9) route.mouth[v > 0 ? 1 : 0][i] = 1; }
  yield; const s = new Float32Array(hw); for (let k = 0; k < 2; k++) { let sum = 0; const n = 8, src = k ? hw.slice() : s; for (let i = -n; i < route.n; i++) { sum += src[Math.min(route.n - 1, i + n)]; if (i - n - 1 >= -n) sum -= src[Math.max(0, i - n - 1)]; if (i >= 0) { let c = 0, t = 0; for (let j = Math.max(0, i - n); j <= Math.min(route.n - 1, i + n); j++) { t += src[j]; c++; } hw[i] = t / c; } } }
  yield* paint(route, street, stretch);
}
export const shape = (...a) => drain(steps(...a));

export function makeRoad(route, tex, stream, scene, land, street, paved) {
  shape(route, street, paved); const group = new THREE.Group(), U5 = [-1, -.5, 0, .5, 1];
  const m = mat({
    uniforms: { uAspC: { value: tex.tarmac_c }, uAspN: { value: tex.tarmac_n }, uGndC: { value: tex.grass_c }, uGndN: { value: tex.grass_n } }, side: THREE.DoubleSide,
    vertexShader: COMMON + GROUND + `in vec4 info; in vec4 more; out vec3 vP; out vec3 vQ; out vec3 vN; out vec2 vU; out vec2 vF; out vec4 vM; flat out float vC; flat out float vS0; void main(){ vP=position; vC=info.w; vM=more; float d=distance(vP.xz,uCam.xz); if(d>1100.) vP.y=max(vP.y,groundH(vP.xz)+d*.0007); vQ=near_(vP); vN=normal; vU=uv; vF=info.xy; vS0=info.z; gl_Position=projectionMatrix*toEye(vP); }`,
    fragmentShader: (route.ride.track === 'grand' ? '#define GRAND\n' : '') + (route.ride.track ? '#define TRACK\n' : '') + COMMON + SHADOW + GROUND + LIGHT + WET + (route.ride.track ? trackDefs(route.ride.track).replace(/#define \w+\n/g, '') : '') + /* glsl */`in vec3 vP; in vec3 vQ; in vec3 vN; in vec2 vU; in vec2 vF; in vec4 vM; flat in float vC; flat in float vS0; uniform sampler2D uAspC,uAspN,uGndC,uGndN;
float dash(float s,float on,float gap,float d){ float p=mod(s,on+gap); return mix(smoothstep(-.03,.03,p)*smoothstep(on+.03,on-.03,p),on/(on+gap),smoothstep(60.,220.,d)); }
#ifdef TRACK
#define ROADY 0.
#define GRASSY .04
#else
#define ROADY 1.
#define GRASSY .18
#endif
void main(){ float C=mod(vC,8.),edge=step(8.,mod(vC,16.)),cyc=step(16.,vC),u=vU.x,sl=vU.y,s=sl+vS0,au=abs(u),hw=vM.x,J=step(1.5,vM.y),kb=step(.5,vM.y-2.*J); // J: the middle of a junction, where it has no edges
  vec2 p=vP.xz; vec3 v=normalize(uCam-vP); vec3 n=normalize(vN); if(n.y<0.) n=-n; float d=distance(uCam,vP),near=1.-smoothstep(25.,90.,d);
  vec3 t=normalize(vec3(vF.x,0.,vF.y)-n*dot(n,vec3(vF.x,0.,vF.y))),rt=normalize(cross(t,n));
  // Two surfaces, laid in lengths of a few hundred metres with a straight join across the road: grey stone chippings rolled
  // into tar, which most lanes have, and machine-laid tarmac, dark when it is new
  vec2 q=vec2(u,sl)/2.; vec3 a1=texture(uAspC,q).rgb,a2=texture(uAspC,q.yx*.71+.37).rgb; vec4 n1=texture(uAspN,q),n2=texture(uAspN,q.yx*.71+.37);
  float len=mix(430.,170.,kb),part=floor(s/len),yr=hash12(vec2(part,7.+kb)),lay=step(mix(.68,.42,kb),yr),age=hash12(vec2(part,31.));
#ifdef TRACK
  len=620.; part=floor(s/len); lay=1.; age=.62+.25*hash12(vec2(part,31.)); edge=1.; kb=0.; // a motor circuit: one laid surface, white lines along both edges and nothing else on it
#endif
  float chip=mix(a1.g*.6+a2.g*.4,a1.r*.62+a2.r*.38,lay)-.5; vec2 nn=(mix(n1.zw*.6+n2.wz*.4,n1.xy*.62+n2.yx*.38,lay)-.5)*2.;
  float tone=mix(mix(.105,.150,age),mix(.034,.115,age*age*.6+age*.4),lay); vec3 hue=mix(mix(vec3(1.05,1.,.93),vec3(1.0,1.,1.0),hash12(vec2(part,3.))),vec3(.98,1.,1.03),lay);
  float mac=fbm2(vec2(u*.9,s*.045)),big=fbm2(vec2(u*.8+9.,s*.21)),fine=fbm2(p*1.7); vec3 col=hue*tone*(1.+chip*mix(3.3,2.8,lay)*mix(.75,1.,near))*(.86+.28*mac)*(.93+.14*fine);
  // wheels push the chippings under and polish the tar: two darker, smoother tracks in each lane, and loose stone between them
  float lane=C>.5?hw*.5:hw*.45,tr=exp(-pow((abs(au-lane)-.76)/.30,2.))*(.55+.75*fbm2(vec2(u*.5,s*.03+5.))); col*=1.-tr*mix(.40,.16,lay); nn*=1.-tr*.55*(1.-lay);
  float loose=(1.-lay)*(smoothstep(hw-.75,hw-.25,au)*(1.-kb*.6)+smoothstep(.45,.05,au)*.7*(1.-step(.5,C)))*smoothstep(.35,.65,big)*(1.-J); col=mix(col,vec3(.21,.195,.17)*(1.+chip*2.6),loose*.55);
  float rough=mix(.88,.93,lay)-tr*.20*(1.-lay)-(1.-smoothstep(.0,.35,age))*lay*.10;
  // joins: across the road where one length meets the next, and along it between the two passes of the machine
  float jx=min(fract(s/len),1.-fract(s/len))*len; col*=1.-.55*smoothstep(.035,.012,jx)*near; float seam=smoothstep(.022,.006,abs(u-.05-.05*(vnoise(vec2(s*.7,2.))-.5)))*smoothstep(.35,.55,fbm2(vec2(s*.05,8.)))*lay; col*=1.-.55*seam*near*step(C,.5);
  // trenches and patches cut for pipes and pot holes: newer, darker, straight edged, sealed with a black band
  float cl=floor(sl/23.),cell=cl+floor(vS0/23.+.5),h1=hash12(vec2(cell,3.)),h2=hash12(vec2(cell,5.)),h3=hash12(vec2(cell,7.)),h4=hash12(vec2(cell,9.)); bool tren=h1>.90; vec2 c0=vec2(tren?sign(h2-.5)*(hw*.62):(h2-.5)*hw*1.3,(cl+.5)*23.+(h3-.5)*8.),pw=tren?vec2(.30,11.4):h1>.82&&kb>.5?vec2(hw*1.02,.32):vec2(.35+h3*.7,.4+h4*1.7);
  vec2 e=pw-abs(vec2(u,sl)-c0+(vnoise(p*1.3)-.5)*.035); float pe=min(e.x,e.y),in_=smoothstep(-.008,.008,pe)*step(mix(.72,.60,kb),h1);
#ifdef TRACK
  in_=0.; pe=1.;
#endif
  col=mix(col,vec3(.055+.05*h4)*(1.+(a2.r-.5)*2.),in_*.9); col=mix(col,vec3(.013),smoothstep(.042,.030,abs(pe))*step(mix(.72,.60,kb),h1)*step(.35,h4)*.85); rough=mix(rough,.86,in_);
  // fine cracks along the wheel tracks and at the edge of old tarmac
  vec2 cu=vec2(u*2.4,s*.9)+(vec2(vnoise(p*1.9),vnoise(p.yx*1.9+7.))-.5)*.9+(vec2(vnoise(p*9.),vnoise(p.yx*9.+7.))-.5)*.35; float cr=smoothstep(.014,.002,abs(vnoise(cu)-.5))*smoothstep(.55,.72,fbm2(vec2(s*.045,21.+sign(u))))*max(tr,smoothstep(hw-.9,hw-.4,au))*step(.35,age); col*=1.-.50*cr*(1.-smoothstep(7.,22.,d));
#ifdef TRACK
  // rubber on the line cars take through the bends, and a few long sealed cracks
  col*=1.-.20*smoothstep(1.6,.2,abs(u+1.1*(vnoise(vec2(s*.011,4.))-.5)*3.))*(.6+.4*mac);
#endif
  // iron covers and gully grates in the villages
  if(kb>.5&&d<90.&&J<.5){ float gs=floor(sl/32.),gc=(gs+.5)*32.; vec2 g=vec2(au-hw+.27,sl-gc); vec2 ga=vec2(.215,.225)-abs(g); if(min(ga.x,ga.y)>0.){ float bar=step(.45,fract(g.y/.062)); col=mix(vec3(.010),vec3(.060,.052,.046),bar*step(.03,min(ga.x,ga.y))+step(min(ga.x,ga.y),.03)); rough=.85; nn=vec2(0.); }
    float ms=floor(sl/46.),mh=hash12(vec2(ms+vS0/92.,13.)); vec2 m=vec2(u-(mh-.5)*hw,sl-(ms+.3+mh*.4)*46.); float r=length(m); if(mh>.35&&r<.36){ float st=step(.5,fract((m.x+m.y)/.075))*step(.5,fract((m.x-m.y)/.075)); col=r>.31?vec3(.020):vec3(.062,.054,.048)*(.75+.5*st); rough=.82; nn=vec2(0.); } }
  // paint, laid thick and worn off the high stones; what is drawn where is worked out in lines-britain.js
  float wh=mix(.10,.62,smoothstep(.25,.75,fbm2(vec2(s*.06,u*.2+3.))))+tr*.12,worn=smoothstep(wh-.12,wh+.16,.62-chip*.9+.18*fine),li=0.; float th=smoothstep(.056,.048,au),two=smoothstep(.052,.044,abs(au-.14));
  if(C>5.5) li=two*((C>6.5?u>0.:u<0.)?1.:dash(s,3.,6.,d)); else if(C>4.5) li=two; else if(C>3.5) li=th*dash(s,6.,3.,d); else if(C>2.5) li=th*dash(s,3.,6.,d); else if(C>1.5) li=th*dash(s,4.,2.,d); else if(C>.5) li=th*dash(s,2.,4.,d);
  li=max(li,(1.-J)*edge*smoothstep(.055,.045,abs(au-hw+.26))); li=max(li,(1.-J)*cyc*smoothstep(.055,.045,abs(au-hw+1.25))*dash(s,4.,2.,d));
  worn=mix(.62,worn,near); col=mix(col,vec3(.56,.555,.52)*(.86+.2*mac+chip*.35),li*worn*.94); rough=mix(rough,.72,li*worn);
  // cats' eyes on the main roads, in the gaps: every other one, and every one along a warning line
  if(hw>3.15&&C>.5&&d<160.){ float per=C>2.5?9.:6.,gm=C>4.5?0.:C>3.5?7.5:C>2.5?6.:C>1.5?5.:4.,e=C>3.5||C>1.5&&C<2.5?per:per*2.; vec2 k=abs(vec2(u,mod(s-gm+e*.5,e)-e*.5)); if(k.x<.085&&k.y<.105){ col=k.x<.05&&abs(k.y-.07)<.03?vec3(.55):vec3(.10,.10,.095); nn=vec2(0.); rough=.4; } }
  float ao=1.-.35*max(0.,-chip*2.)*near; nn*=1.-smoothstep(10.,45.,d);
  // the edge: broken away in places and overgrown on the lanes, straight against a kerb in the villages
  float ed=hw+mix((vnoise(vec2(s*.55,sign(u)*4.))-.5)*.26+(vnoise(vec2(s*2.9,sign(u)*9.))-.5)*.18-.04,0.,kb);
#ifdef TRACK
  ed=hw+.03*(vnoise(vec2(s*.8,sign(u)*4.))-.5);
#endif
  vec4 gc=texture(uGndC,p/2.1),gn=texture(uGndN,p/2.1); float k=smoothstep(ed-.05,ed+.05,au+(gc.a-.5)*GRASSY*(1.-kb))*(1.-smoothstep(.3,.7,u<0.?vM.z:vM.w));
  float mud=ROADY*smoothstep(hw-.55,hw-.02,au)*smoothstep(.36,.66,big+gc.a*.25)*(1.-J); col=mix(col,vec3(.085,.068,.048)*(1.+chip),mud*mix(.70,.35,kb));
  // what collects at the edge: silt and leaves in the gutter with weeds along the kerb, earth washed off the verge on the lanes, and mud from tractor tyres near the farms
#if defined(WINTER)||defined(FALL)
  float win=1.;
#else
  float win=.45;
#endif
  float gut=smoothstep(hw-.30,hw-.04,au)*kb*(1.-J)*smoothstep(.2,.7,fbm2(vec2(s*.16,sign(u)*3.+u))+.18); col=mix(col,vec3(.040,.034,.027)*(1.+chip),gut*.62);
  float wd_=smoothstep(hw-.09,hw-.01,au)*kb*(1.-J)*smoothstep(.56,.66,vnoise(vec2(s*1.7,sign(u)*5.))*.6+fbm2(vec2(s*.09,sign(u)*8.))*.5); col=mix(col,vec3(.050,.070,.020)*(.5+1.1*gc.a),wd_*.85);
  float farm=ROADY*(1.-kb)*smoothstep(.60,.76,vnoise(vec2(s*.0085,3.7)))*win; float tyre=farm*(1.-J)*clamp(tr*1.25,0.,1.)*smoothstep(.30,.62,vnoise(vec2(s*2.6,u*3.))*.55+fbm2(vec2(s*.12,u*1.3))*.6); col=mix(col,vec3(.115,.082,.052)*(.85+chip),tyre*.72); rough=mix(rough,.95,tyre);
  float wash=ROADY*(1.-kb)*(1.-J)*win*smoothstep(hw-.95,hw-.10,au)*smoothstep(.46,.66,fbm2(vec2(s*.07,sign(u)*6.+u*.3))+farm*.2); col=mix(col,vec3(.100,.074,.049)*(.75+.5*gc.a+chip),wash*.75);
#ifndef LITE
  if(ROADY>.5&&d<45.){ vec2 lq=p/.075,li_=floor(lq); float lh=hash12(li_),lf=smoothstep(45.,18.,d)*win*step(1.-.42*smoothstep(hw-.75,hw-.05,au)*smoothstep(.40,.62,fbm2(vec2(s*.10,sign(u)*4.+2.)))*(1.-J*.6)-.006*win,lh)*step(length((fract(lq)-.5-(vec2(hash12(li_+5.),hash12(li_+9.))-.5)*.4)*vec2(1.,1.5)),.40); 
#ifdef FALL
    lf=max(lf,smoothstep(45.,18.,d)*step(.985-.20*smoothstep(.50,.72,fbm2(vec2(s*.07,u*.3+5.))),lh)*step(length((fract(lq)-.5-(vec2(hash12(li_+5.),hash12(li_+9.))-.5)*.4)*vec2(1.,1.5)),.40)*smoothstep(.35,.60,fbm2(vec2(s*.02,3.)))); // blown across the road where trees stand
    col=mix(col,mix(vec3(.25,.105,.022),vec3(.34,.235,.045),hash12(li_+3.))*mix(.45,1.1,hash12(li_+7.)),lf*.9); }
#else
    col=mix(col,mix(vec3(.16,.075,.026),vec3(.20,.125,.045),hash12(li_+3.))*mix(.45,1.1,hash12(li_+7.)),lf*.85); }
#endif
#endif
  float mid=ROADY*(1.-step(.5,C))*smoothstep(.40,.05,au)*smoothstep(.55,.72,fbm2(vec2(s*.11,5.)))*step(hw,2.35)*(1.-J); col=mix(col,vec3(.085,.075,.050)*(.7+.6*gc.a),mid*.6);
  float f1=fbm2(p*.21),f2=fbm2(p*.037+4.); vec3 g=mix(vec3(.060,.092,.022),vec3(.096,.118,.034),smoothstep(.3,.7,f2+(f1-.5)*.4))*clamp(.35+dot(gc.rgb*gc.rgb,vec3(.3,.6,.1))/.11*.65,.3,1.8); g=mix(g,vec3(.10,.08,.055),smoothstep(.45,.0,au-ed)*.45); float trod=win*smoothstep(.42,.60,fbm2(vec2(s*.055,sign(u)*7.))+farm*.25)*(1.-smoothstep(.35,1.05,au-ed)); g=mix(g,vec3(.088,.064,.042)*(.55+.9*gc.a),trod*.85);
#ifdef TRACK
  { float c=smoothstep(.35,.65,groundU(p,1.).x); g=mix(g,slabs(p,near),c); } // the old airfield's concrete
#endif
  col=mix(col,g,k); rough=mix(rough,.95,k); ao=mix(ao,gn.w,k); nn=mix(nn,(gn.xy*2.-1.),k);
  // damp in the dips beside the edge
  vec3 N=normalize(n+rt*nn.x*.9+t*nn.y*.9),L=groundL(p,1.); float sh=castShadow(vP,n);
#ifdef FROST
  col=mix(col,RIME*clamp(.52+dot(col,vec3(.3,.6,.1))*4.5,.5,1.15),(.50+.48*f1)*mix(1.,.55,L.x*sh)*mix(.10*(1.-.9*tr),1.,k));
#endif
#ifdef SNOW
  // driven to slush in the wheel tracks, more so on the main roads; white between them, and deepest at the edge
  { float busy=smoothstep(2.3,3.3,hw),q=clamp((1.-tr*1.5)*mix(.95,.50,busy)+(big-.5)*.9+(fine-.5)*.55+(vnoise(p*7.)-.5)*.34*near+chip*.5*near-J*.35+smoothstep(hw-.7,hw-.1,au)*.35,0.,1.); col*=mix(.62,1.,k); col=mix(col,mix(SNOW*mix(.62,.86,q),SNOW*(.93+.10*gc.a),k),mix(smoothstep(.30,.62,q)*.92,.94,k)); rough=mix(rough,.9,max(q,k)); nn*=.5; }
#endif
  if(k<.5) wetten(col,rough,N,n,p,smoothstep(hw-.8,hw-.1,au)+tr*.5-.5);
  outColor=vec4(haze(shade(col,N,v,rough,0.,L.x*sh,ao*mix(1.,L.y,.8))+lampShine(N,v,rough),vP),1.); }`,
  });
  route.roadMat = m; // the junctions are laid with it too
  // across: skirt, verge lip, edge, crown, and the same again
  const w = 11, row = hw => { const c = .09; return [[-hw - 1.5, -.55], [-hw - .9, -.06], [-hw - .16, .015], [-hw, .035], [-hw * .5, .035 + (c - .035) * .75], [0, c], [hw * .5, .035 + (c - .035) * .75], [hw, .035], [hw + .16, .015], [hw + .9, -.06], [hw + 1.5, -.55]]; };
  const make = function* (a, e) {
    const P = [], T = [], F = [], Q = [], I = []; for (let i = a; i <= e; i++) { const p = route.p[i], f = route.f[i], c = route.ln[i], X = row(route.hw[i]); for (let k = 0; k < w; k++) { P.push(p[0] - f[1] * X[k][0], p[1] + X[k][1], p[2] + f[0] * X[k][0]); T.push(X[k][0], (i - a) * 2); F.push(f[0], f[1], a * 2, c); Q.push(route.hw[i], route.kerb[i], route.mouth[0][i], route.mouth[1][i]); } }
    for (let j = 0; j < e - a; j++) for (let i = 0; i < w - 1; i++) { const q = j * w + i; I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(F, 4)); g.setAttribute('more', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); g.computeVertexNormals();
    const N = g.attributes.normal, n = new THREE.Vector3(); for (const [r, i] of [[0, a], [e - a, e]]) { const f = route.f[i], G = route.g[i], X = row(route.hw[i]); for (let k = 0; k < w; k++) { const A = X[Math.max(0, k - 1)], B = X[Math.min(w - 1, k + 1)], dx = (B[1] - A[1]) / (B[0] - A[0]); n.set(-f[0] * G + f[1] * dx, 1, -f[1] * G - f[0] * dx).normalize(); N.setXYZ(r * w + k, n.x, n.y, n.z); } }
    yield; const o = new THREE.Mesh(g, m); o.renderOrder = 1; return o;
  };
  // pieces run up to exactly where the road was built already
  for (let a = 0, e; a < route.n - 1; a = e) {
    const old = route.laid((a + .5) * route.step); e = a + 1; while (e < route.n - 1 && e < a + CHUNK && route.laid((e + .5) * route.step) === old) e++;
    if (old) continue; const A = a, E = e, c = route.p[(A + E) >> 1]; stream.add({ x: c[0], z: c[2], r: 3200, into: group, make: () => make(A, E) });
  }
  scene.add(group); return group;
}
