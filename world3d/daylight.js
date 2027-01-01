// The hour and the weather: where the sun stands over this place at this moment, a sky to match, and the light that comes
// from it, on through dusk into a night lit by street lamps. The weather is the real one (weather.js) or one that was picked.
// Everything here ends up in the shared numbers of glsl.js; without it the world keeps its bright summer day.
import * as THREE from './lib/three.module.min.js';
import { U, mode, plainDay } from './glsl.js';
import { sunAt, festival } from './almanac.js';

const RAD = Math.PI / 180, DAY = 864e5, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// a moment of today: 'now', or a part of the day as it is in this season
export function moment(time, lat, lon, now = Date.now()) {
  if (time === 'day') return [0, 1.5].every(h => sunAt(now + h * 36e5, lat, lon).el > 8) ? now : moment('midday', lat, lon, now); // daylight for the next hour and a half: the real hour, or else midday
  if (!time || time === 'now') return now; const noon = Math.floor(now / DAY) * DAY + DAY / 2 - lon / 360 * DAY, at = (h, el, up) => { let a = noon - DAY / 2, b = noon; if (!up) { a = noon; b = noon + DAY / 2; } for (let i = 0; i < 30; i++) { const m = (a + b) / 2, e = sunAt(m, lat, lon).el; if (e < el === up) a = m; else b = m; } return a; };
  return time === 'morning' ? at(0, Math.min(9, sunAt(noon, lat, lon).el * .6), true) : time === 'late' ? at(0, 9, false) : time === 'dusk' ? at(0, 4.5, false) : time === 'evening' ? at(0, 5, false) : time === 'night' ? noon + DAY / 2 : noon;
}

const SKY = /* glsl */`
uniform vec3 uTo,uTop; uniform float uCover,uFog,uGlow; const vec3 bR=vec3(5.8,13.5,33.1)*1e-3,oz=vec3(.65,1.88,.085)*1e-3; const float bM=5e-3,Re=6360.,Ra=6420.;
float out_(vec3 o,vec3 d,float R){ float b=dot(o,d),h=b*b-dot(o,o)+R*R; return h<0.?-1.:-b+sqrt(h); }
bool earth(vec3 o,vec3 d){ float b=dot(o,d); return b<0.&&b*b-dot(o,o)+Re*Re>0.; }
vec2 dens(vec3 p){ float h=max(length(p)-Re,0.); return exp(-h/vec2(8.,1.2)); }
vec3 through(vec3 o,vec3 d){ if(earth(o,d)) return vec3(0.); float l=out_(o,d,Ra)/6.; vec2 s=vec2(0.); for(int i=0;i<6;i++) s+=dens(o+d*(float(i)+.5)*l)*l; return exp(-(bR+oz)*s.x-bM*1.1*s.y); }
vec3 air(vec3 d,int N){ d=normalize(vec3(d.x,max(d.y,.004),d.z)); vec3 o=vec3(0.,Re+.15,0.); float L=out_(o,d,Ra),mu=dot(d,uTo); float pR=.0597*(1.+mu*mu),g=.76,pM=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5); vec2 s=vec2(0.); vec3 c=vec3(0.); float a=0.;
  for(int i=0;i<N;i++){ float b=(float(i)+1.)/float(N); b=b*b*L; float dl=b-a; vec3 p=o+d*(a+b)*.5; a=b; vec2 q=dens(p)*dl; s+=q*.5; vec3 T=exp(-(bR+oz)*s.x-bM*1.1*s.y),S=through(p,uTo); c+=T*S*(bR*q.x*(pR+.045)+bM*q.y*(pM*.8+.03)); s+=q*.5; }
  return c*uTop*1.25; }
`, NOISE = /* glsl */`
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s*1.016; }
float billow(vec2 p){ float s=0.,a=.55; for(int i=0;i<4;i++){ s+=a*(1.-abs(2.*vn(p)-1.)); p=mat2(1.7,1.1,-1.1,1.7)*p+5.3; a*=.48; } return s; }
float heap(vec2 p,float h){ return vn(p*1.1)*.42+vn(p*2.3+9.)*.27+billow(p*4.3+h*.7)*.27-.17*h*h-.05*smoothstep(.12,.0,h); }`;
const sheet = f => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uTo: { value: new THREE.Vector3() }, uTop: { value: new THREE.Vector3(19.5, 18.2, 16.4) }, uCover: { value: 0 }, uFog: { value: 0 }, uGlow: { value: 1 }, uSeed: { value: new THREE.Vector2() }, uSky: { value: null }, uK: { value: 1 } },
  vertexShader: `precision highp float; ${SKY} out vec2 vU; flat out vec3 vZ,vS; void main(){ vU=position.xy*.5+.5; vZ=air(normalize(vec3(-uTo.x*.6,1.,-uTo.z*.6)),20); vS=uTop*through(vec3(0.,Re+1.5,0.),normalize(uTo+vec3(0.,.012,0.))); gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: 'precision highp float; in vec2 vU; flat in vec3 vZ,vS; layout(location=0) out vec4 o; uniform vec2 uSeed; uniform sampler2D uSky; uniform float uK;\n' + SKY + NOISE + f });
const DRAW = /* glsl */`void main(){ float e=1.-vU.y; e=e*e*1.5708; float a=vU.x*6.28319; vec3 d=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e)); vec3 c=air(d,16);
  // the lamps of Scunthorpe, away to the west, and of the villages, on the haze and on the clouds
  float w=.35+.65*pow(max(0.,-d.x*.92+d.z*-.38),2.); vec3 night=vec3(.0125,.0160,.0260)+vec3(.040,.026,.014)*w*exp(-e*7.); c+=night*uGlow;
  // Heaps of cloud with a flat floor and a knobbly top, stood in a layer and looked through from below: a few steps up through it,
  // each with the light that comes to it past the cloud on its sunny side. A closed sky is a grey sheet with a slow swell in it.
  float ov=smoothstep(.55,.95,uCover),day=max(uTo.y,0.),th=mix(.655,.44,uCover)-.26*ov; vec3 E=vS*(day+.02)+vZ*3.6; vec3 cl=vec3(0.); float k=0.;
  vec2 q=d.xz/(d.y+.085)*1.15,toS=uTo.xz/max(length(uTo),.2); if(d.y>.006&&ov<.99){ float T=1.,g=pow(max(dot(d,uTo),0.),6.),j=h12(gl_FragCoord.xy); const float N=12.;
    for(float i=0.;i<N;i++){ float h=(i+j)/N; vec2 p=q*(1.+.17*h)+uSeed; float den=heap(p,h)-th; if(den<=0.) continue; float a=1.-exp(-den*(26.-14.*h)*smoothstep(0.,.03,den));
      float od=max(heap(p+toS*.05,h+.10)-th,0.)+1.6*max(heap(p+toS*.16,h+.28)-th,0.); float lit=exp(-od*13.)*.8+.2*exp(-od*3.); vec3 c1=vS*lit*(.30+.55*g*(1.-min(den*6.,1.)))+vZ*mix(1.05,2.1,h); cl+=T*a*c1; k+=T*a; T*=1.-a; if(T<.03) break; }
    cl/=max(k,1e-3); }
  vec2 z=q*.8+uSeed; vec2 bend=vec2(fb(z*.7+11.),fb(z*.7+27.))-.5; float n=fb(z*.62+bend*1.3),n2=billow(z*1.5+bend*1.6);
  vec3 flat_=mix(vec3(dot(E,vec3(.25,.55,.2))),E,.25)*vec3(.30,.315,.335)*.62*(.72+.42*d.y)*(.62+.50*n+.34*n2); cl=mix(cl,flat_,ov); k=mix(k,1.,ov); cl+=(night+vec3(.018,.012,.007)*w)*uGlow*1.25;
  k*=mix(smoothstep(.0,.10,d.y)*.9,1.,ov); c=mix(c,cl,k); vec3 mist=mix(mix(vec3(dot(E,vec3(.25,.55,.2))),E,.3)*.30*.52+night*1.6*uGlow,c,.06); c=mix(c,mist,max(uFog,exp(-e*26.)*.55*ov)); c=max(c,0.); o=vec4(sqrt(c/(2.+c)),k); }`;
const LOOK = /* glsl */`void main(){ float y=vU.y,a=vU.x*6.28319; vec2 u=vec2(vU.x,1.-sqrt(asin(y)/1.5708)); vec3 e=textureLod(uSky,u,5.).rgb; e*=e; vec3 c=e*2./max(1.-e,.004); o=vec4(sqrt(clamp(c*uK,0.,1.)),1.); }`;

export class Daylight {
  // held: a place without a night: morning, or 'late', when the sun goes down slowly and then stays where it is
  // when: { time: now | day | morning | midday | evening | night, weather: a Weather, season: now | spring | summer | harvest | autumn | fall | winter, fest: now | christmas | halloween | none }
  constructor(renderer, place, when, small) {
    this.r = renderer; this.lat = place.live[0]; this.lon = place.live[1]; const now = Date.now(); this.skip = moment(when.time, this.lat, this.lon, now) - now; this.hold = when.time === 'night'; this.until = when.time === 'day' ? now + 54e5 : when.held && when.time === 'late' ? now + moment('dusk', this.lat, this.lon, now) - moment('late', this.lat, this.lon, now) : when.held ? now + 9e6 : Infinity; this.wx = when.weather; this.seen = { ...this.wx.now }; this.W = small ? 1024 : 2048; this.H = small ? 256 : 512;
    const D = new Date(now + this.skip), m = D.getMonth() + D.getDate() / 32, year = m < 3 || m >= 10.45 ? 'winter' : m < 5.1 ? 'spring' : m < 6.2 ? 'summer' : m < 7.7 ? 'harvest' : m < 9.1 ? 'autumn' : 'fall', now_ = !when.season || when.season === 'now', season = now_ ? this.wx.pick === 'frost' || this.wx.pick === 'snow' ? 'winter' : year : when.season; this.winter = mode.winter = season === 'winter';
    mode.crop = { spring: 'YOUNG', harvest: 'RIPE', autumn: 'STUBBLE', fall: 'STUBBLE' }[season] || ''; mode.fall = season === 'fall'; /* leaves turn from early October and are down by mid November */ // the wheat: in ear in June, golden from early July, cut from late August
    // cold: people wear a coat, riders long sleeves and leggings
    const t = this.wx.pick || !now_ ? undefined : this.seen.temp; mode.cold = t === undefined ? this.winter : t < (this.winter ? 15 : 11);
    // white frost on the land: in winter, when it freezes there now and nothing falls, or picked as the weather
    mode.frost = this.winter && (this.wx.pick === 'frost' || !this.wx.pick && now_ && this.seen.temp <= 1 && !this.seen.rain); // snow lies where it is snowing, unless it is too warm for that
    mode.snow = this.winter && this.seen.snow > .5 && this.seen.temp <= 1.5 && (!!this.wx.pick || now_); if (mode.frost || mode.snow) mode.cold = true;
    mode.fest = ['christmas', 'halloween'].includes(when.fest) ? when.fest : when.fest === 'none' ? '' : festival(now);
    // lamps are put into the shaders when they will be needed: it is dark, or will be before a long ride is over
    let low = 90; for (let h = 0; h < (when.time === 'day' ? 1.5 : 4); h += .25) low = Math.min(low, sunAt(this.time + (this.hold ? 0 : h * 36e5), this.lat, this.lon).el); mode.night = !when.held && (low < 3 || this.seen.cover > .5 && low < 6);
    const T = () => { const t = new THREE.WebGLRenderTarget(this.W, this.H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }); return t; };
    this.maps = [T(), T()]; this.on = 0; this.lo = new THREE.WebGLRenderTarget(48, 24, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.px = new Uint8Array(48 * 24 * 4);
    this.draw = sheet(DRAW); this.look = sheet(LOOK); this.draw.uniforms.uSeed.value.set(Math.random() * 90, Math.random() * 90); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.tri); this.cam = new THREE.Camera();
    this.ex = 1; this.next = 0; this.strip = -1; this.begin(); while (this.strip >= 0) this.paint(); this.use();
  }
  get time() { return Math.min(Date.now(), this.until) + this.skip; } // a race does not ride on into the evening
  begin() {
    const s = sunAt(this.hold ? this.time - 0 : this.time, this.lat, this.lon), w = this.seen; this.el = s.el; this.az = s.az; const a = s.az * RAD, e = Math.max(s.el, -18) * RAD, u = this.draw.uniforms; u.uTo.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); u.uCover.value = w.cover; u.uFog.value = w.fog; u.uGlow.value = 1; this.strip = 0;
  }
  // the sky is painted a strip at a time, so that no picture has to wait for it
  paint(n = 16) {
    const r = this.r, t = this.maps[1 - this.on], h = this.H / n, was = r.getRenderTarget(); if (this.strip < n) { t.scissorTest = true; t.scissor.set(0, this.strip * h, this.W, h); t.texture.generateMipmaps = this.strip === n - 1; this.tri.material = this.draw; r.setRenderTarget(t); r.render(this.sc, this.cam); this.strip++; }
    else { this.look.uniforms.uSky.value = t.texture; this.look.uniforms.uK.value = this.ex * .3; this.tri.material = this.look; r.setRenderTarget(this.lo); r.render(this.sc, this.cam); r.readRenderTargetPixels(this.lo, 0, 0, 48, 24, this.px); this.strip = -1; }
    r.setRenderTarget(was);
  }
  // put the new sky to use: its light from every side, the sun if there is one, how far the eye opens, and the air
  use() {
    const K = this.look.uniforms.uK.value, w = this.seen, S = Array.from({ length: 9 }, () => [0, 0, 0]), N = 48 * 24, up = [0, 0, 0]; this.on = 1 - this.on; U.uSky.value = this.maps[this.on].texture;
    for (let j = 0; j < 24; j++) for (let i = 0; i < 48; i++) { const y = (j + .5) / 24, q = Math.sqrt(1 - y * y), a = (i + .5) / 48 * 2 * Math.PI, x = Math.sin(a) * q, z = -Math.cos(a) * q, B = [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)], k = (j * 48 + i) * 4; for (let c = 0; c < 3; c++) { const L = (this.px[k + c] / 255) ** 2 / K * 2 * Math.PI / N; up[c] += L * y; for (let b = 0; b < 9; b++) S[b][c] += L * B[b]; } }
    // eyes get used to the colour of the light, so a red sky does not paint everything orange
    { const g = up[0] * .3 + up[1] * .6 + up[2] * .1, k = up.map(u => mix(1, g / Math.max(u, 1e-6), .45)); for (const b of S) for (let c = 0; c < 3; c++) b[c] *= k[c]; for (let c = 0; c < 3; c++) up[c] *= k[c]; }
    // the sun, as much of it as comes through
    const el = this.el, e = Math.max(el, 7) * RAD, a = this.az * RAD, over = step(.55, .9, w.cover), path = 1 / (Math.sin(Math.max(el, -.5) * RAD) + .15 * Math.pow(Math.max(el, -.5) + 3.885, -1.253)), top = [19.5, 18.2, 16.4], cut = [.0464 + .0052 + .0066, .108 + .015 + .0066, .265 + .0007 + .0066], sun = top.map((t, c) => t * Math.exp(-cut[c] * Math.min(path, 40)) * step(-.8, 1.2, el) * (1 - over) * (1 - w.fog) * (1 - .25 * w.cover));
    const Eu = up[0] * .3 + up[1] * .6 + up[2] * .1, Es = sun[1] * Math.max(Math.sin(el * RAD), .06), real = Es > Eu * .10; let share = 0;
    if (real) { U.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); U.uSunCol.value.setRGB(...sun); }
    else { share = .42; U.uSun.value.set(Math.sin(a) * .30, .954, -Math.cos(a) * .30); U.uSunCol.value.setRGB(...up.map(v => v * share / .954)); } // no sun: part of the light comes softly from overhead, so that things still stand on the ground
    const A = [Math.PI, 2.0944, 2.0944, 2.0944, .7854, .7854, .7854, .7854, .7854], tot = up.map((v, c) => v + (real ? sun[c] * Math.sin(Math.max(el, 2) * RAD) : 0)), gr = [.13, .14, .09]; U.uSH.value.forEach((v, b) => { const q = [0, 1, 2].map(c => { const G = gr[c] * tot[c] / Math.PI, low = b === 0 ? G * 2 * Math.PI * .282095 : b === 1 ? -G * Math.PI * .488603 : 0; return (S[b][c] * (1 - share) + low) * A[b] * 1.12 / 1.7 / [1.06, 1, .93][c]; }); v.set(...q); });
    U.uSoft.value = real ? 1 + w.cover * 1.5 : 7; U.uShadowOn.value = 1; U.uBake.value = 0; U.uGlare.value = real ? 1 : 0; U.uCloud.value.z = real ? .74 * step(.06, .3, w.cover) * (1 - over) * (1 - w.fog) : 0;
    const E = Eu + (real ? sun[1] * Math.max(Math.sin(el * RAD), .3) * .8 : 0); this.E = E; this.ex = clamp(.70 * Math.pow(9.5 / Math.max(E, 1e-3), .74), .5, 9);
    U.uBoard.value = Math.min(.55, .33 / this.ex); this.dark = mode.night ? 1 - step(.12, .55, E) : 0; U.uNight.value = this.dark; const m = Math.max(24e-6 + 60e-6 * w.cover, 28e-5 * w.rain ** .5, w.fog > .01 ? 1 / mix(1800, 130, w.fog) : 0); U.uAir.value.set(.9, .95, 1, m); U.uWet.value = Math.max(step(.02, .2, w.rain) * (w.snow ? .4 : 1), w.fog * .45); this.moved = true;
  }
  update() { // once for every picture
    if (this.strip >= 0) { this.paint(); if (this.strip < 0) this.use(); return; }
    const t = performance.now(); if (t < this.next) return; this.next = t + (Math.abs(this.el) < 9 ? 15000 : 40000); const n = this.wx.now, s = this.seen; this.wx.fresh(); for (const k in n) if (k !== 'text') s[k] = Math.abs(n[k] - s[k]) < .02 ? n[k] : mix(s[k], n[k], .25); this.begin();
  }
  dispose() { this.maps.forEach(t => t.dispose()); this.lo.dispose(); this.draw.dispose(); this.look.dispose(); this.tri.geometry.dispose(); }
}
export { mode, plainDay, sunAt };
