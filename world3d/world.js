// TrainerCycle World: the scene. createWorld() loads the land around a starting point and draws into a canvas; ride.js
// moves the riders and the camera through it.
import * as THREE from './lib/three.module.min.js';
import { U, eyeScene, setLite, mode, plainDay } from './glsl.js';
import { Land } from './land.js';
import { heights } from './decode.js';
import { Terrain } from './terrain.js';
import { Stream } from './stream.js';
import { Boats } from './boats.js';
import { makeSky, makeSea, makeBackdrop } from './skysea.js';
import { Route, Paved } from './route.js';
import { LINES } from './route-info.js';
import { Cars } from './cars.js';
import { makeRoad, makeWalls, makeBridge, stoneMat, KNOT } from './road.js';
import { Tunnel } from './tunnel.js';
import * as PlacesHere from './places.js';
import { treads } from './street.js';
import { Post } from './post.js';
import * as PlantsHere from './plants.js';
import { loadRider, forgetBodies, KITS } from './rider.js';
import { Shadows } from './shadows.js';
import { Lights } from './lights.js';
import { Rain } from './rain.js';

export { KITS };
// lite: shorter shaders, a plainer ground, no glow round bright things and far shadows drawn less often
// life: the most moving cars and people on show at once
export const QUALITY = {
  basic: { level: 0, lite: 1, px: 1, maxPixels: 6.6e5, msaa: 0, ao: 0, aniso: 2, terrainLeaf: 64, terrainK: 1.3, shadowSize: 1024, shadowExt: [7, 30, 110], plants: .28, life: [2, 6] },
  low: { level: 0, px: 1, maxPixels: 1.0e6, msaa: 0, ao: 0, aniso: 2, terrainLeaf: 32, terrainK: 1.7, shadowSize: 1024, shadowExt: [7, 30, 150], plants: .35, life: [4, 10] },
  medium: { level: 1, px: 1.25, maxPixels: 2.1e6, msaa: 4, ao: 0, aniso: 4, terrainLeaf: 32, terrainK: 2.4, shadowSize: 1536, shadowExt: [7, 38, 210], plants: .65, life: [6, 20] },
  high: { level: 2, px: 1.5, maxPixels: 3.7e6, msaa: 4, ao: 1, aniso: 8, terrainLeaf: 16, terrainK: 2.7, shadowSize: 2048, shadowExt: [7, 42, 260], plants: 1, life: [10, 40] },
  ultra: { level: 3, px: 2, maxPixels: 8.3e6, msaa: 4, ao: 1, aniso: 16, terrainLeaf: 16, terrainK: 3.4, shadowSize: 3072, shadowExt: [8, 48, 300], plants: 1.4, life: [14, 60] },
};

// several pictures of one size as the layers of a single texture
function stack(renderer, pics, aniso) {
  const w = pics[0].width, h = pics[0].height, g = renderer.getContext(), st = renderer.state, A = g.TEXTURE_2D_ARRAY, id = g.createTexture(); st.activeTexture(g.TEXTURE0); st.bindTexture(A, id);
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.pixelStorei(g.UNPACK_ALIGNMENT, 4);
  g.texStorage3D(A, Math.floor(Math.log2(Math.max(w, h))) + 1, g.RGBA8, w, h, pics.length); pics.forEach((p, i) => g.texSubImage3D(A, 0, 0, 0, i, w, h, 1, g.RGBA, g.UNSIGNED_BYTE, p)); g.generateMipmap(A);
  for (const [k, v] of [[g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT], [g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(A, k, v); const ex = renderer.extensions.get('EXT_texture_filter_anisotropic'); if (ex) g.texParameterf(A, ex.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
  st.unbindTexture(); return new THREE.ExternalTexture(id);
}

export async function createWorld({ canvas, quality = 'high', ride, start = 0, when = null, year = 'now', sun = 'midday', base = new URL('.', import.meta.url).href, onProgress = () => {} }) {
  const q = QUALITY[quality], renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); renderer.autoClear = false; setLite(q.lite); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = false;
  const aniso = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy());
  let done = 0; const total = 27; const tick = x => { onProgress(Math.min(1, ++done / total)); return x; };
  const tex = (path, o = {}) => fetch(base + path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none', ...(o.resize && q.level === 0 ? { resizeWidth: 512, resizeHeight: 512 } : {}) })).then(b => { const t = new THREE.Texture(b); t.flipY = false; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso ?? aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return tick(t); });
  const names = ['rock', 'ground', 'grass', 'litter', 'asphalt', 'wall', 'bark']; const T = {};
  const route = tick(ride instanceof Route ? new Route(ride.ride, ride.src) : await Route.load(base, ride)), place = route.place, folder = base + place.land, other = place.modules || {}; plainDay(); mode.night = mode.winter = mode.cold = mode.frost = mode.snow = mode.fall = false; mode.fest = mode.crop = ''; const D = new Date(), month = D.getMonth() + D.getDate() / 32; mode.almond = !place.live && (year === 'almond' || year === 'now' && month > .6 && month < 2.3); mode.april = !place.live && (year === 'april' || year === 'now' && month >= 2.3 && month < 4.6); /* the almonds on Mallorca flower from late January to early March, and it stays green until about 20 May */ let day = null; if (place.sun && (sun === 'morning' || sun === 'evening')) { try { const [{ Daylight }, { Weather }] = await Promise.all([import('./daylight.js'), import('./weather.js')]); day = new Daylight(renderer, { live: place.sun }, { time: sun === 'evening' ? 'late' : sun, held: true, season: 'summer', fest: 'none', weather: new Weather(place.sun, 'fair') }, q.level < 2); } catch (e) { console.warn(e); plainDay(); day = null; } } /* low sun on Mallorca: no weather service, and it never gets dark */ if (when && place.live && other.daylight) { try { const [{ Daylight }, { Weather }] = await other.daylight(); day = new Daylight(renderer, place, { ...when, weather: await Weather.load(place.live, when.weather) }, q.level < 2); } catch (e) { console.warn(e); plainDay(); mode.night = mode.winter = mode.cold = mode.frost = mode.snow = mode.fall = false; mode.fest = mode.crop = ''; day = null; } }
  const [land, plantsFile, signsFile, placesFile, groundFile, roadFile] = await Promise.all([Land.open(folder, renderer, aniso, q.level === 0).then(tick), other.plants?.() || PlantsHere, other.signs?.(), other.places?.() || PlacesHere, other.ground?.(), other.road?.()]), j = land.info;
  const jobs = []; for (const n of names) for (const k of ['_c', '_n']) jobs.push(tex('tex/' + n + k + '.webp', { resize: 1 }).then(t => { T[n + k] = t; }));
  if (roadFile?.load) jobs.push(roadFile.load(tex, T));
  // the roads of this ride may each bring their own files
  const loaded = new Set(), files = (key, route) => Promise.all((route.ride.files ? [key + route.ride.files] : [...new Set(route.parts.flatMap(p => [p.id, ...LINES[p.id].beside || []]).map(id => LINES[id][key + 'File'] || key + '.json'))]).filter(f => !loaded.has(f) && loaded.add(f)).map(f => fetch(folder + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); })));
  const street = Object.assign({}, ...await files('street', route).then(tick)); land.flat = treads(street);
  let places; const gather = all => { const o = {}; for (const f of all) for (const k in f) o[k] = (o[k] || []).concat(f[k]); return o; }; jobs.push(files('places', route).then(all => { places = gather(all); tick(); }));
  const s0 = route.at(start); jobs.push(land.settle(s0.x, s0.z).then(tick));
  const leaves = place.leaves || 'tex/leaf';
  jobs.push(day ? tick() : tex('data/sky.webp', { aniso: 1 }).then(t => { t.wrapT = THREE.ClampToEdgeWrapping; U.uSky.value = t; }), tex('tex/wave.webp').then(t => { T.wave = t; }), tex(q.level >= 2 ? leaves + '-hi.webp' : leaves + '.webp', { aniso: 4, clamp: 1 }).then(t => { T.leaf = t; }), tex(q.level >= 2 ? leaves + '-hi_n.webp' : leaves + '_n.webp', { aniso: 2, clamp: 1 }).then(t => { T.leafN = t; }));
  await Promise.all(jobs);

  // the three kinds of loose ground share one stack of pictures, because some graphics chips allow only 16 pictures at once
  for (const k of ['_c', '_n']) T['soil' + k] = stack(renderer, ['ground', 'grass', 'litter'].map(n => T[n + k].image), aniso);

  const az = j.sun[0] * Math.PI / 180, el = j.sun[1] * Math.PI / 180; if (!day) U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const scene = eyeScene(); scene.matrixWorldAutoUpdate = true; const camera = new THREE.PerspectiveCamera(52, 1, .3, 60000);
  const terrain = new Terrain(land, T, q, (route.ride.track ? groundFile.trackDefs(route.ride.track) : '') + (groundFile?.GROUND_FRAGMENT || '') || undefined, groundFile?.GROUND_SIMPLE && (route.ride.track ? '\n#define TRACK\n' + (route.ride.track === 'grand' ? '#define GRAND\n' : '') : '') + groundFile.GROUND_SIMPLE), stream = new Stream(land), stone = stoneMat(T); scene.add(terrain.mesh);
  (roadFile?.makeRoad || makeRoad)(route, T, stream, scene, land, street); const walls = makeWalls(route, land, stone, stream, scene, place.walls === false);
  const knot = (route, walls) => { const s = route.on('calobra', KNOT); if (s === null || route.again(s)) return; const k = route.at(route.on('calobra', KNOT)); stream.add({ x: k.x, z: k.z, r: 1500, ground: 1, into: walls, make: () => makeBridge(route, land, stone) }); }; knot(route, walls);
  const tunnels = route.tunnels.map(t => new Tunnel(route, t, land, T, stream, walls));
  const back = { ...j.back, data: heights(land.back, j.back.n, .1, j.off) }; land.back = null;
  const sea = makeSea(T.wave, q, place.river); if (place.sea !== false) scene.add(sea); scene.add(makeBackdrop(back, T)); scene.add(makeSky(mode.night));
  const post = new Post(renderer, q), shadows = new Shadows(renderer, q);
  const depthMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'out vec4 o; void main(){ o=vec4(1.); }' });
  const world = { scene, camera, renderer, terrain, land, stream, route, tunnels, q, tex: T, day, glows: new Map(), riders: [], plants: null, routes: [route], paved: new Paved(), had: new Set() }, old = [places], note = r => { for (const l of r || []) if (l[0] < 8) world.streets.push([l[0], l.find(Array.isArray)]); }; /* side streets, for the map over the ride */ world.streets = []; note(places.r); world.paved.add(route); places = { ...places };
  const lights = day ? new Lights(world) : null, rain = day && place.live ? new Rain(world) : null; world.cars = new Cars(world); world.places = placesFile.makePlaces(world, places, stone, street, signsFile?.makeSigns);

  land.arrive.length = 0; world.plants = new plantsFile.Plants(world); stream.fill(s0.x, s0.z);
  if (place.sea !== false && !place.river) { const boats = world.boats = new Boats(world, back); world.places.live.push((f, dt) => boats.update(camera.position, dt)); }
  world.dispose = () => { day?.dispose(); land.close(); forgetBodies(); };
  const m4 = new THREE.Matrix4(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), at = {};
  world.addRider = async (sex = 'male', kit = 'green', alter) => { const r = await loadRider(base, sex, kit, q.level === 0, alter); scene.add(r.root); r.root.matrixAutoUpdate = false; world.riders.push(r); return r; };
  // put a rider on the road: s along the route, dir +1 towards its far end, side in metres from the centre line
  world.seat = (r, s, dir, side, roll, way = world.route) => { way.lane(s, dir, at); const g = at.grade * dir / at.k; side *= way.hand; vz.set(-at.fx * dir, -g, -at.fz * dir).normalize(); vy.set(0, 1, 0); vx.crossVectors(vy, vz).normalize(); vy.crossVectors(vz, vx); m4.makeBasis(vx, vy, vz); m4.setPosition(at.x + vx.x * side, at.y + (way.crown?.(s, side) ?? .085 - Math.abs(side) * .012 * (at.k > 1 ? 0 : 1)), at.z + vx.z * side); r.root.matrix.copy(m4); r.root.matrixWorldNeedsUpdate = true; return at; };
  // Another road, joined to those that are there: a ride planned at a junction (turns.js), of which only the part that is
  // new gets built, next to everything that stands already. It is done in small steps, so that the ride goes on smoothly.
  world.lay = (ride, points) => { const r = new Route(ride, points, world.paved); r.over = world.paved.n; return r; }; // its line, at once
  world.extend = async next => {
    // a computer that takes long over a picture gets around to this less often, and does more of it each time
    let t = performance.now(), slice = 3; const ride = next.ride, rest = () => performance.now() - t < slice ? null : new Promise(r => { const from = performance.now(); setTimeout(() => { t = performance.now(); slice = Math.max(3, Math.min(12, (t - from) * .2)); r(); }, 14); });
    const soft = async g => { let r; while (!(r = g.next()).done) await rest(); return r.value; }; // a job that comes in steps
    if (next.over !== world.paved.n) next.relay(); // another one was laid in the meantime
    const [streets, fresh] = await Promise.all([files('street', next), files('places', next).then(gather)]); await rest(); Object.assign(street, ...streets); land.flat = treads(street);
    // leave out what an earlier file brought; of a street or a wall that goes on, keep the part that does
    const spot = e => { const c = e.find(Array.isArray) || e; return c[0] + ',' + c[1]; }, seg = (c, i) => c[i] + ',' + c[i + 1] + ',' + c[i + 2] + ',' + c[i + 3], LONG = { r: 1, w: 1, h: 1 }; if (!world.seen) { world.seen = {}; world.note = async (o, all) => { let n = 0; for (const k in o) { const S = world.seen[k] ||= new Set(); for (const e of o[k]) { const c = LONG[k] && e.find(Array.isArray); if (c) for (let i = 0; i < c.length - 2; i += 2) S.add(seg(c, i)); else S.add(spot(e)); if (++n % 200 === 0) await rest(); } } }; for (const o of old) await world.note(o); }
    const data = {}; let n = 0; for (const k of new Set([...Object.keys(old[0]), ...Object.keys(fresh)])) { const S = world.seen[k] || new Set(), out = data[k] = []; for (const e of fresh[k] || []) { if (++n % 200 === 0) await rest(); const at = LONG[k] ? e.findIndex(Array.isArray) : -1; if (at < 0) { if (!S.has(spot(e))) out.push(e); continue; } const c = e[at]; let run = null; for (let i = 0; i < c.length - 2; i += 2) { if (S.has(seg(c, i))) { run = null; continue; } if (!run) { run = [c[i], c[i + 1]]; const q = [...e]; q[at] = run; out.push(q); } run.push(c[i + 2], c[i + 3]); } } }
    await world.note(fresh); note(data.r);
    // what stands along the new road already, so that the new things leave room for it
    const cells = new Set(), cell = (x, z) => Math.floor(x / 64) * 65536 + Math.floor(z / 64); for (const p of next.p) for (const [u, v] of [[-40, -40], [40, -40], [-40, 40], [40, 40]]) cells.add(cell(p[0] + u, p[2] + v)); const near = {}; for (const k of ['b', 'r']) { near[k] = []; for (const o of old) for (const e of o[k] || []) { const c = e.find(Array.isArray); if (c.some((_, i) => i % 2 === 0 && cells.has(cell(c[i], c[i + 1])))) near[k].push(e); if (++n % 400 === 0) await rest(); } } data.old = near; old.push({ ...fresh, r: data.r, b: data.b });
    await rest(); const w = Object.create(world); w.route = next; w.grown = w.planted = undefined; world.paved.add(next); world.routes.push(next); world.cars.keep([next.p]); await rest(); if (roadFile?.steps) await soft(roadFile.steps(next, street, world.paved));
    (roadFile?.makeRoad || makeRoad)(next, T, stream, scene, land, street, world.paved); await rest(); const more = makeWalls(next, land, stone, stream, scene, place.walls === false); knot(next, more); for (const q of next.tunnels) tunnels.push(new Tunnel(next, q, land, T, stream, more)); await rest();
    const bare = world.bare, args = [w, data, stone, street, signsFile?.makeSigns], made = placesFile.steps ? await soft(placesFile.steps(...args)) : placesFile.makePlaces(...args); if (w.bare !== bare) { const mine = w.bare; world.bare = (x, z) => bare(x, z) || mine(x, z); } world.places.live.push(...made.live || []); if (w.planted) (world.planted ||= []).push(...w.planted); await rest();
    const j = next.p[Math.min(next.n - 1, Math.round(ride.lead ?? 0))]; world.plants.steps ? await soft(world.plants.steps(j[0], j[2], w.grown)) : world.plants.join?.(j[0], j[2], w.grown); { let n = 0; for (const o of [...stream.items]) { if (++n % 60 === 0) await rest(); if (o.roads) stream.redo(o); } } return next;
  };
  // has everything within r metres of a point been built?
  world.built = (x, z, r) => !stream.items.some(o => !o.obj && !o.none && Math.hypot(o.x - x, o.z - z) < Math.min(o.r, r));
  const swap = (on, lvl) => { if (world.plants) { if (!on) world.plants.pickView(camera); else if (lvl !== undefined) world.plants.pickShadow(lvl, shadows); } for (const o of scene.children) { if (on) { if (o.userData.vis === undefined) o.userData.vis = o.visible; o.visible = !!o.userData.cast && o.userData.vis && (o.userData.castMin ?? 0) <= (lvl ?? 0) && (o.userData.castMax ?? 9) >= (lvl ?? 0); } else { o.visible = o.userData.vis; o.userData.vis = undefined; } }
    scene.traverse(o => { if (!o.isMesh || !o.parent) return; if (on) { if (!o.userData.m0) { o.userData.m0 = o.material; o.material = o.userData.depth || depthMat; } } else if (o.userData.m0) { o.material = o.userData.m0; o.userData.m0 = null; } }); };
  world.resize = (w, h, dpr = devicePixelRatio || 1) => { let s = Math.min(dpr, q.px); s = Math.min(s, Math.sqrt(q.maxPixels / (w * h))) * (world.scale || 1); const W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H); U.uHigh.value = H; camera.aspect = w / h; if (world.lift) camera.setViewOffset(w, h, 0, h * world.lift, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); };
  // have every shader made at once, on as many threads as the browser has for it, instead of one after the other in the first picture
  world.ready = async () => {
    const was = []; scene.traverse(o => { if (o.isMesh) was.push([o, o.material]); });
    try { for (const [o] of was) o.material = o.userData.depth || depthMat; renderer.compile(scene, camera); } catch (_) { /* the first picture makes them */ } finally { for (const [o, m] of was) o.material = m; }
    await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise(r => setTimeout(r, 60000))]);
  };
  world.fresh = () => { shadows.frame = 0; }; // draw all shadows again, after things have moved that will not be there
  const fwd = new THREE.Vector3(), cov = {}; let clock = 0; world.focus = new THREE.Vector3();
  // a jump to another part of the road: load the land there before drawing it
  world.jump = async (s, onStep) => { const p = world.route.at(s); await land.settle(p.x, p.z, onStep); stream.fill(p.x, p.z); world.plants.last = null; world.fresh(); };
  world.draw = (time) => {
    if (day) { day.update(); if (day.moved) { day.moved = false; shadows.aim(); } }
    const dt = Math.min(.1, Math.max(0, time - clock)); clock = time; land.follow(camera.position.x, camera.position.z, dt); while (land.arrive.length) world.plants.regrow(...land.arrive.shift()); stream.update(camera.position.x, camera.position.z, world.hurry ? 3 : 1.4); if (tunnels.length > 1) { let t = null, d = 1e9; for (const q of tunnels) { const e = Math.hypot(q.mx - camera.position.x, q.mz - camera.position.z) - q.len / 2; if (e < d) { d = e; t = q; } } if (t !== tunnels.on) (tunnels.on = t).use(); }
    for (const f of world.places.live) f(world.focus, dt); world.cars.update(world.focus); camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); U.uTime.value = time; U.uCloud.value.x = time * .0113; U.uCloud.value.y = time * .0062; camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); terrain.update(camera); sea.position.set(camera.position.x, 0, camera.position.z); sea.updateMatrixWorld();
    // eyes adjust: open up a little when the road goes into shade
    { const f = world.focus, L = land.sample(f.x, f.z, cov); if (L) { const o = world.plants.look(f.x, f.z), lit = tunnels.some(t => t.inside(f, 0)) ? 0 : day ? 1 - .2 * o.t : cov.sun / 255 * (1 - .6 * o.t), want = .70 * (1.95 - .95 * Math.min(1, lit * 1.2)) * (1.12 - .12 * cov.sky / 255) * (day ? day.ex / .70 : 1); world.ex = world.ex === undefined ? want : world.ex + (want - world.ex) * (world.cut && world.cut.distanceToSquared(f) < 900 ? Math.min(1, (time - (world.et ?? time)) * .55) : 1); world.et = time; (world.cut ||= new THREE.Vector3()).copy(f); post.fin.uniforms.ex.value = world.ex; } }
    lights?.update(world.focus, fwd); rain?.update(tunnels.some(t => t.inside(camera.position, 0))); if (world.plants) world.plants.update(camera, time); shadows.update(scene, world.focus, fwd, swap);
    // the first time: 0 is the full ground, 1 or 2 a simpler one that this graphics chip can draw, below 0 none of them showed
    if (world.ground === undefined) { try { world.ground = terrain.check(renderer, world.focus.x, world.focus.z); } catch (_) { world.ground = -2; } terrain.update(camera); }
    post.render(scene, camera, time);
  };
  return world;
}
