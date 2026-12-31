// The ground around Broughton: grass verges, pasture, crops, lawns and woodland floor. Takes the place of the limestone
// hillside in terrain.js. The cover map holds woods in green and ploughed land in blue.

// Old airfield concrete, on a motor circuit: slabs laid square to the runway, with weeds in the joints; along the west side it
// has a skin of old tarmac. near: how much of the detail to show
export const SLABS = /* glsl */`
vec3 slabs(vec2 p,float near){
  float f=fbm2(p*.23),g=fbm2(p*1.3+4.),q=vnoise(p*11.),tar=smoothstep(-70.,-80.,p.x+8716.+(p.y-9220.)*.36); vec2 u=vec2(dot(p,vec2(.939,.344)),dot(p,vec2(.344,-.939)))+.10*(vec2(g,q)-.5),z=vec2(4.6,6.1),id=floor(u/z),e=(.5-abs(fract(u/z)-.5))*z; float j=min(e.x,e.y),k=hash12(id);
  vec3 c=mix(vec3(.084,.077,.067)*(.80+.26*k),vec3(.046,.044,.042),tar)*(.62+.42*g+.30*f+.16*(q-.5)*near); float cr=smoothstep(.035,.0,abs(vnoise(p*.55+g)-.5))*step(.45,hash12(id+7.))*near; c*=1.-.40*cr*(1.-tar*.5);
  c*=1.-.55*smoothstep(.10,.015,j)*near*(1.-tar); float w=smoothstep(.50,.62,fbm2(p*.45+9.)*.72+q*.28)*max(smoothstep(.34,.05,j-.12*g)*(1.-tar),.55*cr); return mix(c,vec3(.075,.092,.030)*(.6+.8*q),w*.85);
}`;
export const GROUND_FRAGMENT = /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uNearC; uniform lowp sampler2DArray uSoilC,uSoilN; // layers: earth, grass, fallen leaves
struct M{ vec3 c; float h; vec3 n; float r; float ao; };
vec3 lin(vec3 c){ return c*c*(c*.2+.8); } float lum(vec3 c){ return dot(c,vec3(.3,.6,.1)); }
M flat_(float k,vec2 uv){ vec4 a=texture(uSoilC,vec3(uv,k)),b=texture(uSoilN,vec3(uv,k)); vec2 t=b.xy*2.-1.; return M(lin(a.rgb),a.a,vec3(t.x,0.,t.y),b.z,b.w); }
void main(){
  vec2 p=vP.xz; float d=distance(vP,uCam); if(distance(p,uCam.xz)>uReach.z) discard; vec3 v=normalize(uCam-vP); float w=nearW(p);
  vec3 n=groundN(p,w),L=groundL(p,w),sp=mix(texture(uFarS,farUV(p)).rgb,texture(uNearS,nearUV(p)).rgb,w); vec3 sat=lin(mix(texture(uAlb,farUV(p)).rgb,texture(uNearC,nearUV(p)).rgb,w)),use=groundU(p,w);
  float rd=L.z*40.,nd=1.-smoothstep(220.,900.,d),md=1.-smoothstep(1500.,5000.,d);
  float f1=fbm2(p*.21),f2=fbm2(p*.037+4.),f3=fbm2(p*1.3+2.),jit=(f1-.5)*.5;
  float urb=smoothstep(.2,.6,use.y+jit*.4),wood=smoothstep(.35,.65,sp.g+jit*.7),ar=smoothstep(.42,.58,sp.b+jit*.25)*(1.-wood);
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
    vec3 soil=s.c*vec3(.70,.53,.38)*(.75+.5*f1); vec3 leaf=mix(vec3(.052,.088,.026),vec3(.090,.112,.040),f2)*(.62+.38*gl)*(.8+.4*f3); vec3 cr=mix(soil,leaf,gr);
    vec3 floor_=mix(l.c*vec3(.95,.78,.58)*1.3,green*.55*blade,smoothstep(.40,.62,f1+(f2-.5)*.5));
    vec3 yard=vec3(.115,.112,.105)*(.7+.35*s.h)*(.75+.5*f1);
#ifdef TRACK
    yard=slabs(p,1.-smoothstep(40.,130.,d));
#endif
    col=mix(past,lawn,urb*(1.-ar)); col=mix(col,cr,ar*smoothstep(5.6,7.,rd)); col=mix(col,floor_,wood); float pv=smoothstep(.3,.6,use.x+jit*.25); col=mix(col,yard,pv);
    float lit=wood; dn=mix(mix(g.n,s.n,ar*(1.-gr)),l.n,lit)*mix(1.,.5,urb); ao=mix(mix(g.ao,s.ao,ar*(1.-gr)),l.ao,lit); ao*=1.+clamp(vRel,-1.,1.)*.05; rough=.93;
    // the verge: longer and paler towards the hedge, worn and dusty at the edge of the tarmac
    float ed=1.-smoothstep(3.1,3.9,rd+(f3-.5)*1.1); col=mix(col,mix(s.c*vec3(.62,.54,.44),green*.7*blade,.45),ed*.75);
    // over the whole field, the tone the satellite saw
    float want=sl*1.05; vec3 th=mix(hue,vec3(1.),.45); vec3 field=col*clamp(want/max(lum(col),.01),.62,1.55)*mix(vec3(1.),th,.55); col=mix(col,field,(1.-urb)*(1.-wood)*(1.-pv)*smoothstep(6.,14.,rd)*.85);
  }
  float br=mix(1.,.76+.34*f1+.18*f2,md); vec3 fc=mix(vec3(sl),sat,1.12)*vec3(.98,1.04,.86)*1.12*br; fc=mix(fc,fc*vec3(.58,.68,.52),smoothstep(.3,.7,sp.g)*.6);
#ifdef WINTER
  fc=mix(vec3(dot(fc,vec3(.3,.6,.1))),fc,.80)*vec3(1.,.93,.92);
#endif
  col=mix(fc,col,nd);
  vec3 N=normalize(n+dn*nd*.9);
  float tr=smoothstep(.3,.7,sp.g); if(nd<1.&&tr>.01){ vec2 q=p*.13; float a=vnoise(q),b=vnoise(q+vec2(.3,0)),c=vnoise(q+vec2(0,.3)); N=normalize(N+vec3(a-b,0,a-c)*1.0*tr*(1.-nd)*md); col*=mix(1.,.5+.95*a,tr*(1.-nd)*md); }
  float wet=1.-smoothstep(.1,.7,vP.y+(f1-.5)*.4); col=mix(col,vec3(.055,.045,.030)*(.7+.6*f3),wet*.85); rough=mix(rough,.4,wet*.7);
  float cs=d<420.?castShadow(vP,n):cloudSun(vP),sun=L.x*cs; vec3 o=shade(col,N,v,rough,0.,sun*mix(1.,.6,tr*(1.-nd)),max(ao,.5)*L.y*(1.-.45*wood*nd));
  o+=col*uSunCol*vec3(.026,.026,.018)*L.y*(1.+1.6*(1.-nd));
  // light through the blades when looking towards the sun
  o+=col*vec3(1.2,1.25,.4)*uSunCol*.05*pow(max(-dot(v,uSun),0.),4.)*sun*(1.-ar*(1.-gr));
  outColor=vec4(haze(o,vP),1.); }`;

// The same country with a third of the work and no normal maps, for graphics chips that will not draw the one above (terrain.js, check).
export const GROUND_SIMPLE = /* glsl */`
in vec3 vP; in float vRel; uniform sampler2D uNearC; uniform lowp sampler2DArray uSoilC;
void main(){
  vec2 p=vP.xz; float d=distance(vP,uCam); if(distance(p,uCam.xz)>uReach.z) discard; float w=nearW(p);
  vec3 n=groundN(p,w); vec3 L=groundL(p,w); vec3 use=groundU(p,w); vec3 sp=mix(texture(uFarS,farUV(p)).rgb,texture(uNearS,nearUV(p)).rgb,w);
  vec3 sat=mix(texture(uAlb,farUV(p)).rgb,texture(uNearC,nearUV(p)).rgb,w); sat=sat*sat*(sat*.2+.8); float sl=max(dot(sat,vec3(.3,.6,.1)),.004); float rd=L.z*40.;
  float f1=fbm2(p*.21); float f2=vnoise(p*.037+4.); float near=1.-smoothstep(200.,700.,d);
  float urb=smoothstep(.2,.6,use.y+(f1-.5)*.2); float wood=smoothstep(.35,.65,sp.g+(f1-.5)*.35); float ar=smoothstep(.42,.58,sp.b)*(1.-wood);
  float gr=clamp((sat.g-sat.r*.82)/max(sat.r+sat.g,.004)*5.+.1,0.,1.);
  vec3 far=mix(vec3(sl),sat,1.1)*vec3(.98,1.04,.86)*1.1*(.78+.42*f1)*mix(1.,.62,wood*.8); vec3 col=far;
  if(near>0.){
    vec3 g=texture(uSoilC,vec3(p/2.1,1.)).rgb; vec3 e=texture(uSoilC,vec3(p/2.6,0.)).rgb; g*=g; e=e*e*vec3(.70,.55,.40); float b=clamp(.35+dot(g,vec3(.3,.6,.1))*5.9,.35,1.7);
    vec3 green=mix(vec3(.060,.092,.022),vec3(.096,.118,.034),f2)*b*(.75+.5*f1);
    col=mix(green,vec3(.066,.104,.026)*(.4+.6*b),urb*(1.-ar)); col=mix(col,mix(e*(.75+.5*f1),green*.92,gr),ar*smoothstep(5.6,7.,rd)); col=mix(col,mix(e,green,.4)*.8,wood);
    col=mix(col,col*clamp(sl/max(dot(col,vec3(.3,.6,.1)),.01),.65,1.5),(1.-urb)*(1.-wood)*smoothstep(6.,14.,rd)*.8);
    col=mix(col,vec3(.115,.112,.105)*(.75+.5*f1),smoothstep(.3,.6,use.x)); col=mix(col,mix(e,green*.7,.45),(1.-smoothstep(3.1,3.9,rd))*.75); col=mix(far,col,near); }
  col*=1.+clamp(vRel,-1.,1.)*.05; float s=L.x*(d<420.?castShadow(vP,n):cloudSun(vP));
  vec3 o=col*(uSunCol*max(dot(n,uSun),0.)*s/PI+skyIrr(n)/PI*L.y+uSunCol*.026*L.y); outColor=vec4(haze(o,vP),1.); }`;
