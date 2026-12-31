// Writes ../world-climb-list.js from the roads in route-info.js. Run it after adding or changing a climb:
//   node world3d/make-climb-list.mjs           (--check: only say whether the file is up to date)
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('./', import.meta.url), file = new URL('../world-climb-list.js', here);
globalThis.fetch = async url => { const b = readFileSync(new URL(url)); return { ok:true, arrayBuffer:async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Route } = await import('./route.js'), { RIDES, PLACES } = await import('./route-info.js');

const metres = (a, b) => Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 85300), WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const all = [], same = {};
for (const ride of RIDES){
  const r = await Route.load(here.href, ride.id), at = s => { const p = r.at(s, {}); return r.lonlat(p.x, p.z).map(v => +v.toFixed(6)); };
  for (const c of r.climbs){
    const o = { id:c.id, name:c.name, place:r.place.name, length:Math.round(Math.abs(c.b - c.a) * 10) / 10, gain:Math.round(c.gain), a:at(c.a), b:at(c.b), ride:ride.id, long:r.length };
    const had = all.find(x => x.id === c.id), twin = all.find(x => x.id !== c.id && x.name === c.name && metres(x.a, o.a) < 40 && metres(x.b, o.b) < 40);
    // the same stretch of road on two lines has two ids: its times belong together
    if (had){ if (r.length < had.long){ had.ride = ride.id; had.long = r.length; } } else if (same[c.id] === undefined){ if (twin) same[c.id] = twin.id; else all.push(o); }
  }
}
for (const c of all) if (all.some(x => x !== c && x.name === c.name)){ // two ways up: say which side it starts from
  const north = (c.a[0] - c.b[0]) * 111000, east = (c.a[1] - c.b[1]) * 111000 * Math.cos(c.b[0] * Math.PI / 180); c.from = WAYS[(Math.round(Math.atan2(east, north) / (Math.PI / 4)) + 8) % 8];
}
const twice = all.filter((c, i) => all.findIndex(x => x.name === c.name && x.from === c.from) !== i); if (twice.length) throw new Error('two climbs read the same: ' + twice.map(c => c.id));
const text = `// Made by world3d/make-climb-list.mjs, don't edit. Every climb of TrainerCycle World, for pages that don't load the roads.
// a, b: foot and top; length and gain in metres; from: the side it starts on, where a name has two; ride: the shortest ride that has it
export const PLACE_NAMES = ${JSON.stringify(Object.values(PLACES).map(p => p.name))};
export const SAME = ${JSON.stringify(same)}; // one stretch of road that is on two lines
export const CLIMBS = [
${all.map(({ long, ...c }) => '  ' + JSON.stringify(c) + ',').join('\n')}
];
`;
if (process.argv.includes('--check')){ const ok = readFileSync(file, 'utf8') === text; console.log(ok ? 'up to date' : 'OUT OF DATE: run node world3d/make-climb-list.mjs'); process.exit(ok ? 0 : 1); }
writeFileSync(file, text); console.log(all.length + ' climbs');
