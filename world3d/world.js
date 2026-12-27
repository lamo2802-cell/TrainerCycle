// TrainerCycle 3D world: Sa Calobra, Majorca. createWorld() draws into a canvas; call setRide() with the rider's
// distance, speed, power and cadence and it does the rest.
import * as THREE from './lib/three.module.min.js';
import { U } from './glsl.js';
import { HeightMap, Terrain } from './terrain.js';
import { makeSky, makeSea, makeBackdrop } from './skysea.js';
import { Route, makeRoad, makeWalls, makeBridge } from './road.js';
import { Post } from './post.js';
import { Plants } from './plants.js';
import { loadRider, KITS } from './rider.js';
import { Shadows } from './shadows.js';

export { KITS };
export const QUALITY = {
  low: { level: 0, px: 1, maxPixels: 1.0e6, msaa: 0, ao: 0, aniso: 2, terrainLeaf: 32, terrainK: 1.7, shadowSize: 1024, shadowExt: [7, 30, 110], plants: .35 },
  medium: { level: 1, px: 1.25, maxPixels: 2.1e6, msaa: 4, ao: 0, aniso: 4, terrainLeaf: 32, terrainK: 2.4, shadowSize: 1536, shadowExt: [7, 38, 160], plants: .65 },
  high: { level: 2, px: 1.5, maxPixels: 3.7e6, msaa: 4, ao: 1, aniso: 8, terrainLeaf: 16, terrainK: 2.7, shadowSize: 2048, shadowExt: [7, 42, 210], plants: 1 },
  ultra: { level: 3, px: 2, maxPixels: 8.3e6, msaa: 4, ao: 1, aniso: 16, terrainLeaf: 16, terrainK: 3.4, shadowSize: 3072, shadowExt: [8, 48, 240], plants: 1.4 },
};

export async function createWorld({ canvas, quality = 'high', base = new URL('.', import.meta.url).href, onProgress = () => {} }) {
  const q = QUALITY[quality], renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = false;
  const aniso = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy());
  let done = 0; const total = 33; const tick = x => { onProgress(Math.min(1, ++done / total)); return x; };
  const tex = (path, o = {}) => fetch(base + path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none', ...(o.resize && q.level === 0 ? { resizeWidth: 512, resizeHeight: 512 } : {}) })).then(b => { const t = new THREE.Texture(b); t.flipY = false; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso ?? aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return tick(t); });
  const names = ['rock', 'ground', 'grass', 'litter', 'asphalt', 'wall', 'bark']; const T = {};
  const j = await fetch(base + 'data/route.json').then(r => r.json()).then(tick);
  const jobs = []; for (const n of names) for (const k of ['_c', '_n']) jobs.push(tex('tex/' + n + k + '.webp', { resize: 1 }).then(t => { T[n + k] = t; }));
  let near, far, back; jobs.push(HeightMap.load(base + 'data/near.bin', j.near).then(h => { near = tick(h); }), HeightMap.load(base + 'data/far.bin', j.far).then(h => { far = tick(h); }), HeightMap.load(base + 'data/back.bin', j.back).then(h => { back = tick(h); }));
  const c = { clamp: 1 }; for (const [u, f] of [['uNearL', 'nearlight'], ['uFarL', 'farlight'], ['uNearS', 'nearsplat'], ['uFarS', 'farsplat'], ['uAlb', 'albedo']]) jobs.push(tex('data/' + f + '.webp', c).then(t => { U[u].value = t; }));
  jobs.push(tex('data/sky.webp', { aniso: 1 }).then(t => { t.wrapT = THREE.ClampToEdgeWrapping; U.uSky.value = t; }), tex('tex/wave.webp').then(t => { T.wave = t; }), tex(q.level >= 2 ? 'tex/leaf-hi.webp' : 'tex/leaf.webp', { aniso: 4, clamp: 1 }).then(t => { T.leaf = t; }), tex(q.level >= 2 ? 'tex/leaf-hi_n.webp' : 'tex/leaf_n.webp', { aniso: 2, clamp: 1 }).then(t => { T.leafN = t; }));
  await Promise.all(jobs);

  const az = j.sun[0] * Math.PI / 180, el = j.sun[1] * Math.PI / 180; U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  U.uNearBox.value.set(j.near.x, j.near.z, 1 / (j.near.n * j.near.res), j.near.n); U.uFarBox.value.set(j.far.x, j.far.z, 1 / (j.far.n * j.far.res), j.far.n);
  [U.uNearH.value, U.uNearN.value] = near.textures(aniso); [U.uFarH.value, U.uFarN.value] = far.textures(aniso);

  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true; const camera = new THREE.PerspectiveCamera(52, 1, .3, 60000);
  const terrain = new Terrain(near, far, T, q), route = new Route(j); scene.add(terrain.mesh);
  scene.add(makeRoad(route, T)); const walls = makeWalls(route, terrain, T); scene.add(walls); const bridge = makeBridge(route, terrain, T); scene.add(bridge);
  const sea = makeSea(T.wave, q); scene.add(sea); scene.add(makeBackdrop(back)); scene.add(makeSky());
  const post = new Post(renderer, q), shadows = new Shadows(renderer, q);
  const depthMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'out vec4 o; void main(){ o=vec4(1.); }' });
  const world = { scene, camera, renderer, terrain, route, q, casters: [walls, bridge], near, far, tex: T, plants: null, fade: 1 };

  world.plants = new Plants(world);
  const m4 = new THREE.Matrix4(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), at = {};
  world.addRider = async (sex = 'male', kit = 'green') => { const r = await loadRider(base, sex, kit, T, q.level === 0); scene.add(r.root); r.root.matrixAutoUpdate = false; return r; };
  // put a rider on the road: s along the route, dir +1 towards the port, side in metres from the centre line
  world.seat = (r, s, dir, side, roll) => { route.at(s, at); const g = at.grade * dir; vz.set(-at.fx * dir, -g, -at.fz * dir).normalize(); vy.set(0, 1, 0); vx.crossVectors(vy, vz).normalize(); vy.crossVectors(vz, vx); m4.makeBasis(vx, vy, vz); m4.setPosition(at.x + vx.x * side, at.y + .085 - Math.abs(side) * .012, at.z + vx.z * side); r.root.matrix.copy(m4); r.root.matrixWorldNeedsUpdate = true; return at; };
  const swap = (on, lvl) => { for (const o of scene.children) { if (on) { if (o.userData.vis === undefined) o.userData.vis = o.visible; o.visible = !!o.userData.cast && (o.userData.castMin ?? 0) <= (lvl ?? 0) && (o.userData.castMax ?? 9) >= (lvl ?? 0); } else { o.visible = o.userData.vis; o.userData.vis = undefined; } }
    scene.traverse(o => { if (!o.isMesh || !o.parent) return; if (on) { if (o.parent === world.plants.group) o.visible = !(o.userData.skip) && (lvl === 2 || !o.userData.farOnly) && o.geometry.instanceCount > 0; if (!o.userData.m0) { o.userData.m0 = o.material; o.material = o.userData.depth || depthMat; } } else if (o.userData.m0) { if (o.parent === world.plants.group) o.visible = o.geometry.instanceCount > 0; o.material = o.userData.m0; o.userData.m0 = null; } }); };
  world.resize = (w, h, dpr = devicePixelRatio || 1) => { let s = Math.min(dpr, q.px); s = Math.min(s, Math.sqrt(q.maxPixels / (w * h))) * (world.scale || 1); const W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H); camera.aspect = w / h; if (world.lift) camera.setViewOffset(w, h, 0, h * world.lift, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); };
  const fwd = new THREE.Vector3(); world.focus = new THREE.Vector3();
  world.draw = (time) => {
    camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); U.uTime.value = time; camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); terrain.update(camera); sea.position.set(camera.position.x, 0, camera.position.z); sea.updateMatrixWorld();
    // eyes adjust: open up a little when the road goes into shade
    { const L = world.plants?.cover[2], f = world.focus; if (L) { const u = (f.x - near.x) / (near.n * near.res), v = (f.z - near.z) / (near.n * near.res); if (u > 0 && v > 0 && u < 1 && v < 1) { const i = ((v * L.height | 0) * L.width + (u * L.width | 0)) * 4, o = world.plants.look(f.x, f.z), lit = L.data[i] / 255 * (1 - .6 * o.t), want = .70 * (1.95 - .95 * Math.min(1, lit * 1.2)) * (1.12 - .12 * L.data[i + 1] / 255); world.ex = world.ex === undefined ? want : world.ex + (want - world.ex) * (world.cut && world.cut.distanceToSquared(f) < 900 ? Math.min(1, (time - (world.et ?? time)) * .55) : 1); world.et = time; (world.cut ||= new THREE.Vector3()).copy(f); post.fin.uniforms.ex.value = world.ex; } } }
    if (world.plants) world.plants.update(camera, time); shadows.update(scene, world.focus, fwd, swap); post.render(scene, camera, time, world.fade);
  };
  return world;
}
