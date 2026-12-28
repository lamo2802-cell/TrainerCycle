// TrainerCycle World: the scene. createWorld() loads the land around a starting point and draws into a canvas; ride.js
// moves the riders and the camera through it.
import * as THREE from './lib/three.module.min.js';
import { U, eyeScene } from './glsl.js';
import { Land } from './land.js';
import { heights } from './decode.js';
import { Terrain } from './terrain.js';
import { Stream } from './stream.js';
import { makeSky, makeSea, makeBackdrop } from './skysea.js';
import { Route } from './route.js';
import { LINES } from './route-info.js';
import { makeRoad, makeWalls, makeBridge, stoneMat, KNOT } from './road.js';
import { Tunnel } from './tunnel.js';
import * as PlacesHere from './places.js';
import { treads } from './street.js';
import { Post } from './post.js';
import * as PlantsHere from './plants.js';
import { loadRider, forgetBodies, KITS } from './rider.js';
import { Shadows } from './shadows.js';

export { KITS };
export const QUALITY = {
  low: { level: 0, px: 1, maxPixels: 1.0e6, msaa: 0, ao: 0, aniso: 2, terrainLeaf: 32, terrainK: 1.7, shadowSize: 1024, shadowExt: [7, 30, 150], plants: .35 },
  medium: { level: 1, px: 1.25, maxPixels: 2.1e6, msaa: 4, ao: 0, aniso: 4, terrainLeaf: 32, terrainK: 2.4, shadowSize: 1536, shadowExt: [7, 38, 210], plants: .65 },
  high: { level: 2, px: 1.5, maxPixels: 3.7e6, msaa: 4, ao: 1, aniso: 8, terrainLeaf: 16, terrainK: 2.7, shadowSize: 2048, shadowExt: [7, 42, 260], plants: 1 },
  ultra: { level: 3, px: 2, maxPixels: 8.3e6, msaa: 4, ao: 1, aniso: 16, terrainLeaf: 16, terrainK: 3.4, shadowSize: 3072, shadowExt: [8, 48, 300], plants: 1.4 },
};

// several pictures of one size as the layers of a single texture
function stack(renderer, pics, aniso) {
  const w = pics[0].width, h = pics[0].height, g = renderer.getContext(), st = renderer.state, A = g.TEXTURE_2D_ARRAY, id = g.createTexture(); st.activeTexture(g.TEXTURE0); st.bindTexture(A, id);
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.pixelStorei(g.UNPACK_ALIGNMENT, 4);
  g.texStorage3D(A, Math.floor(Math.log2(Math.max(w, h))) + 1, g.RGBA8, w, h, pics.length); pics.forEach((p, i) => g.texSubImage3D(A, 0, 0, 0, i, w, h, 1, g.RGBA, g.UNSIGNED_BYTE, p)); g.generateMipmap(A);
  for (const [k, v] of [[g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT], [g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(A, k, v); const ex = renderer.extensions.get('EXT_texture_filter_anisotropic'); if (ex) g.texParameterf(A, ex.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
  st.unbindTexture(); return new THREE.ExternalTexture(id);
}

export async function createWorld({ canvas, quality = 'high', ride, start = 0, base = new URL('.', import.meta.url).href, onProgress = () => {} }) {
  const q = QUALITY[quality], renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = false;
  const aniso = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy());
  let done = 0; const total = 27; const tick = x => { onProgress(Math.min(1, ++done / total)); return x; };
  const tex = (path, o = {}) => fetch(base + path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none', ...(o.resize && q.level === 0 ? { resizeWidth: 512, resizeHeight: 512 } : {}) })).then(b => { const t = new THREE.Texture(b); t.flipY = false; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso ?? aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return tick(t); });
  const names = ['rock', 'ground', 'grass', 'litter', 'asphalt', 'wall', 'bark']; const T = {};
  const route = await Route.load(base, ride).then(tick), place = route.place, folder = base + place.land, other = place.modules || {};
  const [land, plantsFile, signsFile, placesFile, groundFile, roadFile] = await Promise.all([Land.open(folder, renderer, aniso, q.level === 0).then(tick), other.plants?.() || PlantsHere, other.signs?.(), other.places?.() || PlacesHere, other.ground?.(), other.road?.()]), j = land.info;
  const jobs = []; for (const n of names) for (const k of ['_c', '_n']) jobs.push(tex('tex/' + n + k + '.webp', { resize: 1 }).then(t => { T[n + k] = t; }));
  if (roadFile?.load) jobs.push(roadFile.load(tex, T));
  // the roads of this ride may each bring their own files
  const files = key => Promise.all((route.ride.files ? [key + route.ride.files] : [...new Set(route.parts.map(p => LINES[p.id][key + 'File'] || key + '.json'))]).map(f => fetch(folder + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); })));
  const street = Object.assign({}, ...await files('street').then(tick)); land.flat = treads(street);
  let places; jobs.push(files('places').then(all => { places = {}; for (const f of all) for (const k in f) places[k] = (places[k] || []).concat(f[k]); tick(); }));
  const s0 = route.at(start); jobs.push(land.settle(s0.x, s0.z).then(tick));
  jobs.push(tex('data/sky.webp', { aniso: 1 }).then(t => { t.wrapT = THREE.ClampToEdgeWrapping; U.uSky.value = t; }), tex('tex/wave.webp').then(t => { T.wave = t; }), tex(q.level >= 2 ? 'tex/leaf-hi.webp' : 'tex/leaf.webp', { aniso: 4, clamp: 1 }).then(t => { T.leaf = t; }), tex(q.level >= 2 ? 'tex/leaf-hi_n.webp' : 'tex/leaf_n.webp', { aniso: 2, clamp: 1 }).then(t => { T.leafN = t; }));
  await Promise.all(jobs);

  // the three kinds of loose ground share one stack of pictures, because some graphics chips allow only 16 pictures at once
  for (const k of ['_c', '_n']) T['soil' + k] = stack(renderer, ['ground', 'grass', 'litter'].map(n => T[n + k].image), aniso);

  const az = j.sun[0] * Math.PI / 180, el = j.sun[1] * Math.PI / 180; U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const scene = eyeScene(); scene.matrixWorldAutoUpdate = true; const camera = new THREE.PerspectiveCamera(52, 1, .3, 60000);
  const terrain = new Terrain(land, T, q, groundFile?.GROUND_FRAGMENT, groundFile?.GROUND_SIMPLE), stream = new Stream(land), stone = stoneMat(T); scene.add(terrain.mesh);
  (roadFile?.makeRoad || makeRoad)(route, T, stream, scene, land, street); const walls = makeWalls(route, land, stone, stream, scene, place.walls === false);
  if (route.on('calobra', KNOT) !== null) { const k = route.at(route.on('calobra', KNOT)); stream.add({ x: k.x, z: k.z, r: 1500, ground: 1, into: walls, make: () => makeBridge(route, land, stone) }); }
  const tunnels = route.tunnels.map(t => new Tunnel(route, t, land, T, stream, walls));
  const back = { ...j.back, data: heights(land.back, j.back.n, .1, j.off) }; land.back = null;
  const sea = makeSea(T.wave, q, place.river); if (place.sea !== false) scene.add(sea); scene.add(makeBackdrop(back)); scene.add(makeSky());
  const post = new Post(renderer, q), shadows = new Shadows(renderer, q);
  const depthMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'out vec4 o; void main(){ o=vec4(1.); }' });
  const world = { scene, camera, renderer, terrain, land, stream, route, tunnels, q, tex: T, plants: null, fade: 1 };
  world.places = placesFile.makePlaces(world, places, stone, street, signsFile?.makeSigns);

  land.arrive.length = 0; world.plants = new plantsFile.Plants(world); stream.fill(s0.x, s0.z);
  world.dispose = () => { land.close(); forgetBodies(); };
  const m4 = new THREE.Matrix4(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), at = {};
  world.addRider = async (sex = 'male', kit = 'green') => { const r = await loadRider(base, sex, kit, q.level === 0); scene.add(r.root); r.root.matrixAutoUpdate = false; return r; };
  // put a rider on the road: s along the route, dir +1 towards its far end, side in metres from the centre line
  world.seat = (r, s, dir, side, roll) => { route.lane(s, dir, at); const g = at.grade * dir / at.k; side *= route.hand; vz.set(-at.fx * dir, -g, -at.fz * dir).normalize(); vy.set(0, 1, 0); vx.crossVectors(vy, vz).normalize(); vy.crossVectors(vz, vx); m4.makeBasis(vx, vy, vz); m4.setPosition(at.x + vx.x * side, at.y + .085 - Math.abs(side) * .012 * (at.k > 1 ? 0 : 1), at.z + vx.z * side); r.root.matrix.copy(m4); r.root.matrixWorldNeedsUpdate = true; return at; };
  const swap = (on, lvl) => { if (world.plants) { if (!on) world.plants.pickView(camera); else if (lvl !== undefined) world.plants.pickShadow(lvl, shadows); } for (const o of scene.children) { if (on) { if (o.userData.vis === undefined) o.userData.vis = o.visible; o.visible = !!o.userData.cast && (o.userData.castMin ?? 0) <= (lvl ?? 0) && (o.userData.castMax ?? 9) >= (lvl ?? 0); } else { o.visible = o.userData.vis; o.userData.vis = undefined; } }
    scene.traverse(o => { if (!o.isMesh || !o.parent) return; if (on) { if (!o.userData.m0) { o.userData.m0 = o.material; o.material = o.userData.depth || depthMat; } } else if (o.userData.m0) { o.material = o.userData.m0; o.userData.m0 = null; } }); };
  world.resize = (w, h, dpr = devicePixelRatio || 1) => { let s = Math.min(dpr, q.px); s = Math.min(s, Math.sqrt(q.maxPixels / (w * h))) * (world.scale || 1); const W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H); camera.aspect = w / h; if (world.lift) camera.setViewOffset(w, h, 0, h * world.lift, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); };
  const fwd = new THREE.Vector3(), cov = {}; let clock = 0; world.focus = new THREE.Vector3();
  // a jump to another part of the road: load the land there before drawing it
  world.jump = async (s, onStep) => { const p = route.at(s); await land.settle(p.x, p.z, onStep); stream.fill(p.x, p.z); world.plants.last = null; };
  world.draw = (time) => {
    const dt = Math.min(.1, Math.max(0, time - clock)); clock = time; land.follow(camera.position.x, camera.position.z, dt); while (land.arrive.length) world.plants.regrow(...land.arrive.shift()); stream.update(camera.position.x, camera.position.z);
    for (const f of world.places.live) f(world.focus, dt); camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); U.uTime.value = time; camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); terrain.update(camera); sea.position.set(camera.position.x, 0, camera.position.z); sea.updateMatrixWorld();
    // eyes adjust: open up a little when the road goes into shade
    { const f = world.focus, L = land.sample(f.x, f.z, cov); if (L) { const o = world.plants.look(f.x, f.z), lit = tunnels.some(t => t.inside(f, 0)) ? 0 : cov.sun / 255 * (1 - .6 * o.t), want = .70 * (1.95 - .95 * Math.min(1, lit * 1.2)) * (1.12 - .12 * cov.sky / 255); world.ex = world.ex === undefined ? want : world.ex + (want - world.ex) * (world.cut && world.cut.distanceToSquared(f) < 900 ? Math.min(1, (time - (world.et ?? time)) * .55) : 1); world.et = time; (world.cut ||= new THREE.Vector3()).copy(f); post.fin.uniforms.ex.value = world.ex; } }
    if (world.plants) world.plants.update(camera, time); shadows.update(scene, world.focus, fwd, swap);
    // the first time: 0 is the full ground, 1 or 2 a simpler one that this graphics chip can draw, below 0 none of them showed
    if (world.ground === undefined) { try { world.ground = terrain.check(renderer, world.focus.x, world.focus.z); } catch (_) { world.ground = -2; } terrain.update(camera); }
    post.render(scene, camera, time, world.fade);
  };
  return world;
}
