// The time trial courses: a stretch of a road we have already built, with room before the start to line up and after the
// finish to roll out. go: metres into the ride where the start line is; miles: from there to the finish, measured along the lane.
export const MILE = 1609.344;
const GO = 160;
// lead: the road you warm up on, from the end of it to the start of the course: more parts to put in front and, last, a number:
// where the course's own first road begins instead. A stretch is always written from its lower to its higher metres. fold: you come down the course and turn round at its foot, so that road is there once.
const tt = (id, miles, name, place, parts, ends, text, note, lead, fold) => ({ id, name, ...(place ? { place } : {}), ends, parts, text, tt: { miles, go: GO, note, lead, fold } });
export const TTS = [
  tt('tt-trent', 5, 'Trent bank 5', 'broughton', [['trent', 1, 12300, 20900]], ['Messingham', 'the finish'], 'Five miles along the foot of the river bank, from below Messingham past East Butterwick towards Burringham. As flat as roads get, with nothing to hide behind.', 'Flat', [4600]),
  tt('tt-villages', 10, 'Low villages 10', 'broughton', [['villages', 1, 8660, 25410]], ['Wrawby', 'the finish'], 'Ten miles under the edge of the Wolds: Wrawby, Worlaby, Bonby, Saxby and Horkstow, then down through South Ferriby to finish beside the Humber. It rolls all the way, so there is always a rise to pace.', 'Rolling', [1000]),
  tt('tt-kelseys', 10, 'Brandy Wharf 10', 'broughton', [['kelseys', 1, 10300, 27000]], ['Redbourne', 'the finish'], 'Ten miles over the flat land either side of the Ancholme: Redbourne, Waddingham, the bridge at Brandy Wharf and South Kelsey. Quick, but the wind-blown fens give you no rest.', 'Mostly flat', [2600]),
  tt('tt-cliff', 10, 'Lincoln Edge 10', 'broughton', [['cliff', 1, 22200, 38900]], ['The Cliff', 'the finish'], 'Ten miles along the foot of the Lincoln Edge: down through Willoughton, Blyborough and Grayingham to Kirton in Lindsey, down Spa Hill, then back up by Cleatham and Manton. It finishes uphill, so keep something for it.', 'Rolling, with a climb to finish', [14500]),
  tt('tt-trent25', 25, 'Trent side 25', 'broughton', [['trent', 1, 12300, 53200]], ['Messingham', 'the finish'], 'The classic distance: twenty-five miles, flat along the river for the first ten, then up to Burton Stather and Alkborough above the Humber and home through Winterton.', 'Flat, then hilly', [4400]),
  tt('tt-batalla', 5, 'Batalla hill climb 5', null, [['inca', -1, 0, 8590]], ['Caimari', 'the finish'], 'A hill climb: five miles of steady hairpins from Caimari through the oak woods, to finish just below Coll de sa Batalla. No wind to hide from here, only the slope.', 'Uphill all the way', [14860]),
  tt('tt-calobra', 6, 'Sa Calobra hill climb 6', null, [['calobra', -1, 37250, 47570]], ['Sa Calobra', 'the finish'], 'The one every rider times: from the harbour to the top of Coll dels Reis, six miles at seven per cent with the road looping under itself near the top.', 'Uphill all the way', [['calobra', 1, 35300, 47570]], ['calobra', 37250, 47570]),
  tt('tt-bay', 10, 'Bay of Alcúdia 10', null, [['bay', 1, 2196, 18900]], ['Port de Pollença', 'the finish'], 'Ten miles round the bay: the sea front out of Port de Pollença, past the old walls of Alcúdia and the port, and the long straight by the S’Albufera marshes. Flat and very fast, with roundabouts to take well.', 'Flat and fast', [['bay', 1, 50600, 56990], 780]),
  tt('tt-formentor', 10, 'Formentor 10', null, [['formentor', 1, 1650, 18600]], ['Port de Pollença', 'the finish'], 'Ten miles out along the cape: over Coll de sa Creueta, down to the beach, through the pines, over En Fumat and through its tunnel, almost to the lighthouse. Never flat, and nowhere on the island looks better.', 'Hilly', [['calobra', -1, 262, 6400], ['port', -1], 0]),
  tt('tt-petra', 15, 'Bay to Petra 15', null, [['bay', 1, 15640, 21754], ['pla', 1, 0, 18700]], ['S’Albufera', 'the finish'], 'Fifteen miles away from the sea: Can Picafort, up to Santa Margalida and over the plain to the edge of Petra. The hard one, uphill more often than down.', 'Hilly', [7900]),
  tt('tt-bay25', 25, 'Bay and plain 25', null, [['bay', 1, 2196, 43100]], ['Port de Pollença', 'the finish'], 'Twenty-five miles, and the first ten are the Bay of Alcúdia 10. Then inland from Can Picafort, over the low hills to Muro and on past the windmills and the potato fields. Save your legs for the middle.', 'Flat, then rolling', [['bay', 1, 50600, 56990], 780]),
];
// the same course with the road you warm up on in front of it. The start line stays where it is: see startOf
export function withLead(ride) {
  const L = ride.tt.lead, n = L.at(-1), first = [...ride.parts[0]]; if (typeof n === 'number') first[first[1] < 0 ? 3 : 2] = n; const extra = L.filter(p => typeof p !== 'number');
  return { ...ride, parts: [...extra, first, ...ride.parts.slice(1)], ...(ride.tt.fold ? { again: [ride.tt.fold] } : {}), tt: { ...ride.tt, extra: extra.length } };
}
// where the start line is on the longer road, in metres along it: the same spot, on the course's own part. short: the course without the road in front
export function startOf(route, short) {
  const T = short.ride.tt, p = short.at(T.go, {}), q = route.parts[route.ride.tt.extra], x = p.x, z = p.z, d = i => Math.hypot(route.p[i][0] - x, route.p[i][2] - z); let k = q.i0; for (let i = q.i0; i <= Math.min(q.i1, route.n - 2); i++) if (d(i) < d(k)) k = i;
  const f = route.f[k]; route.ride.tt.go = k * route.step + (x - route.p[k][0]) * f[0] + (z - route.p[k][2]) * f[1]; route.ride.tt.foot = route.ride.tt.fold ? q.i0 * route.step : null; return route.ride.tt.go;
}
