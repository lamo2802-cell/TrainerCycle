// The rider. The body is a baked vertex animation (24 poses per pedal turn, seated and standing); the bike is
// separate parts so wheels, cranks and pedals turn on their own.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';

export const KITS = {
  green: { jersey: [.012, .16, .075], accent: [.80, .86, .80], bibs: [.012, .013, .015], sock: [.78, .79, .78], shoe: [.80, .80, .79], helmet: [.80, .81, .80], frame: [.010, .055, .040] },
  coral: { jersey: [.62, .105, .075], accent: [.86, .80, .74], bibs: [.014, .014, .02], sock: [.82, .80, .78], shoe: [.82, .82, .80], helmet: [.82, .82, .80], frame: [.42, .43, .44] },
  sky: { jersey: [.045, .20, .46], accent: [.85, .86, .86], bibs: [.012, .015, .03], sock: [.05, .16, .36], shoe: [.05, .05, .055], helmet: [.05, .055, .065], frame: [.55, .56, .57] },
};
const BODY = /* glsl */`
uniform highp sampler2D uVat; uniform vec4 uAnim; uniform int uV; // phase in frames, standing mix, frames per clip, texture width
in float vid;
vec3 octD(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
vec4 fr(int f){ int i=f*uV+int(vid+.5); int w=int(uAnim.w); return texelFetch(uVat,ivec2(i%w,i/w),0); }
void clip_(int c,out vec3 p,out vec3 n){ int N=int(uAnim.z); float t=mod(uAnim.x,uAnim.z); int a=int(t),b=(a+1)%N; vec4 A=fr(c*N+a),B=fr(c*N+b); float k=fract(t); p=mix(A.xyz,B.xyz,k); vec2 ea=vec2(floor(A.w/256.),mod(A.w,256.))/127.-1.,eb=vec2(floor(B.w/256.),mod(B.w,256.))/127.-1.; n=normalize(mix(octD(ea),octD(eb),k)); }
void bodyP(out vec3 p,out vec3 n){ clip_(0,p,n); if(uAnim.y>.001){ vec3 q,m; clip_(1,q,m); p=mix(p,q,uAnim.y); n=normalize(mix(n,m,uAnim.y)); } }`;

export async function loadRider(base, sex, kit, tex) {
  const res = await fetch(base + `data/rider-${sex}.bin`); if (!res.ok) throw new Error('rider ' + res.status); let raw = await res.arrayBuffer(); const h8 = new Uint8Array(raw, 0, 2); if (h8[0] === 0x1f && h8[1] === 0x8b) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const hl = new DataView(raw).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hl))), TY = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, float32: Float32Array, uint32: Uint32Array }; const get = k => { const a = H.a[k]; return new TY[a.t](raw, 4 + hl + a.o, a.n); };
  const nV = H.verts, nF = H.frames * H.clips, p0 = get('p0'), p1 = get('p1'), nn = get('nn'), W = 2048, tH = Math.ceil(nV * nF / W), T = new Float32Array(W * tH * 4), P = new Int32Array(nV * 3), Q = new Int32Array(nV * 2);
  for (let f = 0; f < nF; f++) { for (let c = 0; c < 3; c++) { let run = 0; for (let v = 0; v < nV; v++) { const i = (f * 3 + c) * nV + v; let d = p0[i] | p1[i] << 8; if (d > 32767) d -= 65536; if (f === 0) { run += d; P[v * 3 + c] = run; } else P[v * 3 + c] += d; } } for (let c = 0; c < 2; c++) for (let v = 0; v < nV; v++) Q[v * 2 + c] += nn[(f * 2 + c) * nV + v];
    for (let v = 0; v < nV; v++) { const o = (f * nV + v) * 4; T[o] = P[v * 3] / 8000; T[o + 1] = P[v * 3 + 1] / 8000; T[o + 2] = P[v * 3 + 2] / 8000; T[o + 3] = (Q[v * 2] + 127) * 256 + Q[v * 2 + 1] + 127; } }
  const vat = new THREE.DataTexture(T, W, tH, THREE.RGBAFormat, THREE.FloatType); vat.needsUpdate = true;
  const k = KITS[kit] || KITS.green, pal = Array.from({ length: 19 }, () => new THREE.Vector4(.5, .5, .5, .8)); const set = (i, c, r) => pal[i].set(...c, r);
  set(0, [.50, .285, .195], .52); set(1, k.jersey, .82); set(2, k.bibs, .72); set(3, k.sock, .9); set(4, k.shoe, .32); set(5, [.03, .03, .03], .6); set(6, k.helmet, .24); set(7, [.03, .035, .05], .04); set(8, [.018, .018, .02], .85); set(9, k.frame, .22); set(10, [.018, .018, .020], .32); set(11, [.022, .022, .023], .85); set(12, [.52, .52, .54], .30); set(13, [.02, .02, .021], .75); set(14, [.020, .020, .021], .55); set(15, [.72, .74, .74], .45); set(16, [.03, .02, .015], .8); set(17, [.6, .6, .58], .15); set(18, [.5, .01, .01], .3);
  // name across the back and chest, drawn once
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 132px Oswald, "Arial Narrow", Arial, sans-serif'; x.fillText('TRAINERCYCLE', 512, 132, 960); const logo = new THREE.CanvasTexture(cv); logo.anisotropy = 8;
  const uni = { uVat: { value: vat }, uAnim: { value: new THREE.Vector4(0, 0, H.frames, W) }, uV: { value: nV }, uPal: { value: pal }, uAcc: { value: new THREE.Vector3(...k.accent) }, uLogo: { value: logo }, uH: { value: H.height }, uBrake: { value: 0 } };
  const FS = COMMON + SHADOW + GROUND + LIGHT + /* glsl */`uniform vec4 uPal[19]; uniform vec3 uAcc; uniform sampler2D uLogo; uniform float uH,uBrake; in vec3 vP; in vec3 vN; in vec3 vR; flat in int vM; in float vDk; in vec3 vL;
void main(){ int m=vM; vec3 n=normalize(vN),v=normalize(uCam-vP); if(dot(n,v)<0.&&(m==7||m==1||m==2||m==14)) n=-n; vec4 q=uPal[m]; vec3 c=q.rgb; float r=q.a,me=0.,coat=0.,ao=1.; vec3 a=vR/uH; float ax=abs(vR.x);
#ifdef BODY
  if(m==0){ float hair=vDk; c=mix(c,vec3(.028,.019,.013),hair); c*=.90+.22*vnoise(vR.xy*70.); if(a.y>.88&&vR.z<0.) c*=mix(vec3(1.),vec3(1.10,.88,.86),smoothstep(.03,.0,abs(a.y-.905))); }
  if(m==1){ float hem=uH*.545; float band=smoothstep(.004,.0,abs(vR.y-uH*.735)-.012); float sl=smoothstep(uH*.158,uH*.160,ax); float yoke=smoothstep(uH*.752,uH*.754,vR.y-ax*.12); vec3 j=c; c=mix(c,c*.42,yoke); c=mix(c,uAcc,band*(1.-sl)); 
     if(vR.y<uH*.735+.036&&vR.y>uH*.735-.12&&ax<.17){ vec2 lu=vec2(vR.x*(vR.z>0.?1.:-1.)/.30+.5,(vR.y-(uH*.735-.062))/.075+.5); if(lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.) c=mix(c,uAcc,texture(uLogo,lu).r); }
     if(vR.z>0.02){ float py=uH*.615; float ln=smoothstep(.0022,.0008,abs(vR.y-py))*step(ax,uH*.075)+smoothstep(.0020,.0007,min(abs(ax-uH*.026),abs(ax-uH*.075)))*step(vR.y,py); c*=1.-.55*ln; } else c*=1.-.5*smoothstep(.0022,.0008,ax);
     float w=fbm2(vec2(vR.x*38.+vR.y*14.,vR.y*30.))-.5; n=normalize(n+vec3(w,w*.6,-w)*.20); c*=.97+.06*vnoise(vR.xy*900.); }
  if(m==2){ float g=smoothstep(.0,.004,uH*.335-vR.y); c=mix(c,uAcc*.55,g*.0); float w=fbm2(vR.xy*40.)-.5; n=normalize(n+vec3(w,0,-w)*.14); float hm=uH*.316; c=mix(c,uPal[1].rgb*.9,smoothstep(.030,.028,vR.y-hm)); }
  if(m==3){ c=mix(c,uPal[1].rgb,smoothstep(.0,.003,vR.y-uH*.083)*.9); c*=.92+.12*step(.5,fract(vR.y*420.)); }
  if(m==6){ c=mix(c,vec3(.012),smoothstep(.18,.42,vDk)); r=mix(r,.7,smoothstep(.18,.42,vDk)); ao=1.-.75*vDk; coat=1.-vDk; }
  if(m==7){ me=.9; float f=1.-max(dot(n,v),0.); c=mix(vec3(.30,.10,.42),vec3(.95,.42,.10),smoothstep(.0,.8,f+n.y*.4)); }
#else
  if(m==9){ coat=1.; float s=vL.y; } if(m==10){ coat=.35; float w=step(.5,fract((vL.x+vL.y+vL.z)*160.)); c*=.85+.3*w; } if(m==12) me=1.; if(m==11){ r=.9; c*=mix(1.,1.7,smoothstep(.004,.0,abs(vL.x)-.008)); } if(m==15){ c=mix(uAcc,uPal[1].rgb,smoothstep(.0,.004,abs(vL.y-.48)-.04)); }
#endif
  vec3 L=groundL(vP.xz,1.); float s=castShadow(vP,n)*L.x; vec3 up=vec3(.17,.155,.13)*uSunCol*uSun.y/PI*s; vec3 o;
  if(m==0){ float nl=dot(n,uSun); vec3 wrap=clamp((vec3(nl)+vec3(.36,.16,.10))/(1.+vec3(.36,.16,.10)),0.,1.); o=c/PI*(uSunCol*wrap*s+skyIrr(n)*ao); vec3 h=normalize(uSun+v); o+=uSunCol*max(nl,0.)*s*(.055*pow(max(dot(n,h),0.),26.)); o+=skyLod(reflect(-v,n)*vec3(1,sign(reflect(-v,n).y),1),5.)*.035*(.3+pow(1.-max(dot(n,v),0.),4.)); }
  else { o=shade(c,n,v,r,me,s,ao*mix(1.,L.y,.6)); if(m==1||m==2||m==3){ o+=c*.35*pow(1.-max(dot(n,v),0.),3.)*(uSunCol*s*.06+skyIrr(n)*.25); } }
  if(coat>0.){ float nv=max(dot(n,v),0.); float F=.04+.96*pow(1.-nv,5.); vec3 R=reflect(-v,n); vec3 e=R.y>0.?skyLod(R,2.):up*1.6; vec3 h=normalize(uSun+v); o=mix(o,e,F*coat*.8)+uSunCol*s*coat*.04*min(D_ggx(max(dot(n,h),0.),.05),90.)*max(dot(n,uSun),0.)*.25; }
  o+=c*up*max(-n.y*.5+.5,0.)*.55*(1.-me);
  if(m==18) o=vec3(6.,.12,.08)*(.35+.9*smoothstep(.80,.9,fract(uTime*1.6)));
  outColor=vec4(haze(o,vP),1.); }`;
  const VB = BODY + `in vec3 rest; in float mid; in float dark; out vec3 vP; out vec3 vN; out vec3 vR; flat out int vM; out float vDk; out vec3 vL; void main(){ vec3 p,n; bodyP(p,n); vR=rest; vM=int(mid+.5); vDk=dark; vL=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const VR = `in float mid; out vec3 vP; out vec3 vN; out vec3 vR; flat out int vM; out float vDk; out vec3 vL; void main(){ vR=position; vL=position; vM=int(mid+.5); vDk=0.; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const g = new THREE.BufferGeometry(), ids = new Float32Array(nV).map((_, i) => i), rs = get('rest'); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nV * 3), 3)); g.setAttribute('vid', new THREE.BufferAttribute(ids, 1)); g.setAttribute('rest', new THREE.BufferAttribute(Float32Array.from(rs, a => a / 8000), 3)); g.setAttribute('mid', new THREE.BufferAttribute(Float32Array.from(get('mat')), 1)); g.setAttribute('dark', new THREE.BufferAttribute(Float32Array.from(get('dark'), a => a / 255), 1)); g.setIndex(new THREE.BufferAttribute(get('f').slice(), 1));
  const mb = mat({ uniforms: uni, defines: { BODY: 1 }, side: THREE.DoubleSide, vertexShader: VB, fragmentShader: FS }), mp = mat({ uniforms: uni, side: THREE.DoubleSide, vertexShader: VR, fragmentShader: FS }), db = mat({ uniforms: uni, side: THREE.DoubleSide, vertexShader: BODY + 'void main(){ vec3 p,n; bodyP(p,n); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'void main(){ outColor=vec4(1.); }' });
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean); const body = new THREE.Mesh(g, mb); body.frustumCulled = false; body.userData.depth = db; lean.add(body);
  const part = n => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(get(n + '_v').slice(), 3)); G.setAttribute('mid', new THREE.BufferAttribute(Float32Array.from(get(n + '_m')), 1)); G.setIndex(new THREE.BufferAttribute(get(n + '_f').slice(), 1)); G.computeVertexNormals(); const o = new THREE.Mesh(G, mp); o.frustumCulled = false; return o; };
  const frame = part('frame'), fw = part('fw'), rw = part('rw'), crank = part('crank'), pl = part('pl'), pr = part('pr'); fw.position.set(...H.axf); rw.position.set(...H.axr); crank.position.set(...H.bb); lean.add(frame, fw, rw, crank, pl, pr); root.userData.cast = true;
  return {
    root, info: H,
    // phase: crank angle in radians, dist: metres rolled, stand: 0..1, roll: lean angle in radians
    pose(phase, dist, stand, roll, coast) { const f = phase / (2 * Math.PI) * H.frames; uni.uAnim.value.x = ((f % H.frames) + H.frames) % H.frames; uni.uAnim.value.y = stand; const a = dist / H.wheel; fw.rotation.x = rw.rotation.x = -a; crank.rotation.x = -phase; const R = H.cr; for (const [o, s, sd] of [[pr, 1, 1], [pl, -1, -1]]) { const y = R * Math.cos(phase) * s, z = -R * Math.sin(phase) * s; o.position.set(H.bb[0] + sd * H.pedalx, H.bb[1] + y, H.bb[2] + z); o.rotation.x = -(17 - 9 * Math.sin(phase + (s < 0 ? Math.PI : 0) + .35)) * Math.PI / 180; } lean.rotation.z = roll + Math.sin(phase) * .055 * stand; },
  };
}
