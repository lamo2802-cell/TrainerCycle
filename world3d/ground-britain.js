// The ground around Broughton: grass verges, pasture, crops, lawns and woodland floor. Takes the place of the limestone
// hillside in terrain.js. The cover map holds woods in green and ploughed land in blue.

// Old airfield concrete, on a motor circuit: slabs laid square to the runway, with weeds in the joints; along the west side it
// has a skin of old tarmac. near: how much of the detail to show
export const SLABS = /* glsl */`
vec3 slabs(vec2 p,float near){
  float f=fbm2(p*.23),g=fbm2(p*1.3+4.),q=vnoise(p*11.),tar=smoothstep(-70.,-80.,p.x+8716.+(p.y-9220.)*.36); vec2 u=vec2(dot(p,vec2(.939,.344)),dot(p,vec2(.344,-.939)))+.10*(vec2(g,q)-.5),z=vec2(4.6,6.1),id=floor(u/z),e=(.5-abs(fract(u/z)-.5))*z; float j=min(e.x,e.y),k=hash12(id);
  vec3 c=mix(vec3(.092,.086,.077)*(.80+.26*k),vec3(.046,.044,.042),tar)*(.62+.42*g+.30*f+.16*(q-.5)*near); float cr=smoothstep(.035,.0,abs(vnoise(p*.55+g)-.5))*step(.45,hash12(id+7.))*near; c*=1.-.40*cr*(1.-tar*.5);
  c*=1.-.55*smoothstep(.10,.015,j)*near*(1.-tar); float w=smoothstep(.50,.62,fbm2(p*.45+9.)*.72+q*.28)*max(smoothstep(.34,.05,j-.12*g)*(1.-tar),.55*cr); return mix(c,vec3(.075,.092,.030)*(.6+.8*q),w*.85);
}`;
// Silverstone: run-off, paddocks and the old runways are laid tarmac, in lanes with a seam between them
const LAID = /* glsl */`
vec3 slabs(vec2 p,float near){ float f=fbm2(p*.06),g=fbm2(p*.9+4.),q=vnoise(p*13.); vec2 u=vec2(dot(p,vec2(.82,.57)),dot(p,vec2(-.57,.82))); float lane=floor(u.x/4.1),j=abs(fract(u.x/4.1)-.5)*4.1; vec3 c=vec3(.088,.088,.090)*(.66+.30*hash12(vec2(lane,3.))+.34*f+.14*(g-.5)+.16*(q-.5)*near); return c*(1.-.35*smoothstep(2.0,2.045,j)*near); }`;
// what a motor circuit adds to the ground and the road: GRAND is the big one, with gravel traps
export const trackDefs = track => '\n#define TRACK\n' + (track === 'grand' ? '#define GRAND\n' + LAID : SLABS);
export const GRAVEL = /* glsl */`
vec3 gravel(vec2 p,float near){ float f=fbm2(p*.19),g=fbm2(p*2.3),s=hash12(floor(p*26.)),r=.5+.5*sin(dot(p,vec2(.57,.82))*9.+f*5.); return vec3(.375,.300,.195)*(.62+.34*f+.26*g+near*(.34*(s-.5)+.12*(r-.5))); }`;
export const YOUNG = ['vec3(.066,.108,.020)', 'vec3(.100,.144,.030)'], GOLD = ['vec3(.262,.190,.072)', 'vec3(.345,.262,.108)'];
// What colour the wheat is, from light to dark patches: young in spring, green in ear in June, golden in high summer, and
// then stubble (mode.crop in daylight.js). cut(): stubble, x metres across the rows.
export const rape = (x, z) => { const j = Math.floor((x * .344 - z * .939) / 340), i = Math.floor((x * .939 + z * .344 + j * 170) / 460); let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return (h >> 16 & 15) < 2; };
export const WHEAT = /* glsl */`
#ifdef YOUNG
// oilseed rape in flower in some of the blocks that the fields are sown in; the same sum as rape() below
#ifdef TRACK
float rape(vec2 p){ return 0.; } // none round a circuit: as flat colour beside the concrete it looks wrong
#else
float rape(vec2 p){ vec2 u=vec2(dot(p,vec2(.939,.344)),dot(p,vec2(.344,-.939))); highp int j=int(floor(u.y/340.)),i=int(floor((u.x+float(j)*170.)/460.)),h=i*374761393+j*668265263; h=(h^((h>>13)&0x7ffff))*1274126177; return ((h>>16)&15)<2?1.:0.; }
#endif
#define RAPE mix(vec3(.43,.335,.010),vec3(.52,.420,.016),
#endif
#if defined(YOUNG)
#define WA ${YOUNG[0]}
#define WB ${YOUNG[1]}
#elif defined(RIPE)
#define WA ${GOLD[0]}
#define WB ${GOLD[1]}
#elif defined(STUBBLE)
#define WA vec3(.270,.212,.112)
#define WB vec3(.350,.285,.158)
#else
#define WA vec3(.094,.132,.030)
#define WB vec3(.142,.166,.046)
#endif
// the two lines a tractor wheel leaves, x metres from the middle of one, f how many metres a pixel covers: averaged over the
// pixel, otherwise they break up into dashes further off
float wheel(float x,float f){ float w=max(f,.14); return clamp(.27+.5*w-abs(x),0.,min(.54,w))/w; }
#ifdef STUBBLE
vec3 cut(vec3 w,vec3 soil,float x,float n){ // rows of short straw with soil between, and the strips of chaff that the combine left
  float u=x/.25*6.2832,f=fwidth(u),s=1.-smoothstep(1.6,3.6,f),y=x/7.6,z=abs(fract(y)-.5)*7.6,g=1.-smoothstep(1.2,3.,fwidth(y)*6.3);
  w*=mix(1.,mix(.93,1.07,step(.5,fract(y*.5))),g); w=mix(w,w*vec3(1.20,1.17,1.10),smoothstep(1.1,.5,z+(n-.5)*.8)*g);
  return mix(soil,w,mix(.84,.50+.50*smoothstep(.05,.70,.5+.5*sin(u)+(n-.5)*.9),s)); }
#endif
`;
export const GROUND_FRAGMENT = WHEAT + /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uNearC; uniform lowp sampler2DArray uSoilC,uSoilN; // layers: earth, grass, fallen leaves
struct M{ vec3 c; float h; vec3 n; float r; float ao; };

#ifdef GRAND
${GRAVEL}
#endif
vec3 lin(vec3 c){ return c*c*(c*.2+.8); } float lum(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
M flat_(float k,vec2 uv){ vec4 a=texture(uSoilC,vec3(uv,k)),b=texture(uSoilN,vec3(uv,k)); vec2 t=b.xy*2.-1.; return M(lin(a.rgb),a.a,vec3(t.x,0.,t.y),b.z,b.w); }
void main(){
  vec2 p=vP.xz; float d=distance(vP,uCam); if(distance(p,uCam.xz)>uReach.z) discard; vec3 v=normalize(uCam-vP); float w=nearW(p);
  vec3 n=groundN(p,w),L=groundL(p,w),sp=mix(texture(uFarS,farUV(p)).rgb,texture(uNearS,nearUV(p)).rgb,w); vec3 sat=lin(mix(texture(uAlb,farUV(p)).rgb,texture(uNearC,nearUV(p)).rgb,w)),use=groundU(p,w);
  float rd=L.z*40.,nd=1.-smoothstep(220.,900.,d),md=1.-smoothstep(1500.,5000.,d);
  float f1=fbm2(p*.21),f2=fbm2(p*.037+4.),f3=fbm2(p*1.3+2.),jit=(f1-.5)*.5;
  float urb=smoothstep(.2,.6,use.y+jit*.4),wood=smoothstep(.35,.65,sp.g+jit*.7),ar=smoothstep(.42,.58,sp.b+jit*.25)*(1.-wood);
  if(ar>0.) ar*=mix(1.,smoothstep(.24,.44,textureLod(uNearS,nearUV(p),4.).b),w); // a few metres of bare earth in the grass is no field
  float sl=max(lum(sat),.004); vec3 hue=sat/sl; float gr=clamp((sat.g-sat.r*.82)/max(sat.r+sat.g,.004)*5.+.1,0.,1.); // how green the field was in late May
  vec3 col=vec3(.1),dn=vec3(0.); float rough=.95,ao=1.;
  // the colour of living grass: fresh, a little blue in the shade, yellow where it has gone to seed
  vec3 green=mix(vec3(.060,.092,.022),vec3(.096,.118,.034),smoothstep(.3,.7,f2+(f1-.5)*.4));
#ifdef WINTER
  green*=vec3(1.02,.84,.92);
#endif
  if(nd>0.){
    M g=flat_(1.,p/2.1),g2=flat_(1.,p.yx/5.3+.4),s=flat_(0.,p/2.6),l=flat_(2.,p/2.3);
    float gl=lum(g.c)/.11,gm=lum(g2.c)/.11; float blade=mix(gl,gm,.35); blade=clamp(.35+blade*.65,.3,1.8);
    vec3 past=green*blade*(.80+.45*f3); past=mix(past,past*vec3(1.30,1.06,.72),smoothstep(.55,.8,f1)*.45);
    float bare=smoothstep(.72,.82,f3*.6+f1*.55)*.5; past=mix(past,s.c*vec3(.62,.52,.42),bare*(1.-ar)*.45);
    vec3 lawn=vec3(.066,.104,.026)*(.50+.50*mix(gl,gm,.4))*(.80+.40*f1); lawn=mix(lawn,lawn*vec3(1.42,1.10,.80),smoothstep(.50,.72,f2*.5+f3*.5)*.6); // drier and mossier patches
#ifndef WINTER
    { vec2 q=p*7.,i=floor(q); float s1=hash12(i+31.),dd=length(fract(q)-.5-(vec2(hash12(i+3.),hash12(i+8.))-.5)*.6),on=step(.90,s1)*smoothstep(.50,.62,vnoise(p*.35+7.))*(1.-smoothstep(12.,40.,d)); lawn=mix(lawn,s1>.985?vec3(.62,.46,.04):vec3(.62,.62,.56),on*smoothstep(.17,.09,dd)); } // daisies, here and there a dandelion
#endif
    // crops: a dense green carpet from a rider's height; the drill rows show close by, and brown soil where it is sown late
    float row=rd*8.4,rw=fwidth(row),ridge=(.5+.5*sin(row))*(1.-smoothstep(1.2,2.8,rw))*smoothstep(39.,34.,rd); // furrows along the road, as far as they can be told apart
    vec3 soil=s.c*vec3(.60,.52,.42)*(.62+.40*f1+.22*f3)*(.84+.32*ridge); vec3 leaf=mix(vec3(.052,.088,.026),vec3(.090,.112,.040),f2)*(.62+.38*gl)*(.8+.4*f3); float tq=abs(mod(rd-15.,24.)-2.),tram=wheel(tq-1.,fwidth(rd))*smoothstep(39.5,37.,rd)*(1.-smoothstep(70.,160.,d)); leaf*=mix(1.,.50,tram); vec3 cr=mix(soil*mix(1.,.8,tram),leaf,gr);
#ifdef WINTER
    // young wheat, as on pictures of Blyton Park: bright green rows with the soil between them, which follow the road round
    // the edge of a field and run straight inside it, and where the two meet a line left bare; ploughed land has furrows
    { float a=dot(p,vec2(.939,.344)),hd=smoothstep(33.,33.6,rd),x=mix(rd,a,step(.5,hd))+(f3-.5)*.10,ph=x/.66*6.2832,fw=fwidth(ph),seen=1.-smoothstep(2.2,4.6,fw),line=.5+.5*sin(ph); float thick=clamp(.50+(f2-.5)*1.0+(f1-.5)*.8+.10*(step(.5,fract(x/6.4))-.5),.14,.78);
      float on=mix(thick,smoothstep(1.-thick-.22,1.-thick+.22,line+(vnoise(p*6.)-.5)*.5),seen); on*=1.-.75*smoothstep(1.1,.3,abs(rd-33.3)); float ta=abs(mod(a,24.)-2.); tram=mix(tram,wheel(ta-1.,fwidth(a)),hd)*(1.-smoothstep(160.,380.,d)); on*=1.-.85*tram;
      float fur=mix(.5,line,seen); soil=mix(soil,flat_(0.,p.yx/6.7).c*vec3(.60,.52,.42)*(.62+.40*f1+.22*f3),.5)*(.70+.55*fur)*(1.-.25*smoothstep(1.1,.3,abs(rd-33.3)));
      vec3 w=mix(vec3(.082,.140,.016),vec3(.135,.178,.024),smoothstep(.3,.7,f2))*(.60+.40*gl)*(.85+.3*f3); cr=mix(soil*.80,w*1.12,on*smoothstep(.12,.45,gr)); }
#else
    // summer: what is bare on the picture from May has potatoes and beet by now, leafy rows with the soil still showing, and
    // the wheat is in ear: paler than grass, with the wheels of the sprayer marked in it
    { float a=dot(p,vec2(.939,.344)),hd=smoothstep(33.,33.6,rd),x=mix(rd,a,step(.5,hd))+(f3-.5)*.10,ph=x/.90*6.2832,seen=1.-smoothstep(2.2,4.6,fwidth(ph)),v3=vnoise(p*3.1); float thick=clamp(.68+(f2-.5)*.8+(f1-.5)*.5,.30,.88);
      float on=mix(thick,smoothstep(.85-thick,1.15-thick,.5+.5*sin(ph)+(v3-.5)*.5),seen)*(1.-.7*smoothstep(1.2,.3,abs(rd-33.3))); vec3 low=mix(soil*.92,mix(vec3(.044,.112,.014),vec3(.078,.152,.020),v3)*(.66+.44*gl),on);
      float ta=abs(mod(a,24.)-2.),tr2=mix(tram,wheel(ta-1.,fwidth(a)),hd)*(1.-smoothstep(160.,380.,d)),ear=vnoise(p*5.3)*.55+f3*.45; vec3 w=mix(WA,WB,smoothstep(.3,.7,f2+(f1-.5)*.3))*(.74+.52*mix(ear,.5,smoothstep(60.,220.,d)))*(1.-.50*tr2);
#ifdef STUBBLE
      w=cut(w,soil*.9,x,f3);
#endif
      cr=mix(low,w,smoothstep(.12,.45,gr)); }
#endif
#ifdef YOUNG
    float ra=rape(p); if(ra>0.){ float g1=vnoise(p*vec2(9.,7.))*.5+vnoise(p*3.3)*.5; cr=mix(mix(vec3(.060,.088,.016),RAPE f1)*(.70+.45*g1),smoothstep(.22,.52,g1+.35*smoothstep(8.,50.,d))),vec3(.05,.06,.018),.75*tram); }
#endif
    vec3 floor_=mix(l.c*vec3(.95,.78,.58)*1.3,green*.55*blade,smoothstep(.40,.62,f1+(f2-.5)*.5));
    vec3 yard=vec3(.115,.112,.105)*(.7+.35*s.h)*(.75+.5*f1);
#ifdef TRACK
    yard=slabs(p,1.-smoothstep(40.,130.,d));
#endif
    col=mix(past,lawn,urb*(1.-ar)); col=mix(col,cr,ar*smoothstep(5.6,7.,rd)); col=mix(col,floor_,wood); float pv=smoothstep(.3,.6,use.x+jit*.25); col=mix(col,yard,pv);
#ifdef GRAND
    { float gv=smoothstep(.25,.5,use.z+jit*.2); col=mix(col,gravel(p,1.-smoothstep(25.,90.,d)),gv); pv=max(pv,gv); }
#endif
    float lit=wood; dn=mix(mix(g.n,s.n,ar*(1.-gr)),l.n,lit)*mix(1.,.5,urb); ao=mix(mix(g.ao,s.ao,ar*(1.-gr)),l.ao,lit); ao*=1.+clamp(vRel,-1.,1.)*.05; rough=.93;
    // the verge: longer and paler towards the hedge, worn and dusty at the edge of the tarmac
    float ed=1.-smoothstep(3.1,3.9,rd+(f3-.5)*1.1); col=mix(col,mix(s.c*vec3(.62,.54,.44),green*.85*blade,.62),ed*.70);
#ifdef FALL
    // leaves that have come down, thick under the trees and blown about along the verge
  { float by=max(wood,max(smoothstep(.10,.45,sp.g),.55*smoothstep(.46,.66,fbm2(p*.055+17.))*(1.-smoothstep(9.,16.,rd)))*(1.-ar)); vec2 lq=p/.11,li=floor(lq); float h=hash12(li),one=step(1.-.55*by,h)*step(length(fract(lq)-.5-(vec2(hash12(li+5.),hash12(li+9.))-.5)*.4),.42),fa=smoothstep(14.,34.,d);
    col=mix(col,mix(vec3(.17,.070,.018),vec3(.26,.170,.032),hash12(li+3.))*(.5+.7*hash12(li+7.)),mix(one*.9,by*.42,fa)*smoothstep(3.3,4.,rd)*(1.-.7*pv)); }
#endif
    // over the whole field, the tone the satellite saw
#ifdef WINTER
    float sown=ar*smoothstep(.12,.45,gr);
#else
    float sown=ar;
#endif
    float want=sl*1.05; float dry=ar*(1.-gr); float corn=ar*gr; vec3 th=mix(hue,vec3(1.),mix(.45,.78,max(dry,corn))); want*=mix(1.,.74,dry); vec3 field=col*clamp(want/max(lum(col),.01),.62,1.55)*mix(vec3(1.),th,.55); col=mix(col,field,(1.-urb)*(1.-wood)*(1.-pv)*smoothstep(6.,14.,rd)*.85*(1.-.8*sown));
    // wheat from the side: the ears catch the sun, with dark gaps between them, so that the field goes on where the plants end
    float ears=vnoise(p*5.3)*.55+f3*.45; col*=mix(vec3(1.),vec3(1.42,1.30,.92)*mix(1.,.55+.9*ears,1.-smoothstep(60.,220.,d)),corn*smoothstep(20.,60.,d)*(1.-sown));
  }
  float br=mix(1.,.76+.34*f1+.18*f2,md); vec3 fc=mix(vec3(sl),sat,1.12)*vec3(.98,1.04,.86)*1.12*br; fc=mix(fc,mix(vec3(lum(fc)),fc,.62)*vec3(1.02,.98,.92)*.80,ar*(1.-gr)*.9); fc*=mix(vec3(1.),mix(vec3(.92,1.05,.76),vec3(1.10,1.14,.70),ar),gr*(1.-smoothstep(.3,.7,sp.g))*(1.-smoothstep(.2,.6,use.y))); fc=mix(fc,fc*vec3(.58,.68,.52),smoothstep(.3,.7,sp.g)*.6);
#ifndef WINTER
  fc=mix(fc,mix(WA,WB,smoothstep(.3,.7,f2)),ar*smoothstep(.12,.45,gr)*.7*(1.-smoothstep(1200.,3000.,d)));
#endif
#ifdef YOUNG
  fc=mix(fc,RAPE f1)*.90,ar*rape(p));
#endif
#ifdef WINTER
  fc=mix(vec3(dot(fc,vec3(.3,.6,.1))),fc,.80)*vec3(1.,.93,.92);
  fc=mix(fc,mix(vec3(.082,.140,.016),vec3(.135,.178,.024),smoothstep(.3,.7,f2))*.74,ar*smoothstep(.12,.45,gr)*.75*(1.-smoothstep(1500.,3500.,d)));
#endif
  col=mix(fc,col,nd);
  vec3 N=normalize(n+dn*nd*.9);
  float tr=smoothstep(.3,.7,sp.g); if(nd<1.&&tr>.01){ vec2 q=p*.13; float a=vnoise(q),b=vnoise(q+vec2(.3,0)),c=vnoise(q+vec2(0,.3)); N=normalize(N+vec3(a-b,0,a-c)*1.0*tr*(1.-nd)*md); col*=mix(1.,.5+.95*a,tr*(1.-nd)*md); }
  float wet=1.-smoothstep(.1,.7,vP.y+(f1-.5)*.4); col=mix(col,vec3(.055,.045,.030)*(.7+.6*f3),wet*.85); rough=mix(rough,.4,wet*.7);
#if defined(TRACK)&&!defined(GRAND)&&defined(WINTER)&&!defined(SNOW)
  // rain that is left standing in the dips of the old concrete
  { float pv=smoothstep(.3,.6,use.x+jit*.25)*nd,l=fbm2(p*.085+31.)*.8+f1*.2,pud=smoothstep(.630,.645,l+(f3-.5)*.05)*pv,rim=smoothstep(.57,.635,l)*pv; col*=1.-.35*rim; col=mix(col,vec3(.020,.019,.017),pud); rough=mix(rough,.06,pud); N=normalize(mix(N,n,pud)); ao=mix(ao,1.,pud); }
#endif
  float cs=d<420.?castShadow(vP,n):cloudSun(vP),sun=L.x*cs;
#ifdef FROST
  // frost: white on grass and the crests of the soil, thinner where the sun has been on it, on concrete and under trees
  { float pv=smoothstep(.3,.6,use.x+jit*.25); col=mix(col,RIME*clamp(.52+lum(col)*4.5,.5,1.15),(.50+.34*f1+.14*f3)*mix(1.,.55,sun)*(1.-.65*pv)*(1.-.6*wood)*(1.-wet)); rough=max(rough,.8); }
#endif
#ifdef SNOW
  // snow: it fills the furrows last, and is thin under trees
  { float k=clamp(.93+(f1-.5)*.30+(f3-.5)*.35-wood*.40,0.,1.)*(1.-wet); k*=.72+.28*smoothstep(.015,.07,lum(col)); col=mix(col,SNOW*(.93+.10*f3),k); N=normalize(mix(N,n,k*.7)); rough=mix(rough,.9,k); ao=mix(ao,1.,k*.6); }
#endif
  vec3 o=shade(col,N,v,rough,0.,sun*mix(1.,.6,tr*(1.-nd)),max(ao,.5)*L.y*(1.-.45*wood*nd));
  o+=col*uSunCol*vec3(.026,.026,.018)*L.y*(1.+1.6*(1.-nd));
  // light through the blades when looking towards the sun
  o+=col*vec3(1.2,1.25,.4)*uSunCol*.05*pow(max(-dot(v,uSun),0.),4.)*sun*(1.-ar*(1.-gr));
  outColor=vec4(haze(o,vP),1.); }`;

// The same country with a third of the work and no normal maps, for graphics chips that will not draw the one above (terrain.js, check).
export const GROUND_SIMPLE = WHEAT + /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uNearC; uniform lowp sampler2DArray uSoilC;
#ifdef GRAND
${GRAVEL}
#endif
void main(){
  vec2 p=vP.xz; float d=distance(vP,uCam); if(distance(p,uCam.xz)>uReach.z) discard; float w=nearW(p);
  vec3 n=groundN(p,w); vec3 L=groundL(p,w); vec3 use=groundU(p,w); vec3 sp=mix(texture(uFarS,farUV(p)).rgb,texture(uNearS,nearUV(p)).rgb,w);
  vec3 sat=mix(texture(uAlb,farUV(p)).rgb,texture(uNearC,nearUV(p)).rgb,w); sat=sat*sat*(sat*.2+.8); float sl=max(dot(sat,vec3(.3,.6,.1)),.004); float rd=L.z*40.;
  float f1=fbm2(p*.21); float f2=vnoise(p*.037+4.); float near=1.-smoothstep(200.,700.,d);
  float urb=smoothstep(.2,.6,use.y+(f1-.5)*.2); float wood=smoothstep(.35,.65,sp.g+(f1-.5)*.35); float ar=smoothstep(.42,.58,sp.b)*(1.-wood);
  if(ar>0.) ar*=mix(1.,smoothstep(.24,.44,textureLod(uNearS,nearUV(p),4.).b),w); // a few metres of bare earth in the grass is no field
  float gr=clamp((sat.g-sat.r*.82)/max(sat.r+sat.g,.004)*5.+.1,0.,1.);
  vec3 far=mix(vec3(sl),sat,1.1)*vec3(.98,1.04,.86)*1.1*(.78+.42*f1)*mix(1.,.62,wood*.8); far=mix(far,mix(vec3(dot(far,vec3(.3,.6,.1))),far,.62)*vec3(1.02,.98,.92)*.80,ar*(1.-gr)*.9);
#ifdef YOUNG
  far=mix(far,RAPE f1)*.90,ar*rape(p));
#endif
  vec3 col=far;
  if(near>0.){
    vec3 g=texture(uSoilC,vec3(p/2.1,1.)).rgb; vec3 e=texture(uSoilC,vec3(p/2.6,0.)).rgb; g*=g; e=e*e*vec3(.70,.55,.40); float b=clamp(.35+dot(g,vec3(.3,.6,.1))*5.9,.35,1.7);
    vec3 green=mix(vec3(.060,.092,.022),vec3(.096,.118,.034),f2)*b*(.75+.5*f1);
    col=mix(green,vec3(.066,.104,.026)*(.4+.6*b),urb*(1.-ar)); col=mix(col,mix(e*vec3(.86,.95,1.05)*(.66+.44*f1),green*.92,gr),ar*smoothstep(5.6,7.,rd)); col=mix(col,mix(e,green,.4)*.8,wood);
    float sown=0.,a=dot(p,vec2(.939,.344)); vec3 yard=vec3(.115,.112,.105)*(.75+.5*f1),e_=e;
#ifdef GRAND
    yard=vec3(.088,.088,.090)*(.70+.5*f1);
#elif defined(TRACK)
    { // slabs, as in the full ground above
      vec2 z=vec2(4.6,6.1),u=vec2(a,dot(p,vec2(.344,-.939)))+.12*f1,g_=(.5-abs(fract(u/z)-.5))*z; float j=min(g_.x,g_.y),far_=1.-smoothstep(30.,110.,d); yard=vec3(.092,.086,.077)*(.62+.55*f1); yard=mix(yard,vec3(.060,.068,.026),smoothstep(.30,.05,j)*far_*(.25+.75*smoothstep(.42,.58,f1))); }
#endif
#ifdef WINTER
    { // rows of young wheat and furrows, too
      sown=ar*smoothstep(.12,.45,gr)*smoothstep(5.6,7.,rd); float hd=smoothstep(33.,33.6,rd),x=mix(rd,a,step(.5,hd))+f1*.12,ph=x/.66*6.2832,seen=1.-smoothstep(2.2,4.6,fwidth(ph)),thick=clamp(.50+(f2-.5)*.5+(f1-.5)*.8,.14,.78);
      float on=mix(thick,smoothstep(.78-thick,1.22-thick,.5+.5*sin(ph)),seen),ta=abs(mod(a,24.)-2.); on*=1.-.85*wheel(ta-1.,fwidth(a))*hd*(1.-smoothstep(160.,380.,d)); on*=1.-.75*smoothstep(1.1,.3,abs(rd-33.3));
      { vec3 h=texture(uSoilC,vec3(p.yx/6.7,0.)).rgb; e_=mix(e,h*h*vec3(.70,.55,.40),.5); } col=mix(col,e_*vec3(.86,.95,1.05)*(.66+.44*f1)*(.70+.55*mix(.5,.5+.5*sin(ph),seen)),ar*(1.-gr)*smoothstep(5.6,7.,rd)*.9);
      col=mix(col,mix(e_*.62,mix(vec3(.082,.140,.016),vec3(.135,.178,.024),f2)*(.55+.45*b),on),sown); }
#else
    { sown=ar*smoothstep(5.6,7.,rd); float hd=smoothstep(33.,33.6,rd),x=mix(rd,a,step(.5,hd))+f1*.12,ph=x/.90*6.2832,seen=1.-smoothstep(2.2,4.6,fwidth(ph)),thick=clamp(.62+(f2-.5)*.5+(f1-.5)*.6,.25,.85),v3=vnoise(p*3.1);
      float on=mix(thick,smoothstep(.85-thick,1.15-thick,.5+.5*sin(ph)+(v3-.5)*.5),seen)*(1.-.7*smoothstep(1.2,.3,abs(rd-33.3))),ta=abs(mod(mix(rd-15.,a,hd),24.)-2.),tr2=wheel(ta-1.,mix(fwidth(rd),fwidth(a),hd))*(1.-smoothstep(160.,380.,d));
      vec3 h=texture(uSoilC,vec3(p.yx/6.7,0.)).rgb,so=mix(e,h*h*vec3(.70,.55,.40),.5)*(.60+.40*f1),low=mix(so,mix(vec3(.046,.094,.020),vec3(.080,.128,.030),v3)*(.55+.45*b),on);
      vec3 w=mix(WA,WB,f2)*(.76+.48*mix(vnoise(p*6.7)*.6+vnoise(p*vec2(13.,11.))*.4,.5,smoothstep(40.,160.,d)))*(1.-.50*tr2);
#ifdef STUBBLE
      w=cut(w,so*.9,x,v3);
#endif
      col=mix(col,mix(low,w,smoothstep(.12,.45,gr)),sown);
#ifdef YOUNG
      if(rape(p)>0.){ float g1=vnoise(p*vec2(9.,7.))*.5+vnoise(p*3.3)*.5; col=mix(col,mix(mix(vec3(.060,.088,.016),RAPE f1)*(.60+.40*g1),smoothstep(.22,.52,g1+.35*smoothstep(8.,50.,d))),vec3(.05,.06,.018),.75*tr2),sown); }
#endif
    }
#endif
    col=mix(col,col*clamp(sl*mix(1.,.76,ar*(1.-gr))/max(dot(col,vec3(.3,.6,.1)),.01),.65,1.5),(1.-urb)*(1.-wood)*smoothstep(6.,14.,rd)*.8*(1.-.8*sown));
#ifdef FALL
  { float by=max(wood,max(smoothstep(.10,.45,sp.g),.55*smoothstep(.46,.66,fbm2(p*.055+17.))*(1.-smoothstep(9.,16.,rd)))*(1.-ar)); vec2 lq=p/.11,li=floor(lq); float h=hash12(li),one=step(1.-.55*by,h)*step(length(fract(lq)-.5-(vec2(hash12(li+5.),hash12(li+9.))-.5)*.4),.42),fa=smoothstep(14.,34.,d);
    col=mix(col,mix(vec3(.17,.070,.018),vec3(.26,.170,.032),hash12(li+3.))*(.5+.7*hash12(li+7.)),mix(one*.9,by*.42,fa)*smoothstep(3.3,4.,rd)); }
#endif
    col=mix(col,yard,smoothstep(.3,.6,use.x));
#ifdef GRAND
    col=mix(col,gravel(p,1.-smoothstep(20.,60.,d)),smoothstep(.25,.5,use.z));
#endif
    col=mix(col,mix(e,green*.7,.45),(1.-smoothstep(3.1,3.9,rd))*.75); col=mix(far,col,near); }
  col*=1.+clamp(vRel,-1.,1.)*.05; float s=L.x*(d<420.?castShadow(vP,n):cloudSun(vP));
#ifdef FROST
  col=mix(col,RIME*clamp(.52+dot(col,vec3(.3,.6,.1))*4.5,.5,1.15),(.50+.48*f1)*mix(1.,.55,s)*(1.-.65*smoothstep(.3,.6,use.x))*(1.-.6*wood));
#endif
#ifdef SNOW
  col=mix(col,SNOW*(.95+.08*f2),clamp(.93+(f1-.5)*.40-wood*.40,0.,1.)*(.72+.28*smoothstep(.015,.07,dot(col,vec3(.3,.6,.1)))));
#endif
  vec3 o=col*(uSunCol*max(dot(n,uSun),0.)*s/PI+skyIrr(n)/PI*L.y+uSunCol*.026*L.y);
#if defined(TRACK)&&!defined(GRAND)&&defined(WINTER)&&!defined(SNOW)
  { float l=fbm2(p*.085+31.)*.8+f1*.2,pud=smoothstep(.630,.645,l)*smoothstep(.3,.6,use.x)*near; if(pud>0.){ vec3 v=normalize(uCam-vP),R=reflect(-v,n); o=mix(o,o*.25+(.02+.98*pow(1.-clamp(dot(n,v),0.,1.),5.))*skyLod(vec3(R.x,abs(R.y)+.01,R.z),1.),pud); } }
#endif
  outColor=vec4(haze(o,vP),1.); }`;
