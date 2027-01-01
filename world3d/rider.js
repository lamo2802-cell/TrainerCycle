// The rider. The body is a baked vertex animation (24 poses per pedal turn; seated and standing with the hands on the hoods,
// and the same two down on the drops, in a file of their own); the bike is separate parts so wheels, cranks and pedals turn
// on their own. Who it is (skin, hair, build) and what the jersey looks like comes from riders.js.
import * as THREE from './lib/three.module.min.js';
import { mat, COMMON, SHADOW, GROUND, LIGHT } from './glsl.js';
import { smooth as ease } from './riders.js';

export const KITS = {
  green: { jersey: [.012, .16, .075], accent: [.80, .86, .80], bibs: [.012, .013, .015], sock: [.78, .79, .78], shoe: [.80, .80, .79], helmet: [.80, .81, .80], frame: [.74, .75, .74] },
  coral: { jersey: [.62, .105, .075], accent: [.86, .80, .74], bibs: [.014, .014, .02], sock: [.82, .80, .78], shoe: [.82, .82, .80], helmet: [.82, .82, .80], frame: [.74, .75, .74] },
  sky: { jersey: [.045, .20, .46], accent: [.85, .86, .86], bibs: [.012, .015, .03], sock: [.05, .16, .36], shoe: [.05, .05, .055], helmet: [.05, .055, .065], frame: [.74, .75, .74] },
  // the Broughton Wheelers club jersey
  club: { club: 1, jersey: [.80, .81, .81], accent: [.0, .33, .44], bibs: [.012, .013, .015], sock: [.80, .81, .81], shoe: [.80, .80, .79], helmet: [.80, .81, .80], frame: [.74, .75, .74] },
};
// The club badge: a ring with the name round it and a bicycle in the middle
let badge = null;
function clubBadge() {
  if (badge) return badge; const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 244, 0, 7); x.stroke(); x.font = '700 58px Montserrat, "Arial Rounded MT Bold", Arial, sans-serif';
  const arc = (t, r, mid, dir, step) => [...t].forEach((c, i) => { const a = mid + (i - (t.length - 1) / 2) * step * dir; x.save(); x.rotate(a); x.translate(0, -r * dir); x.fillText(c, 0, 0); x.restore(); }); arc('BROUGHTON', 192, 0, 1, .262); arc('WHEELERS', 192, 0, -1, .262);
  x.font = '700 30px Montserrat, Arial, sans-serif'; x.fillText('EST.', -186, 0); x.fillText('2026', 186, 0); x.lineWidth = 5; for (const s of [-1, 1]) for (const y of [-26, 26]) { x.beginPath(); x.moveTo(s * 150, y); x.lineTo(s * 216, y); x.stroke(); }
  x.lineWidth = 9; for (const s of [-68, 68]) { x.beginPath(); x.arc(s, 34, 45, 0, 7); x.stroke(); } const l = (...p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
  l([-68, 34], [-34, -32], [46, -32], [-6, 36], [-68, 34]); l([-6, 36], [-42, -52]); l([-60, -54], [-26, -54]); l([68, 34], [42, -56], [66, -56]); x.beginPath(); x.arc(66, -45, 11, -1.57, 1.57); x.stroke();
  badge = new THREE.CanvasTexture(cv); badge.anisotropy = 8; return badge;
}
const BODY = /* glsl */`
uniform highp isampler2D uVat,uVat2; uniform vec4 uAnim,uMix; uniform int uV; // phase in frames, standing mix, frames per clip, texture width; how much of each clip
uniform float uH; uniform vec3 uBuild; uniform vec3 uMove; // belly, limbs and chest in metres; how far the bike leans away under the rider, and the knee pointed out of a bend, left and right
in float vid; in float hw; in vec3 rest; in vec2 arm; uniform vec4 uLook; uniform vec4 uArm[8]; uniform vec3 uGrip[2]; // waving: turns of upper and lower arm, the same relative to the riding pose, shoulder and elbow at rest and now
vec3 turn(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); } uniform vec3 uNeck; // yaw, pitch, breath
vec3 octD(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
vec4 fr(int c,int f){ int i=((c&1)*int(uAnim.z)+f)*uV+int(vid+.5),w=int(uAnim.w); ivec2 u=ivec2(i%w,i/w); ivec4 q=c<2?texelFetch(uVat,u,0):texelFetch(uVat2,u,0); return vec4(vec3(q.xyz)/8000.,float(q.w<0?q.w+65536:q.w)); }
void clip_(int c,out vec3 p,out vec3 n){ int N=int(uAnim.z); float t=mod(uAnim.x,uAnim.z); int a=int(t),b=(a+1)%N; vec4 A=fr(c,a),B=fr(c,b); float k=fract(t); p=mix(A.xyz,B.xyz,k); vec2 ea=vec2(floor(A.w/256.),mod(A.w,256.))/127.-1.,eb=vec2(floor(B.w/256.),mod(B.w,256.))/127.-1.; n=normalize(mix(octD(ea),octD(eb),k)); }
void bodyP(out vec3 p,out vec3 n){ p=n=vec3(0.); for(int c=0;c<4;c++) if(uMix[c]>.001){ vec3 q,m; clip_(c,q,m); p+=q*uMix[c]; n+=m*uMix[c]; } n=normalize(n);
  if(uArm[6].w>.5){ if(arm.x>0.){ // drinking: the riding arm itself is moved, fist and all, and the fist opens to the width of a bottle
    vec3 g=p-uGrip[0]; g-=uGrip[1]*dot(g,uGrip[1]); vec3 e=p+g/max(length(g),.004)*uArm[7].w*arm.y*smoothstep(.13,.07,distance(p,uGrip[0]));
    vec3 a=uArm[5].xyz+turn(uArm[2],p-uArm[4].xyz),b=uArm[7].xyz+turn(uArm[3],e-uArm[6].xyz); p=mix(p,mix(a,b,arm.y),arm.x); n=normalize(mix(n,mix(turn(uArm[2],n),turn(uArm[3],n),arm.y),arm.x)); } }
  else if(arm.x*uArm[5].w>0.){ vec3 a=uArm[5].xyz+turn(uArm[0],rest-uArm[4].xyz),b=uArm[7].xyz+turn(uArm[1],rest-uArm[6].xyz); float k=arm.x*uArm[5].w; p=mix(p,mix(a,b,arm.y),k); n=normalize(mix(n,mix(turn(uArm[2],n),turn(uArm[3],n),arm.y),k)); }
  // breathing lifts the ribs; the head turns about the neck
  float rb=smoothstep(1.02,1.2,rest.y)*smoothstep(1.46,1.3,rest.y)*smoothstep(.24,.16,abs(rest.x)); p+=n*rb*uLook.z;
  if(hw>.002){ vec3 k=uNeck; float a=uLook.x*hw,b=uLook.y*hw,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b); mat3 R=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca)*mat3(1.,0.,0.,0.,cb,sb,0.,-sb,cb); p=k+R*(p-k); n=R*n; }
  // build: a belly, stouter or thinner limbs, a broader chest. Hands, feet and head stay as they are
  float x=abs(rest.x)/uH,y=rest.y/uH,out_=1.-smoothstep(.17,.27,x); p+=n*(1.-hw)*(uBuild.x*smoothstep(.0,-.09,rest.z)*smoothstep(.525,.60,y)*smoothstep(.745,.66,y)*smoothstep(.115,.03,x)+uBuild.y*smoothstep(.055,.11,y)*(1.-smoothstep(.5,.56,y)*smoothstep(.115,.095,x))*out_+uBuild.z*smoothstep(.53,.6,y)*smoothstep(.83,.77,y)*smoothstep(.13,.10,x));
  // the knee comes out on the inside of a bend, and the bike rocks underneath while head, shoulders and, out of the saddle, the hips stay where they are
  p.x+=(rest.x>0.?uMove.z:-uMove.y)*exp(-(y-.31)*(y-.31)/.012)*(1.-smoothstep(.16,.2,x));
  float still=(1.-smoothstep(.105,.27,x))*mix(smoothstep(.53,.76,y),smoothstep(.055,.52,y),uAnim.y); p.x+=uMove.x*p.y*still; }`;

// The left arm, for waving: shoulder, elbow and hand at rest, which way the palm faces, and how upper and lower arm are
// turned while riding (seated, standing)
const ARM = {
  male: { S: [-.2167, 1.470, -.0084], E: [-.428, 1.258, -.070], W: [-.5036, 1.1513, -.2547], palm: [.848, -.507, .155], u: [[-.1187, -.3155, .1593, .9279], [-.3904, -.4127, .0860, .8185]], f: [[-.0196, -.3467, .0138, .9377], [-.1364, -.3579, .1596, .9098]], s: [[-.226, 1.303, -.231], [-.226, 1.320, -.408]], hood: [-.199, .861, -.577], mouth: [[0, 1.340, -.484], [0, 1.338, -.674]] },
  female: { S: [-.2000, 1.352, -.0176], E: [-.392, 1.120, -.095], W: [-.4719, 1.0037, -.2664], palm: [.933, -.339, .125], u: [[-.0534, -.2266, .1591, .9594], [-.3723, -.3623, .0916, .8496]], f: [[.1871, -.3781, -.1344, .8967], [.1539, -.4175, -.0991, .8900]], s: [[-.213, 1.206, -.230], [-.215, 1.235, -.410]], hood: [-.199, .835, -.539], mouth: [[0, 1.278, -.464], [0, 1.277, -.656]] },
};
const v3 = a => new THREE.Vector3(...a), q4 = a => new THREE.Quaternion(...a).normalize();
function waver(A, uni) { // sets the uniforms for a wave that is e (0..1) of the way up, swinging by w radians
  const S = v3(A.S), E = v3(A.E), up = E.clone().sub(S), fore = v3(A.W).sub(E), palm = v3(A.palm), U = uni.value, a = new THREE.Quaternion(), b = new THREE.Quaternion(), c = new THREE.Quaternion(), d = new THREE.Vector3(), to = new THREE.Vector3(), su = A.u.map(q4), sf = A.f.map(q4), ss = A.s.map(v3);
  const put = (i, q) => U[i].set(q.x, q.y, q.z, q.w);
  return (e, w, stand) => {
    U[4].set(S.x, S.y, S.z, 0); U[6].set(E.x, E.y, E.z, 0); U[5].w = Math.min(1, e * 7); if (e <= 0) return; const s = ss[0].clone().lerp(ss[1], stand), pu = su[0].clone().slerp(su[1], stand), pf = sf[0].clone().slerp(sf[1], stand);
    a.setFromUnitVectors(d.copy(up).applyQuaternion(pu).normalize(), to.set(-.80, -.30, -.52).normalize()).multiply(pu); const qu = pu.clone().slerp(a, e); // elbow out to the side
    to.set(-.22 + Math.sin(w) * .42, .95, -.22).normalize(); a.setFromUnitVectors(d.copy(fore).applyQuaternion(pf).normalize(), to).multiply(pf); // hand up
    const p = palm.clone().applyQuaternion(a).projectOnPlane(to).normalize(), f = new THREE.Vector3(-.25, 0, -.97).projectOnPlane(to).normalize(); b.setFromAxisAngle(to, Math.atan2(d.crossVectors(p, f).dot(to), p.dot(f))); const qf = pf.clone().slerp(b.multiply(a), e);
    put(0, qu); put(1, qf); put(2, c.copy(qu).multiply(a.copy(pu).invert())); put(3, c.copy(qf).multiply(a.copy(pf).invert())); U[5].set(s.x, s.y, s.z, U[5].w); d.copy(up).applyQuaternion(qu).add(s); U[7].set(d.x, d.y, d.z, 0);
  };
}
// Taking a drink: the left hand lets go of the bar, takes the bottle from the frame, lifts it to the mouth and puts it
// back. t is seconds since the start; returns how far the head tips back.
export const DRINK = 6.4;
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function drinker(A, uni, grip, bottle, H) {
  const U = uni.value, V = () => new THREE.Vector3(), up = v3(A.E).sub(v3(A.S)), su = A.u.map(q4), ss = A.s.map(v3), sm = A.mouth.map(v3), hood = v3(A.hood), axis = v3([.035, .48, -.876]).normalize(); // the way the fist lies on the bar
  const cage = v3(bottle.at), tube = v3(bottle.axis), upright = v3([.15, 1, .12]).normalize(), tip = v3([.10, -.30, .95]).normalize(), pole = v3([-.72, -.68, .15]).normalize(), qb = new THREE.Quaternion(), q = new THREE.Quaternion(), place = new THREE.Matrix4(), one = v3([1, 1, 1]);
  const set = (i, a, w = 0) => U[i].set(a.x, a.y, a.z, w), aim = (from, to) => new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  return (t, stand) => {
    const s = ss[0].clone().lerp(ss[1], stand), E = up.clone().applyQuaternion(su[0].clone().slerp(su[1], stand)).add(s), G = hood.clone(); // the riding arm (the hands do not move when standing up)
    const out = smooth(0, .75, t) * (1 - smooth(5.6, DRINK, t)), hold = smooth(.55, .95, t) * (1 - smooth(5.2, 5.6, t)), lift = smooth(.95, 1.9, t) * (1 - smooth(4.3, 5.2, t)), pour = smooth(1.7, 2.2, t) * (1 - smooth(3.9, 4.4, t)), nod = .06 * lift + .26 * pour;
    const neck = v3(H.neck[0]).lerp(v3(H.neck[1]), stand), M = sm[0].clone().lerp(sm[1], stand).sub(neck).applyAxisAngle(v3([1, 0, 0]), nod).add(neck);
    const dir = tube.clone().lerp(upright, Math.min(1, lift * 2)).lerp(tip, Math.max(0, lift * 2 - 1) * (.75 + .25 * pour)).normalize(), sip = M.clone().addScaledVector(dir, -.070), low = cage.clone().lerp(sip, lift); low.z -= .07 * Math.sin(Math.PI * lift); low.x -= .05 * Math.sin(Math.PI * lift);
    const want = G.clone().lerp(low, out); want.x -= .05 * Math.sin(Math.PI * out) * (1 - lift);
    const S = s.clone(); { const d = out * (1 - lift); S.x += .035 * d; S.y -= .085 * d; S.z -= .05 * d; } // the shoulder drops towards the bottle
    const D = want.clone().sub(S), l1 = E.distanceTo(s), l2 = G.distanceTo(E), far = D.length(), k = Math.min(1.05, Math.max(1, far / (l1 + l2) / .998)), d = Math.min(far, (l1 + l2) * k * .998); D.normalize(); const T = S.clone().addScaledVector(D, d), a = l1 * k, b = l2 * k, c = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
    const own = E.clone().sub(s).projectOnPlane(D).normalize(), P = own.lerp(pole, out).projectOnPlane(D).normalize(), N = S.clone().addScaledVector(D, a * c).addScaledVector(P, a * Math.sqrt(1 - c * c)); // the new elbow
    const f = T.clone().sub(N).normalize(), qu = aim(E.clone().sub(s), N.clone().sub(S)), qf = aim(G.clone().sub(E), f), h = axis.clone().applyQuaternion(qf).projectOnPlane(f).normalize(), g = dir.clone().projectOnPlane(f).normalize(); qf.premultiply(q.setFromAxisAngle(f, Math.atan2(V().crossVectors(h, g).dot(f), h.dot(g)) * out));
    set(2, qu, qu.w); set(3, qf, qf.w); set(4, s); set(5, S, 1); set(6, E, 1); set(7, N, .017 * out); grip.value[0].copy(G); grip.value[1].copy(axis);
    // the bottle goes from its cage to the hand
    qb.identity().slerp(aim(tube, dir), hold); place.compose(cage.clone().lerp(T, hold), qb, one); bottle.mesh.matrix.copy(place).multiply(new THREE.Matrix4().makeTranslation(-cage.x, -cage.y, -cage.z)); bottle.mesh.matrixWorldNeedsUpdate = true;
    return nod;
  };
}
// how much of a point belongs to the left arm, and to its lower half
function armShare(A, x, y, z) {
  const S = A.S, E = A.E, p = [x, y, z], H = A.W.map((w, i) => w + (w - E[i]) * 1.1), st = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); }; // H: past the finger tips
  const seg = (c, d) => { const u = d.map((v, i) => v - c[i]), l = Math.hypot(...u), t = p.reduce((s, v, i) => s + (v - c[i]) * u[i] / l, 0), k = Math.min(l, Math.max(0, t)); return [t, l, Math.hypot(...p.map((v, i) => v - c[i] - u[i] / l * k))]; }, [a, l, da] = seg(S, E), [f, , df] = seg(E, H);
  return [st(-.03, .10, a) * Math.max(st(.125, .085, da), st(.16, .12, df)), st(-.045, .045, f + (a - l) * .5)];
}
export const WAVE = 2.5;
const loaded = new Map();
// The body's poses, meshes and skin are loaded once per body; makeRider() then puts as many riders on the road as you like.
function loadBody(base, sex, small) { const k = base + sex; if (!loaded.has(k)) { const p = readBody(base, sex, small); loaded.set(k, p); p.catch(() => loaded.delete(k)); } return loaded.get(k); }
export const forgetBodies = () => loaded.clear();
async function unpack(url) {
  const res = await fetch(url); if (!res.ok) throw new Error('rider ' + res.status); let raw = await res.arrayBuffer(); const h8 = new Uint8Array(raw, 0, 2); if (h8[0] === 0x1f && h8[1] === 0x8b) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const hl = new DataView(raw).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hl))), TY = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, float32: Float32Array, uint32: Uint32Array }; return { H, get: k => { const a = H.a[k]; return new TY[a.t](raw, 4 + hl + a.o, a.n); } };
}
// the poses as a picture: a point in eighths of a millimetre and its normal, sixteen bits each
function poses(nV, nF, W, p0, p1, nn) {
  const tH = Math.ceil(nV * nF / W), T = new Int16Array(W * tH * 4), P = new Int32Array(nV * 3), Q = new Int32Array(nV * 2);
  for (let f = 0; f < nF; f++) { for (let c = 0; c < 3; c++) { let run = 0; for (let v = 0; v < nV; v++) { const i = (f * 3 + c) * nV + v; let d = p0[i] | p1[i] << 8; if (d > 32767) d -= 65536; if (f === 0) { run += d; P[v * 3 + c] = run; } else P[v * 3 + c] += d; } } for (let c = 0; c < 2; c++) for (let v = 0; v < nV; v++) Q[v * 2 + c] += nn[(f * 2 + c) * nV + v];
    for (let v = 0; v < nV; v++) { const o = (f * nV + v) * 4; T[o] = P[v * 3]; T[o + 1] = P[v * 3 + 1]; T[o + 2] = P[v * 3 + 2]; T[o + 3] = (Q[v * 2] + 127) * 256 + Q[v * 2 + 1] + 127; } }
  const t = new THREE.DataTexture(T, W, tH, THREE.RGBAIntegerFormat, THREE.ShortType); t.internalFormat = 'RGBA16I'; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
// the spokes come out of the wheels: at speed the eye sees a grey veil between hub and rim instead (veil)
const SPOKES = [1968, 2168];
function unspoke(gs) {
  return gs.map((g, i) => { if (i === 2) return null; const all = g.index.array, inn = [], out = []; for (let k = 0; k < all.length; k += 3) (([0, 1, 2].some(j => all[k + j] >= SPOKES[0] && all[k + j] < SPOKES[1])) ? inn : out).push(all[k], all[k + 1], all[k + 2]); const S = new THREE.BufferGeometry(); for (const a in g.attributes) S.setAttribute(a, g.attributes[a]); S.setIndex(inn); g.setIndex(out); return S; });
}
let ring = null;
function veil() { if (ring) return ring; const p = [], ix = [], n = 40; for (const x of [-.011, .011]) { const o = p.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a); p.push(x * 2, .021 * q, .021 * c, x * .5, .254 * q, .254 * c); if (i < n) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } } ring = new THREE.BufferGeometry(); ring.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ring.setIndex(ix); return ring; }
// the bike's parts, and in H.bottle where its bottle sits
function readParts(get, H, names) {
  const parts = {}; for (const n of names) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(get(n + '_v').slice(), 3)); G.setAttribute('mid', new THREE.BufferAttribute(Float32Array.from(get(n + '_m')), 1)); G.setIndex(new THREE.BufferAttribute(get(n + '_f').slice(), 1)); G.computeVertexNormals(); const L = new THREE.BufferGeometry(); for (const a in G.attributes) L.setAttribute(a, G.attributes[a]); L.setIndex(new THREE.BufferAttribute(get(n + '_f1').slice(), 1)); parts[n] = [G, L, L]; }
  // the front bottle comes out of the frame, so that it can be picked up
  const FR = parts.frame[0].attributes, first = FR.mid.array.indexOf(15), last = first + 142, bottle = parts.frame.slice(0, 2).map(g => { const all = [...g.index.array], tri = v => { const o = []; for (let i = 0; i < all.length; i += 3) if ((all[i] >= first && all[i] < last) === v) o.push(all[i], all[i + 1], all[i + 2]); return o; }, B = new THREE.BufferGeometry(); for (const a in g.attributes) B.setAttribute(a, g.attributes[a]); B.setIndex(tri(true)); g.setIndex(tri(false)); return B; }); parts.bottle = [bottle[0], bottle[1], bottle[1]];
  for (const w of ['fw', 'rw']) { const [a, b] = unspoke(parts[w].slice(0, 2)); parts[w[0] + 's'] = [a, b, b]; } parts.veil = [veil(), veil(), veil()];
  const mid = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = first; i < last; i++) mid.add(v.fromBufferAttribute(FR.position, i)); mid.divideScalar(142); const [b0, b1] = H.paint; H.bottle = { at: mid.toArray(), axis: new THREE.Vector3(0, b1[0] - b0[0], b1[1] - b0[1]).normalize().toArray() }; return parts;
}
async function readBody(base, sex, small) {
  // the clips on the drops are left out for the lightest setting, and a ride can do without them
  const more = small ? null : unpack(base + `data/rider-${sex}-drops.bin`).catch(e => (console.warn('drops', e), null)); const { H, get } = await unpack(base + `data/rider-${sex}.bin`);
  const nV = H.verts, nF = H.frames * H.clips, p0 = get('p0'), p1 = get('p1'), nn = get('nn'), W = 2048;
  const vat = poses(nV, nF, W, p0, p1, nn);
  const skin = await fetch(base + `tex/skin-${sex}.webp`).then(r => { if (!r.ok) throw new Error('skin ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, small ? { resizeWidth: 1024, resizeHeight: 1024 } : {})).then(b => { const t = new THREE.Texture(b); t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; });
  const low = await more, vat2 = low && low.H.verts === nV ? poses(nV, low.H.frames * low.H.clips, W, low.get('p0'), low.get('p1'), low.get('nn')) : null; if (vat2) H.neck.push(...low.H.neck);
  // name across the back and chest, drawn once
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 132px Oswald, "Arial Narrow", Arial, sans-serif'; x.fillText('TRAINERCYCLE', 512, 132, 960); const logo = new THREE.CanvasTexture(cv); logo.anisotropy = 8;
  const g = new THREE.BufferGeometry(), ids = new Float32Array(nV).map((_, i) => i), rs = get('rest'); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nV * 3), 3)); g.setAttribute('vid', new THREE.BufferAttribute(ids, 1)); g.setAttribute('rest', new THREE.BufferAttribute(Float32Array.from(rs, a => a / 8000), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(get('uv'), (a, i) => i & 1 ? 1 - a / 65535 : a / 65535), 2)); { const s = new Float32Array(nV * 2); for (let v = 0; v < nV; v++) { const [a, b] = armShare(ARM[sex], rs[v * 3] / 8000, rs[v * 3 + 1] / 8000, rs[v * 3 + 2] / 8000); s[v * 2] = a; s[v * 2 + 1] = b; } g.setAttribute('arm', new THREE.BufferAttribute(s, 2)); } g.setAttribute('glove', new THREE.BufferAttribute(Float32Array.from(get('glove'), a => a / 255), 1)); g.setAttribute('hw', new THREE.BufferAttribute(Float32Array.from(get('hw'), a => a / 255), 1)); g.setAttribute('mid', new THREE.BufferAttribute(Float32Array.from(get('mat')), 1)); g.setAttribute('dark', new THREE.BufferAttribute(Float32Array.from(get('dark'), a => a / 255), 1)); g.setIndex(new THREE.BufferAttribute(get('f').slice(), 1));
  const light = f => { const G = new THREE.BufferGeometry(); for (const a in g.attributes) G.setAttribute(a, g.attributes[a]); G.setIndex(new THREE.BufferAttribute(get(f).slice(), 1)); return G; };
  const parts = readParts(get, H, ['frame', 'fw', 'rw', 'crank', 'pl', 'pr']);
  return { H, sex, nV, W, vat, vat2, skin, logo, body: [g, light('f1'), light('f2')], parts };
}

// The time trial rider: the same body with one more clip, down on the extensions, in the place of the drops; the points of
// the helmet and glasses moved into a long smooth helmet with a visor; and another bike under it.
const loadTT = (base, sex, small) => { const k = base + sex + '-tt'; if (!loaded.has(k)) { const p = readTT(base, sex, small); loaded.set(k, p); p.catch(() => loaded.delete(k)); } return loaded.get(k); };
async function readTT(base, sex, small) {
  const [{ H: T, get }, B] = await Promise.all([unpack(base + `data/rider-${sex}-tt.bin`), loadBody(base, sex, small)]); const { nV, W } = B; if (T.verts !== nV) throw new Error('rider tt');
  const H = { ...B.H, neck: [B.H.neck[0], B.H.neck[1], T.neck[0], T.neck[0]], paint: T.paint }, src = B.vat.image, D = src.data.slice(), hi = get('hi'), hr = get('hr'), hn = get('hn'), hd = get('head'), n = [0, 0, 0];
  for (let f = 0; f < hd.length / 12; f++) for (let i = 0; i < hi.length; i++) { const m = f * 12, o = (f * nV + hi[i]) * 4; let l = 0; for (let r = 0; r < 3; r++) { let p = hd[m + 9 + r] * 8000, q = 0; for (let c = 0; c < 3; c++) { const a = hd[m + r * 3 + c]; p += a * hr[i * 3 + c]; q += a * hn[i * 3 + c]; } D[o + r] = Math.round(p); n[r] = q; l += Math.abs(q); }
    let x = n[0] / l, y = n[1] / l; if (n[2] < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; } D[o + 3] = (Math.round(x * 127) + 127) * 256 + Math.round(y * 127) + 127; }
  const vat = new THREE.DataTexture(D, src.width, src.height, THREE.RGBAIntegerFormat, THREE.ShortType); vat.internalFormat = 'RGBA16I'; vat.minFilter = vat.magFilter = THREE.NearestFilter; vat.needsUpdate = true;
  const rest = B.body[0].attributes.rest.clone(); for (let i = 0; i < hi.length; i++) rest.setXYZ(hi[i], hr[i * 3] / 8000, hr[i * 3 + 1] / 8000, hr[i * 3 + 2] / 8000);
  const body = B.body.map(g => { const G = new THREE.BufferGeometry(); for (const a in g.attributes) G.setAttribute(a, a === 'rest' ? rest : g.attributes[a]); G.setIndex(g.index); return G; });
  return { ...B, H, vat, vat2: poses(nV, T.frames, W, get('p0'), get('p1'), get('nn')), body, parts: { ...B.parts, ...readParts(get, H, ['frame', 'fw', 'rw']) }, tt: true };
}

const FS = COMMON + SHADOW + GROUND + LIGHT + /* glsl */`uniform vec4 uPal[19]; uniform vec3 uAcc,uHelm; uniform sampler2D uLogo; uniform float uH,uBrake; uniform sampler2D uSkin; uniform vec2 uBk[6]; uniform vec4 uSleeve; uniform vec2 uSleeve2; uniform float uTeam,uClub,uNum,uTT; uniform sampler2D uBadge; uniform vec3 uTone,uThird,uInk,uFrame2,uCut,uLens[2]; uniform vec4 uHair;
#ifdef BODY
in vec2 vUv; in float vGl;
#endif
 in vec3 vP; in vec3 vQ; in vec3 vN; in vec3 vR; flat in int vM; in float vDk; in vec3 vL; in vec3 vS;
// turns a height in metres into a bent normal, whatever pose the surface is in
vec3 bump(vec3 n,float h){ vec3 a=dFdx(vQ),b=dFdy(vQ),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-g+n*1e-12); }
#ifdef BODY
// White, with a teal and a black band round the body, teal sides and hem, a black line round each sleeve and the badge on the chest and between the shoulders
vec3 clubJersey(vec3 w,vec3 p,vec3 n){ float x=abs(p.x),y=p.y/uH; vec3 teal=uAcc,black=vec3(.010,.011,.012),c=w; float e=max(fwidth(y),2e-4),ex=max(fwidth(p.x),4e-4);
  vec2 S=uSleeve.xy,D=normalize(uSleeve.zw-S); float t=dot(vec2(x,p.y)-S,D),off=abs(D.x*(p.y-S.y)-D.y*(x-S.x)),arm=smoothstep(.0,.004,t-.030)*smoothstep(.088,.084,off)*step(.150,x);
#define BAND(v,m,h,k) (smoothstep(-(k),(k),(h)-abs((v)-(m))))
  float side=1.-smoothstep(.032-ex,.032+ex,abs(p.z-uSleeve2.x)); side*=1.-smoothstep(.728-e,.728+e,y);
  float body=1.-arm; c=mix(c,teal,BAND(y,.728,.0130,e)*body); c=mix(c,black,BAND(y,.678,.0120,e)*body); c=mix(c,teal,side*body*step(.09,x)); c=mix(c,teal,(1.-smoothstep(.572-e,.572+e,y))*body*smoothstep(.0,.01,p.z-uSleeve2.x)); 
  float q=max(fwidth(t),4e-4); c=mix(c,black,BAND(t,uSleeve2.y,.0075,q)*arm);
  bool back=p.z>uSleeve2.x; vec3 b=back?vec3(0.,.8000,.062):vec3(-.088,.7900,.041); vec2 u=vec2((p.x-b.x)*(back?1.:-1.),p.y-b.y*uH)/(2.*b.z)+.5; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.&&arm<.5) c=mix(c,black,smoothstep(.10,.55,texture(uBadge,u).r)); return c; }
#endif
#ifdef BODY
// The designs of riders.js. Edges are as soft as a pixel is large, and what gets too fine to see turns into its average
float edge(float v,float w){ return smoothstep(-w,w,v); }
float bars(float v,float part,float w){ float d=abs(fract(v)-.5)*2.; return mix(smoothstep(1.-part-w*2.,1.-part+w*2.,d),part,smoothstep(.35,.9,w)); }
vec3 design(int k,vec3 j,vec3 p){ float y=p.y/uH,ax=abs(p.x),e=max(fwidth(p.y),4e-4),ex=max(fwidth(p.x),4e-4); vec3 a=uAcc,t=uThird,c=j; bool back=p.z>uSleeve2.x; float s=back?-1.:1.;
  vec2 S=uSleeve.xy,D=normalize(uSleeve.zw-S); float along=dot(vec2(ax,p.y)-S,D),off=abs(D.x*(p.y-S.y)-D.y*(ax-S.x)),arm=smoothstep(.0,.004,along-.030)*smoothstep(.088,.084,off)*step(.150*uH/1.875,ax),q=max(fwidth(along),4e-4);
  float h=p.y-uH*.735; // from the chest line
  if(k==1){ c=mix(j,a,bars(p.y*7.4,.46,fwidth(p.y*7.4))*(1.-arm)); c=mix(c,a,arm*edge(along-.108,q)); }
  else if(k==2){ float d=(h+.13)*.80+p.x*s*.60; c=mix(c,a,1.-edge(abs(d)-.062,e)); c=mix(c,t,1.-edge(abs(abs(d)-.080)-.007,e)); c=mix(c,a,arm*edge(along-.105,q)); }
  else if(k==3){ c=mix(c,a,max(arm,edge(.040-abs(p.z-uSleeve2.x),e)*step(.09,ax)*edge(-h-.02,e))); c=mix(c,t,(1.-arm)*(1.-edge(abs(h+.022)-.008,e))); }
  else if(k==4){ c=mix(j,a,edge(p.x,ex)); }
  else if(k==5){ float v=h+ax*.62; c=mix(c,mix(a,t,step(.0,sin(floor(v*13.)*3.1416+1.57))),bars(v*13.,.55,fwidth(v*13.))*edge(.20-abs(v+.10),e)*(1.-arm)); c=mix(c,a,arm*edge(along-.095,q)); }
  else if(k==6){ float m=smoothstep(.06,-.30,h)*(1.-arm)+arm*smoothstep(.02,.15,along); vec2 u=vec2(p.x+p.y,p.x-p.y)*31.; float w=length(fwidth(u)); float d=length(fract(u)-.5); c=mix(j,a,mix(smoothstep(-w,w,m*.78-d),m,smoothstep(.25,.7,w))); }
  else if(k==7){ c=mix(c,a,bars(p.x*21.+.5,.16,fwidth(p.x*21.))*(1.-arm)); c=mix(c,a,arm*(1.-edge(abs(along-.112)-.012,q))); }
  else if(k==8){ vec2 u=vec2(p.x,h)*24.; float w=max(fwidth(u.x),fwidth(u.y)); vec2 g=abs(fract(u*.5)-.5)*4.-1.; float x=smoothstep(-w,w,g.x*g.y); x=mix(x,.5,smoothstep(.5,1.4,w)); float in_=(1.-edge(abs(h+.166)-.083,e))*(1.-arm); c=mix(c,mix(a,t,x),in_); c=mix(c,mix(a,t,x),arm*edge(along-.085,q)); }
  else if(k==9){ float x=edge(p.x,ex),v=edge(h+.105,e); c=mix(j,a,x*(1.-v)+v*(1.-x)); }
  else if(k==10){ vec2 u=vec2(p.x*7.5+p.y*3.,p.y*7.5-p.x*2.)+(back?3.7:0.); vec2 i=floor(u),f=u-i; float n=hash12(i*2.+(f.x>f.y?.0:1.)+17.),lo=smoothstep(.10,-.26,h+(n-.5)*.16); c=mix(c,n>.62?t:a,step(.42+.4*(1.-lo),n)*step(.02,lo)*(.8+.2*n)); }
  else if(k==11){ c=mix(c,a,1.-edge(ax-.052,ex)); c=mix(c,t,1.-edge(abs(ax-.064)-.006,ex)); c=mix(c,a,arm*edge(along-.02,q)*(1.-edge(off-.022,e))); }
  return c; }
#endif
// the name; whoever has a race number has it in the same picture, below the name
float name_(vec2 u,vec2 dx,vec2 dy){ float k=uNum>.5?.5:1.; return TEXG(uLogo,vec2(u.x,1.-k+k*u.y),dx*vec2(1.,k),dy*vec2(1.,k)).r; }
float rdg(float x){ x=1.-abs(x*2.-1.); return x*x; }
void main(){ int m=vM; vec3 n=normalize(vN),v=normalize(uCam-vP); 
#ifdef BODY
  if(dot(n,v)<0.&&(m==7||m==1||m==2||m==3||m==14)) n=-n;
#else
  if(dot(n,v)<0.) n=-n; // some parts of the bike are inside out
#endif
   vec4 q=uPal[m]; vec3 c=q.rgb; float r=q.a,me=0.,coat=0.,ao=1.; vec3 a=vR/uH; float ax=abs(vR.x);
#ifdef BODY
  vec2 nx_=dFdx(vR.xy)*vec2(4.65,2.91),ny_=dFdy(vR.xy)*vec2(4.65,2.91); float far=distance(vP,uCam), near=1.-smoothstep(3.,14.,far),weave=1.-smoothstep(.8,2.2,far),fine=1.-smoothstep(1.2,3.2,far);
  if(m==0){ vec3 t=texture(uSkin,vUv).rgb; c=pow(t,vec3(2.2))*vec3(.56,.49,.44)*uTone; float l=dot(t,vec3(.4,.5,.1)); if(near>0.) n=bump(n,(l-.6)*.010*near+(vnoise(vUv*150.)*.0010+vnoise(vUv*900.)*.00014)*near);
    float st=vnoise(vec2(atan(vR.x,vR.z)*60.,vR.y*30.)); c=mix(c,uHair.rgb*(.6+.9*st),vDk*.92);
    if(uHair.w>0.){ // stubble or a beard: jaw, chin and upper lip, clear of the mouth
      vec2 f=vec2(ax,vR.y-uHelm.y+.030)*1.875/uH; float z=vR.z-uHelm.x,up=smoothstep(-.050-.012*smoothstep(.02,.05,f.x)+.055*smoothstep(-.03,.03,z),-.066+.055*smoothstep(-.03,.03,z),f.y)*smoothstep(-.150,-.122,f.y)*smoothstep(.055,.03,z)*smoothstep(1.60,1.64,vR.y*1.875/uH+.03),lip=smoothstep(1.25,.8,length((f-vec2(0.,-.0735))/vec2(.024,.0085))); float g=vnoise(vec2(vR.x*900.,vR.y*420.)+vR.z*300.); c=mix(c,uHair.rgb*(.55+.8*g),clamp(up*(1.-lip),0.,1.)*uHair.w*mix(.5+.5*g,.85,smoothstep(.5,3.,far))); } r=mix(.46,.55,vDk);
    float ge=max(fwidth(vGl),.002); float gk=smoothstep(.5-ge,.5+ge,vGl)*uCut.z; if(gk>.5){ m=8; q=uPal[8]; c=q.rgb; r=q.a; } else c*=1.-.5*uCut.z*smoothstep(.40,.5,vGl); }
#ifdef COLD
  bool arm_=m==0&&ax>uH*.115&&vR.y<uH*.80,leg_=m==0&&vR.y<uH*.45; if(vM==1&&vR.y<uH*.45&&vR.y>uH*.2) discard; if(m==3&&vR.y<uH*.066){ c=uPal[4].rgb; r=.5; } else if(leg_||m==3){ m=2; q=uPal[2]; c=q.rgb; r=q.a; } else if(arm_){ vec2 E_=uSleeve.zw; m=distance(vec2(ax,vR.y),E_)>uH*.128&&ax>E_.x?8:1; q=uPal[m]; c=q.rgb; r=q.a; } // long sleeves, leggings and whole gloves
#endif
  if(uTT>.5){ vec2 E_=uSleeve.zw; if(m==0&&ax>.085&&vR.y>uH*.6&&vR.y<E_.y+(ax>.13?1.:.24)&&ax<uH*.125||m==0&&ax>uH*.115&&vR.y<uH*.80&&vR.y>uH*.45&&(distance(vec2(ax,vR.y),E_)<uH*.108||ax<E_.x)){ m=1; q=uPal[1]; c=q.rgb; r=q.a; } if(m==3&&vR.y<uH*.112){ m=4; q=uPal[4]; c=q.rgb; r=.45; } }
  if(m==8&&near>0.) n=bump(n,(vnoise(vR.xz*170.)*.0005+vnoise(vR.xy*60.)*.0012)*near);
  if(m==1){ float hem=uH*.545; float band=smoothstep(.004,.0,abs(vR.y-uH*.735)-.012); float sl=smoothstep(uH*.158,uH*.160,ax); float yoke=smoothstep(uH*.752,uH*.754,vR.y-ax*.12); vec3 j=c; int cut=int(uCut.x+.5); if(cut>0) c=design(cut,j,vR); else { c=mix(c,c*.42,yoke); c=mix(c,uAcc,band*(1.-sl)); } if(uClub>.5) c=clubJersey(j,vR,vS); 
     if(uClub<.5&&vR.y<uH*.735+.036&&vR.y>uH*.735-.12&&ax<.17){ vec2 lu=vec2(vR.x*(vR.z>0.?1.:-1.)/.30+.5,(vR.y-(uH*.735-.062))/.075+.5); if(cut>0){ vec2 w=max(fwidth(vR.xy),vec2(4e-4)),b=vec2(.150-ax,.034-abs(vR.y-(uH*.735-.062))); c=mix(c,j,smoothstep(-w.x,w.x,b.x)*smoothstep(-w.y,w.y,b.y)); } if(lu.x>0.&&lu.x<1.&&lu.y>.08&&lu.y<.92) c=mix(c,uInk,name_(lu,nx_*vec2(.717,4.58),ny_*vec2(.717,4.58))); }
     if(uTT>.5&&vR.z>.02){} else if(vR.z>0.02){ float py=uH*.615; float ln=smoothstep(.0022,.0008,abs(vR.y-py))*step(ax,uH*.075)+smoothstep(.0020,.0007,min(abs(ax-uH*.026),abs(ax-uH*.075)))*step(vR.y,py); c*=1.-.55*ln; } else c*=1.-.5*smoothstep(.0022,.0008,ax);
     // creases: across the stomach where the rider bends, out of the armpits, along the lower back, round the sleeves
     float fr=smoothstep(.01,-.05,vR.z),y=a.y,sg=sign(vR.x); vec2 wq=vec2(vR.x*5.,vR.y*7.); float wp=vnoise(wq+sg*3.);
     float h=.0050*rdg(fract(vR.y*17.+wp*1.5))*fr*smoothstep(.555,.59,y)*smoothstep(.70,.64,y)*vnoise(vec2(vR.x*9.,vR.y*22.));
     vec2 pq=vec2(ax-.165,vR.y-uH*.735); float dq=length(pq); h+=.0046*(vnoise(pq/max(dq,1e-4)*2.3+vec2(sg*7.,dq*7.))-.5)*exp(-dq*dq/.020)*smoothstep(.02,.10,dq);
     h+=.0034*(vnoise(vec2(vR.x*30.+vR.y*9.*sg,vR.y*5.))-.5)*(1.-fr)*smoothstep(.72,.62,y);
     h+=.0026*(vnoise(vec2(ax*46.+vR.z*12.,vR.y*8.+sg*4.))-.5)*smoothstep(.17,.20,ax);
     h+=.0018*(fbm2(vR.xy*14.+vR.z*9.)-.5); h-=.0006*fine*smoothstep(.004,.0,abs(vR.y-hem-.010)); if(fr>.5) h+=.0005*fine*smoothstep(.0045,.0025,ax);
     h*=smoothstep(.0,.007,ax); /* the two halves differ */ n=bump(n,h*(uTT>.5?1.1:2.3)*(1.-smoothstep(12.,45.,far))); c*=.74+.46*smoothstep(-.0018,.0035,h); c*=1.-.10*weave*step(.5,fract((vR.x+vR.y)*330.))*step(.5,fract((vR.x-vR.y)*330.)); r=.78; }
  if(m==1&&uNum>1.5&&vR.z>0.&&ax<.12){ vec2 u=vec2(vR.x/.215+.5,(vR.y-uH*.6235)/.172+.5); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec2 pin=abs(u-.5); c=mix(vec3(.80,.80,.78),vec3(.012),TEXG(uLogo,vec2(u.x,u.y*.5),nx_,ny_).r); c*=1.-.6*smoothstep(.018,.010,length((pin-vec2(.46,.44))*vec2(1.25,1.))); vec2 ed=.5-pin; c*=1.-.55*smoothstep(.016,.008,min(ed.x*1.25,ed.y)); r=.62; } } // the race number, pinned on over the pockets
  if(m==2){ if(vR.y>uH*.572+.012) discard; // tucked under the jersey
     if(uCut.y>.5){ float o=ax-(mix(.115,.154,(uH*.539-vR.y)/(uH*.24))*uH/1.875+.052),w=max(fwidth(o),4e-4); c=mix(c,uAcc*.8,smoothstep(-w,w,o)*smoothstep(uH*.30,uH*.31,vR.y)); } /* coloured sides */ float th=a.y; float h=.0045*(vnoise(vec2(ax*16.+vR.z*10.,vR.y*46.))-.5)*smoothstep(.45,.50,th)*smoothstep(.02,-.05,vR.z)+.0024*(vnoise(vec2(vR.y*34.+ax*9.,vR.z*13.+sign(vR.x)*5.))-.5)*smoothstep(.31,.36,th); h-=.0005*fine*smoothstep(.003,.0,abs(vR.z+.02)); n=bump(n,h*2.*(1.-smoothstep(12.,45.,far))); c*=1.+.25*weave*step(.5,fract((vR.y+vR.z)*300.)); float hm=uH*.316; 
#ifndef COLD
     c=mix(c,uPal[1].rgb*.9,smoothstep(.030,.028,vR.y-hm));
#endif
  }
  if(m==16){ float st=vnoise(vec2(atan(vR.x,vR.z-.1)*26.,vR.y*6.)); c=uHair.rgb*mix(.45,1.7,st*st); r=.42; n=bump(n,st*.0016); }
  if(vM==0&&ax<.125&&vR.y>uH*.7&&vR.y<uSleeve.y+uH*.064-.021+.42*(vR.z+.03)) discard; // under the collar
  if(m==3&&vR.y<uH*.0585-.25*(vR.z+.01)-.009) discard; // inside the shoe
  if(m==3){ c=mix(c,uPal[1].rgb,smoothstep(.0,.003,vR.y-uH*.083)*.9); c*=.92+.12*step(.5,fract(vR.y*420.)); }
  if(m==4&&uTT>.5){ float hl=smoothstep(.026,.0245,vR.y-.028-vR.z*.12); c=mix(c,vec3(.03),hl*.92*step(vR.y,.05)); c*=1.-.35*smoothstep(.0015,.0005,abs(ax-.200))*smoothstep(.0,.02,vR.z); }
  else if(m==4){ // shoe: heel cup, dial, lace guard and toe vents
     vec2 s=vec2(ax-.200,vR.z); float up=vR.y-.035; float d=length(s-vec2(.006,-.052)); float dial=smoothstep(.0135,.012,d)*step(.0,up); c=mix(c,vec3(.02),dial); c=mix(c,vec3(.45),smoothstep(.0015,.0005,abs(d-.0095))*dial); r=mix(r,.3,dial);
     float ln=smoothstep(.0016,.0006,abs(s.x+.013+s.y*.12))*step(-.13,s.y)*step(s.y,-.02)*step(.0,up); c*=1.-.6*ln; float hl=smoothstep(.026,.0245,vR.y-.028-s.y*.12); c=mix(c,vec3(.035),hl*.92); c=mix(c,uPal[1].rgb*1.2,smoothstep(.004,.003,abs(s.y-.045))*(1.-hl)); 
     vec2 t=vec2(s.x*110.,s.y*110.); float ho=smoothstep(.32,.24,length(fract(t)-.5))*step(s.y,-.098)*step(.018,up); c=mix(c,vec3(.03),ho*near); }
  if(m==6&&uTT>.5){ float z=vR.z-uHelm.x,w=max(fwidth(ax),4e-4); float st=smoothstep(-w,w,.012-abs(ax-.030)); c=mix(c,uPal[1].rgb,st); float tl=smoothstep(-w,w,z-.115+(vR.y-uHelm.y)*.35); c=mix(c,uAcc,tl); coat=1.; }
  else if(m==6){ // the vents are drawn from the shell's shape so their edges stay sharp
     vec3 q3=vec3(vR.x,vR.z-uHelm.x,vR.y-uHelm.y); float th=atan(q3.x,q3.z+.045),yy=q3.y/uHelm.z,d=0.; for(int i=0;i<5;i++){ float x0=float(i-2)*.40,wd=.105-.010*abs(float(i-2)); float q1=abs(th-x0*(1.-.18*yy))/wd; float k=max(0.,1.-q1*q1*q1*q1)*(1.-min(1.,pow(abs((yy+.05)/.74),6.))); if(abs(yy-.12)<.07&&i!=2) k=0.; d=max(d,k); }
     float e=max(fwidth(d),.01); float hole=max(smoothstep(.30-e,.30+e,d),step(.97,vDk)); c=mix(c,uPal[1].rgb*.9,smoothstep(.004,.003,abs(q3.z-.012-yy*.012)-.006)); c=mix(c,vec3(.010),hole); r=mix(r,.8,hole); ao=1.-.7*hole; coat=1.-hole; }
  if(m==7){ me=.9; float f=1.-max(dot(n,v),0.); c=mix(uLens[0],uLens[1],smoothstep(.1,1.,f+n.y*.45)); r=.08; }
#else
  if(m==9){ coat=1.; if(uTeam<.5){ float w=max(fwidth(vR.z),4e-4),d=min(vR.z-.115,1.); d=max(d,min(uBk[1].x+.012-vR.z,uBk[1].y-.02-vR.y)); c=mix(c,uFrame2,smoothstep(-w,w,d)); } else { // pearl white with a navy, teal and gold band, chevrons on the fork and the name along the down tube
     vec3 teal=vec3(.075,.50,.56),navy=vec3(.010,.012,.075),gold=vec3(.66,.36,.085); vec2 p=vR.zy; float side=smoothstep(.45,.7,abs(vS.x)); vec2 d; float L,t,h;
     d=uBk[2]-uBk[3]; L=length(d); d/=L; t=dot(p-uBk[3],d); h=dot(p-uBk[3],vec2(d.y,-d.x)); if(d.x<0.) h=-h; h=-h; // top tube, from the seat to the head tube
     if(abs(h)<.034&&t>-.012&&t<L+.01&&p.y>uBk[1].y){ float q=(t+h*.9)/L; float e=max(fwidth(q),1e-4)*1.; float top=smoothstep(-.004,-.001,h); vec3 b=mix(navy,teal,smoothstep(.13-e,.13+e,q+h*2.5)); b=mix(b,gold,smoothstep(.60-e,.60+e,q)); b=mix(b,teal,smoothstep(.80-e,.80+e,q)); c=mix(c,b,top*(1.-smoothstep(.92-e,.92+e,q))); }
     d=uBk[1]-uBk[0]; L=length(d); d/=L; t=dot(p-uBk[0],d)/L; h=dot(p-uBk[0],vec2(-d.y,d.x)); if(d.x<0.) h=-h; // down tube
     if(abs(h)<.040&&t>.10&&t<.96){ float u=(t-.13)/.78; if(vR.x<0.) u=1.-u; vec2 lu=vec2(u*.94+.03+h*(vR.x<0.?-1.:1.)*-.0,h/.112+.5); lu.x-=(h)*.34*(vR.x<0.?-1.:1.); if(lu.x>0.&&lu.x<1.) c=mix(c,navy,name_(lu,vec2(length(fwidth(vR.zy))*1.8,0.),vec2(0.,length(fwidth(vR.zy))*9.))*side); }
     d=uBk[5]-uBk[4]; L=length(d); d/=L; t=dot(p-uBk[4],d)/L; h=dot(p-uBk[4],vec2(-d.y,d.x)); // fork legs
     if(p.x<uBk[1].x+.02&&t>.28&&t<1.05&&abs(h)<.05){ float w=t*L*34.+abs(h)*24.; float e=fwidth(w); float st=smoothstep(.5-e,.5+e,abs(fract(w)-.5)*2.); c=mix(c,teal,st*side*smoothstep(.30,.36,t+h*2.)*smoothstep(1.02,.97,t)); } } } if(m==10){ coat=.35; float w=step(.5,fract((vL.x+vL.y+vL.z)*160.)); c*=.85+.3*w; } if(m==12) me=1.; if(m==11){ r=.9; c*=mix(1.,1.7,smoothstep(.004,.0,abs(vL.x)-.008)); } if(m==15){ c=mix(uAcc,uPal[1].rgb,smoothstep(.0,.004,abs(vL.y-.48)-.04)); }
#endif
  vec3 L=groundL(vP.xz,1.); float s=castShadow(vP,n)*L.x; vec3 up=vec3(.17,.155,.13)*uSunCol*uSun.y/PI*s; vec3 o;
  if(m==0){ float tl=dot(c,vec3(.33)); float nl=dot(n,uSun); vec3 wrap=clamp((vec3(nl)+vec3(.36,.16,.10))/(1.+vec3(.36,.16,.10)),0.,1.); o=c/PI*(uSunCol*wrap*s+skyIrr(n)*ao); vec3 h=normalize(uSun+v); float nv=clamp(dot(n,v),0.,1.); o+=uSunCol*max(nl,0.)*s*(.050*pow(max(dot(n,h),0.),42.)+.012*pow(max(dot(n,h),0.),9.)*(.4+.6*(1.-nv))); o+=skyLod(reflect(-v,n)*vec3(1,sign(reflect(-v,n).y),1),5.)*.035*(.3+pow(1.-clamp(dot(n,v),0.,1.),4.)); }
  else { o=shade(c,n,v,r,me,s,ao*mix(1.,L.y,.6)); if(m==12) o=mix(vec3(dot(o,vec3(.3,.6,.1))),o,.3); if(m==1||m==2||m==3){ o+=c*.35*pow(1.-clamp(dot(n,v),0.,1.),3.)*(uSunCol*s*.06+skyIrr(n)*.25); } }
  if(coat>0.){ float nv=clamp(dot(n,v),0.,1.); float F=.04+.96*pow(1.-nv,5.); vec3 R=reflect(-v,n); vec3 e=R.y>0.?skyLod(R,2.):up*1.6; vec3 h=normalize(uSun+v); o=mix(o,e,F*coat*.8)+uSunCol*s*coat*.04*min(D_ggx(max(dot(n,h),0.),.05),90.)*max(dot(n,uSun),0.)*.25; }
  o+=c*up*max(-n.y*.5+.5,0.)*.55*(1.-me);
  o*=daylight(vP); if(m==18) o=vec3(6.,.12,.08)*(.35+.9*smoothstep(.80,.9,fract(uTime*1.6)));
  outColor=vec4(haze(o,vP),1.); }`;
const VB = BODY + `in float glove; out vec2 vUv; out float vGl; in float mid; in float dark; out vec3 vP; out vec3 vQ; out vec3 vN; out vec3 vR; flat out int vM; out float vDk; out vec3 vL; out vec3 vS; void main(){ vec3 p,n; bodyP(p,n); vS=n; vUv=uv; vGl=glove; vR=rest; vM=int(mid+.5); vDk=dark; vL=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; vQ=mat3(modelMatrix)*p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const VR = `in float mid; out vec3 vP; out vec3 vQ; out vec3 vN; out vec3 vR; flat out int vM; out float vDk; out vec3 vL; out vec3 vS; void main(){ vS=normal; vR=position; vL=position; vM=int(mid+.5); vDk=0.; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vQ=mat3(modelMatrix)*position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// what is left of the spokes at speed: thinner towards the rim, where the same twenty have a longer way round to cover
const new_veil = () => mat({ uniforms: { uFade: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'out vec3 vP; out vec3 vN; out float vR; void main(){ vR=length(position.yz); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*vec3(1.,0.,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: COMMON + SHADOW + `
in vec3 vP; in vec3 vN; in float vR; uniform float uFade; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vP); if(dot(n,v)<0.) n=-n; float a=uFade*min(.075/(6.283*vR),.75); vec3 c=vec3(.022)*(skyIrr(n)+uSunCol*(max(dot(n,uSun),0.)*.8+.2)*castShadow(vP,n))/PI*2.; outColor=vec4(haze(c,vP),a); }` });
let nothing = null; const NOTHING = () => nothing ||= mat({ vertexShader: 'void main(){ gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'void main(){ outColor=vec4(1.); }' });
// the name on the jersey with a race number under it, for one rider
function numbered(no, small, name = 'TRAINERCYCLE') {
  const S = small ? 512 : 1024, cv = document.createElement('canvas'); cv.width = S; cv.height = S / 2; const x = cv.getContext('2d'); x.scale(S / 1024, S / 1024); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 132px Oswald, "Arial Narrow", Arial, sans-serif'; x.fillText(name.toUpperCase(), 512, 132, 960);
  if (no) { x.save(); x.translate(512, 388); x.scale(3.2, 1); x.font = '900 196px Overpass, "Arial Black", Arial, sans-serif'; x.fillText(no, 0, 4, 290); x.restore(); } const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;
}
// alter: makes other parts out of the usual ones, see tandem.js
const LENS = [.10, .09, .13, .62, .34, .14];
// the name on the jersey in whichever colour stands out best
function ink(k) { if (!k.design && !k.name) return k.accent; const l = c => .3 * c[0] + .6 * c[1] + .1 * c[2], j = l(k.jersey), d = c => Math.abs(Math.sqrt(l(c)) - Math.sqrt(j)); return d(k.accent) > .42 ? k.accent : j > .22 ? [.015, .015, .02] : [.82, .82, .80]; }
export async function loadRider(base, sex, kit, small, alter = b => b) { return makeRider(alter(await (kit?.tt ? loadTT : loadBody)(base, sex, small)), kit); }
export function makeRider({ H, sex, nV, W, vat, vat2, skin, logo, body: bodies, parts, tt = false }, kit) {
  const k = typeof kit === 'object' ? kit : KITS[kit] || KITS.green, who = k.who || {}, pal = Array.from({ length: 19 }, () => new THREE.Vector4(.5, .5, .5, .8)); const set = (i, c, r) => pal[i].set(...c, r);
  set(0, [.50, .285, .195], .52); set(1, k.jersey, .82); set(2, k.bibs, .72); set(3, k.sock, .9); set(4, k.shoe, .32); set(5, [.03, .03, .03], .6); set(6, k.helmet, .24); set(7, [.03, .035, .05], .04); set(8, [.018, .018, .02], .85); set(9, k.frame, .22); set(10, [.018, .018, .020], .32); set(11, [.022, .022, .023], .85); set(12, [.52, .52, .54], .30); set(13, [.02, .02, .021], .75); set(14, [.020, .020, .021], .55); set(15, [.72, .74, .74], .45); set(16, [.03, .02, .015], .8); set(17, [.6, .6, .58], .15); set(18, [.5, .01, .01], .3);
  const uni = { uVat: { value: vat }, uVat2: { value: vat2 || vat }, uMix: { value: new THREE.Vector4(1, 0, 0, 0) }, uMove: { value: new THREE.Vector3() }, uBuild: { value: new THREE.Vector3(...who.build || [0, 0, 0]) }, uTone: { value: new THREE.Vector3(...who.tone || [1, 1, 1]) }, uHair: { value: new THREE.Vector4(...who.hair || [.030, .020, .014], who.beard || 0) }, uLens: { value: [new THREE.Vector3(...(who.lens || LENS).slice(0, 3)), new THREE.Vector3(...(who.lens || LENS).slice(3))] }, uThird: { value: new THREE.Vector3(...k.third || k.accent) }, uInk: { value: new THREE.Vector3(...ink(k)) }, uFrame2: { value: new THREE.Vector3(...k.frame2 || k.frame) }, uCut: { value: new THREE.Vector3(k.design || 0, k.bib && Math.min(...k.accent) < .4 ? 1 : 0, who.glove === 0 ? 0 : 1) }, uAnim: { value: new THREE.Vector4(0, 0, H.frames, W) }, uV: { value: nV }, uPal: { value: pal }, uAcc: { value: new THREE.Vector3(...k.accent) }, uLogo: { value: k.no || k.name ? numbered(k.no, k.plain, k.name) : logo }, uH: { value: H.height }, uBrake: { value: 0 }, uHelm: { value: new THREE.Vector3(...H.helm) }, uSkin: { value: skin }, uLook: { value: new THREE.Vector4() }, uNeck: { value: new THREE.Vector3(...H.neck[0]) }, uBk: { value: H.paint.map(a => new THREE.Vector2(a[1], a[0])) }, uTeam: { value: k.plain ? 0 : 1 }, uNum: { value: k.no ? 2 : k.name ? 1 : 0 }, uClub: { value: k.club ? 1 : 0 }, uTT: { value: tt ? 1 : 0 }, uBadge: { value: k.club ? clubBadge() : logo }, uSleeve: { value: new THREE.Vector4(Math.abs(ARM[sex].S[0]), ARM[sex].S[1], Math.abs(ARM[sex].E[0]), ARM[sex].E[1]) }, uSleeve2: { value: new THREE.Vector2(-.03, .128) }, uArm: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uGrip: { value: [new THREE.Vector3(), new THREE.Vector3()] } }; const lift = waver(ARM[sex], uni.uArm); let waving = 0;
  const mb = mat({ uniforms: uni, defines: { BODY: 1 }, side: THREE.DoubleSide, vertexShader: VB, fragmentShader: FS }), mp = mat({ uniforms: uni, side: THREE.DoubleSide, vertexShader: VR, fragmentShader: FS }), db = mat({ uniforms: uni, side: THREE.DoubleSide, vertexShader: BODY + 'void main(){ vec3 p,n; bodyP(p,n); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'void main(){ outColor=vec4(1.); }' });
  const root = new THREE.Group(), lean = new THREE.Group(); root.add(lean); const body = new THREE.Mesh(bodies[0], mb); body.frustumCulled = false; body.userData.depth = db; lean.add(body);
  const part = n => { const o = new THREE.Mesh(parts[n][0], mp); o.frustumCulled = false; return o; };
  const frame = part('frame'), fw = part('fw'), rw = part('rw'), crank = part('crank'), pl = part('pl'), pr = part('pr'), bottle = part('bottle'); bottle.matrixAutoUpdate = false; const sip = drinker(ARM[sex], uni.uArm, uni.uGrip, { ...H.bottle, mesh: bottle }, H); let drinking = false; const fs = part('fs'), rs = part('rs'), fv = new THREE.Mesh(parts.veil[0], new_veil()), rv = new THREE.Mesh(parts.veil[0], fv.material); for (const o of [fv, rv]) { o.frustumCulled = false; o.renderOrder = 6; o.userData.depth = NOTHING(); o.visible = false; } fw.add(fs, fv); rw.add(rs, rv); lean.scale.setScalar(who.size || 1); const dropped = !!vat2, size = who.size || 1; fw.position.set(...H.axf); rw.position.set(...H.axr); crank.position.set(...H.bb); lean.add(frame, fw, rw, crank, pl, pr, bottle); root.userData.cast = true, root.userData.castMax = 0;
  return {
    root, info: H, tt,
    // 0 is the full model, 1 and 2 are for riders further away
    detail(l) { if (this.l === l) return; this.l = l; body.geometry = bodies[l]; for (const [o, n] of [[frame, 'frame'], [fw, 'fw'], [rw, 'rw'], [crank, 'crank'], [pl, 'pl'], [pr, 'pr'], [bottle, 'bottle'], [fs, 'fs'], [rs, 'rs']]) o.geometry = parts[n][l]; },
    // phase: crank angle in radians, dist: metres rolled, stand: 0..1, roll: lean angle in radians, look: [head yaw, head pitch, breath in metres]
    // t: seconds into a wave, which takes WAVE seconds; anything else puts the hand back on the bar
    // drink: seconds into taking a drink, which takes DRINK seconds
    // more: low: 0 hands on the hoods, 1 on the drops; rock: how far the bike leans from side to side under the rider, in radians;
    // on a time trial bike low 1 is down on the extensions;
    // knee: pointed out of a bend, in metres, to the left (-) or right (+); v: metres a second, for the wheels
    pose(phase, dist, stand, roll, look, t = -1, drink = -1, { low = 0, rock = .075 * stand, knee = 0, v = 0 } = {}) {
      { const l = dropped && !(t > 0 && t < WAVE) && !(drink > 0 && drink < DRINK) ? ease(low) * (tt ? 1 - stand : 1) : 0, X = tt ? uni.uMix.value.set(Math.max(0, 1 - stand - l), stand, l, 0) : uni.uMix.value.set((1 - stand) * (1 - l), stand * (1 - l), (1 - stand) * l, stand * l), N = uni.uNeck.value.set(0, 0, 0); H.neck.forEach((n, i) => { const w = X.getComponent(i); N.x += n[0] * w; N.y += n[1] * w; N.z += n[2] * w; }); }
      const sway = rock * Math.sin(phase); uni.uMove.value.set(sway, Math.max(0, -knee), Math.max(0, knee)); { const b = ease((v - 1.4) / 2.4), on = b > .01; fv.visible = rv.visible = on && this.l !== 2; fs.visible = rs.visible = this.l !== 2 && b < .6; fv.material.uniforms.uFade.value = b; }
      const sips = drink > 0 && drink < DRINK; let nod = 0; if (sips) nod = sip(drink, stand); else if (drinking) { sip(0, 0); waving = 1; } drinking = sips; if (sips) t = -1; const e = t > 0 && t < WAVE ? Math.min(1, t / .5, (WAVE - t) / .55) : 0; if ((e || waving) && !sips) lift(waving = e * e * (3 - 2 * e), Math.sin(Math.max(0, t - .4) * 9.5) * e, stand); if (look) uni.uLook.value.set(look[0] * (1 - Math.min(1, nod * 5)), look[1] + nod, look[2], 0); const f = phase / (2 * Math.PI) * H.frames; uni.uAnim.value.x = ((f % H.frames) + H.frames) % H.frames; uni.uAnim.value.y = stand; const a = dist / H.wheel / size; fw.rotation.x = rw.rotation.x = -a; crank.rotation.x = -phase; const R = H.cr; for (const [o, s, sd] of [[pr, 1, 1], [pl, -1, -1]]) { const y = R * Math.cos(phase) * s, z = -R * Math.sin(phase) * s; o.position.set(H.bb[0] + sd * H.pedalx, H.bb[1] + y, H.bb[2] + z); o.rotation.x = -(17 - 9 * Math.sin(phase + (s < 0 ? Math.PI : 0) + .35)) * Math.PI / 180; } lean.rotation.z = roll + sway; },
  };
}
