// The roads of the world and the rides made from them. Shared by the page and the 3D scene.
// A place is a stretch of country on its own metre grid. To add one, spread its places, lines and rides in from its own file.
//   land: its folder; utm, zone: where its grid starts; left: drive on the left; walls, goats, sea: false to leave them out; river: brown water
//   modules: { plants, signs, places, ground }: functions that import another version of plants.js, signs.js or places.js,
//   or a file whose GROUND_FRAGMENT colours the ground; kit: the usual jersey; map: the picture on the start page
import * as BROUGHTON from './route-info-broughton.js';

export const PLACES = {
  ...BROUGHTON.PLACES,
  mallorca: {
    name: 'Mallorca', lead: 'The real roads of Mallorca’s north coast. Pick a ride, and your trainer follows every slope.', land: 'land/', utm: [494006, 4409196], zone: 31, kit: 'green',
    map: { file: 'data/map.webp', x: -21000, z: -18600, size: 48600, w: 1080, h: 667, names: [['Port de Pollença', 13130, -8360, 'end'], ['Sa Calobra', -13000, -1500, 'start'], ['Cap de Formentor', 24100, -14300, 'cape'], ['Lluc', -3400, 2200, 'below']] },
  },
};
export const placeOf = ride => PLACES[ride.place || 'mallorca'];

// A line is one real road, measured in metres from its start. A ride is one or more lines joined end to end.
// A line can name its own `placesFile` and `streetFile`; `again: [[a, b]]` marks where it runs back over its earlier road.
export const LINES = {
  ...BROUGHTON.LINES,
  calobra: { // Ma-2200, Ma-10 and Ma-2141, from Port de Pollença
    file: 'road.bin', off: 262, // its first metres were cut off when the start moved to the real seafront junction
    rounds: [[950, 30.6, 'seaplane'], [1480, 14, 'palms'], [6026, 20.6, 'olives']], // roundabouts: where, radius of the lane, what stands in the middle
    // a: foot of the climb, b: top. b > a is climbed riding away from the start of the line, b < a riding back
    // quiet: shares its top with the climb from the other side; sign: the name on the roadside board; top: the name at the top
    climbs: [
      { id: 'femenia', name: 'Coll de Femenia', a: 12000, b: 20270 },
      { id: 'batalla', name: 'Coll de sa Batalla', a: 24930, b: 26480 },
      { id: 'escorca', name: 'Escorca climb', sign: 'Escorca', a: 26480, b: 28730 },
      { id: 'reis', name: 'Coll dels Reis', a: 35160, b: 37750 },
      { id: 'calobra', name: 'Sa Calobra', a: 47250, b: 37750, quiet: 1 },
      { id: 'escorca-back', name: 'Escorca climb', sign: 'Escorca', a: 34430, b: 28730, quiet: 1 },
      { id: 'pixarells', name: 'Pixarells', a: 24930, b: 23280 },
    ],
    places: [
      { s: 262, name: 'Port de Pollença', note: 'The seafront' },
      { s: 6680, name: 'Pollença', note: 'The Roman bridge and the Calvari steps are just off the road' },
      { s: 13880, name: 'Mortitx vineyards' },
      { s: 20270, name: 'Coll de Femenia', note: 'Top of the first climb' },
      { s: 25240, name: 'Lluc', note: 'The monastery is down the hill' },
      { s: 26450, name: 'Coll de sa Batalla', note: 'The Repsol garage and café, where every rider stops' },
      { s: 31180, name: 'Escorca', note: 'The chapel of Sant Pere' },
      { s: 32338, name: 'Mirador de sa Casa Nova', note: 'Looking down on the Torrent de Pareis' },
      { s: 35069, name: 'Els Arcs', note: 'Under the aqueduct, then the turn for Sa Calobra' },
      { s: 37750, name: 'Coll dels Reis', note: 'The top of Sa Calobra' },
      { s: 38304, name: 'Nus de sa Corbata', note: 'The road loops under itself' },
      { s: 45075, name: 'The gap in the rock', note: 'The road squeezes between two cliffs' },
      { s: 47800, name: 'Sa Calobra', note: 'The harbour' },
    ],
    // place-name boards at the edge of each town: where, and which side the town lies on (+1 further along the line)
    towns: [{ s: 1555, name: 'Port de Pollença', side: -1 }, { s: 4950, name: 'Pollença', side: 1 }, { s: 7450, name: 'Pollença', side: -1 }, { s: 31050, name: 'Escorca', side: 1 }, { s: 47200, name: 'Sa Calobra', side: 1 }],
    stones: [{ road: 'Ma-10', from: 5960, first: 3, last: 29, cap: '#e0a526' }, { road: 'Ma-2141', from: 35163, first: 1, last: 12, cap: '#e8d24a' }],
    gaps: [45075], // cliffs on both sides of the road
    rocks: [21900, 37200, 44900], // rockfall warnings
    // direction boards: where, for riders going which way, and a row for each road: arrow, name, road number and, for
    // places on this line, where they are (the board shows the kilometres)
    signs: [
      { s: 780, dir: 1, rows: [['up', 'Pollença', 'Ma-2200', 6200], ['left', 'Alcúdia', 'Ma-2220']] },
      { s: 1160, dir: -1, rows: [['up', 'Port de Pollença'], ['left', 'Cap de Formentor', 'Ma-2210']] },
      { s: 5880, dir: 1, rows: [['up', 'Lluc', 'Ma-10', 25240], ['up', 'Sóller', 'Ma-10'], ['left', 'Palma', 'Ma-13']] },
      { s: 6230, dir: -1, rows: [['up', 'Port de Pollença', 'Ma-2200', 0], ['right', 'Palma', 'Ma-13']] },
      { s: 7750, dir: 1, rows: [['up', 'Lluc', 'Ma-10', 25240], ['up', 'Sa Calobra', '', 47800]] },
      { s: 20600, dir: -1, rows: [['up', 'Pollença', 'Ma-10', 6500]] },
      { s: 24880, dir: 1, rows: [['right', 'Santuari de Lluc'], ['up', 'Inca', 'Ma-2130'], ['up', 'Sóller', 'Ma-10']] },
      { s: 25130, dir: -1, rows: [['left', 'Santuari de Lluc'], ['up', 'Pollença', 'Ma-10', 6500]] },
      { s: 26300, dir: 1, rows: [['up', 'Sóller', 'Ma-10'], ['up', 'Sa Calobra', '', 47800], ['left', 'Inca', 'Ma-2130']] },
      { s: 26640, dir: -1, rows: [['up', 'Lluc', 'Ma-10', 25240], ['up', 'Pollença', 'Ma-10', 6500], ['right', 'Inca', 'Ma-2130']] },
      { s: 34980, dir: 1, rows: [['right', 'Sa Calobra', 'Ma-2141', 47800], ['left', 'Sóller', 'Ma-10']] },
      { s: 35290, dir: -1, rows: [['left', 'Lluc', 'Ma-10', 25240], ['left', 'Pollença', 'Ma-10', 6500], ['right', 'Sóller', 'Ma-10']] },
      { s: 45800, dir: 1, rows: [['up', 'Sa Calobra', '', 47800], ['left', 'Cala Tuent']] },
      { s: 46060, dir: -1, rows: [['up', 'Lluc', '', 25240], ['right', 'Cala Tuent']] },
    ],
    centre: [[0, 35150]], // where the road has a painted centre line
  },
  formentor: { // Ma-2210, from the same corner of the seafront to the lighthouse
    file: 'road-formentor.bin',
    rounds: [[1738, 16.8, 'palms']],
    climbs: [
      { id: 'creueta', name: 'Coll de sa Creueta', a: 2000, b: 5110 },
      { id: 'creueta-back', name: 'Coll de sa Creueta', a: 8640, b: 5110, quiet: 1 },
      { id: 'fumat', name: 'En Fumat', a: 12540, b: 15835 },
      { id: 'fumat-back', name: 'En Fumat', a: 16915, b: 15835, quiet: 1 },
      { id: 'far', name: 'Lighthouse climb', sign: 'Far de Formentor', a: 18855, b: 18000 },
    ],
    places: [
      { s: 0, name: 'Port de Pollença', note: 'The seafront' },
      { s: 5065, name: 'Mirador es Colomer', note: 'The viewpoint high above the sea stack' },
      { s: 8620, name: 'Platja de Formentor', note: 'The beach under the pines' },
      { s: 12560, name: 'Cala Murta', note: 'The path to the cove starts here' },
      { s: 13465, name: 'En Fumat tunnel', note: 'Straight through the ridge' },
      { s: 14676, name: 'Mirador del Racó d’en Tomàs' },
      { s: 16558, name: 'Mirador del Puat' },
      { s: 19250, name: 'Cap de Formentor', note: 'The lighthouse at the end of the island' },
    ],
    towns: [{ s: 1950, name: 'Port de Pollença', side: -1 }],
    stones: [{ road: 'Ma-2210', from: 0, first: 2, last: 19, cap: '#e8d24a' }],
    rocks: [12800, 17400],
    signs: [
      { s: 2260, dir: 1, rows: [['up', 'Platja de Formentor', 'Ma-2210', 8620], ['up', 'Far de Formentor', '', 19250]] },
      { s: 8490, dir: 1, rows: [['right', 'Platja de Formentor'], ['up', 'Far de Formentor', '', 19250]] },
      { s: 8900, dir: -1, rows: [['left', 'Platja de Formentor'], ['up', 'Port de Pollença', '', 0]] },
      { s: 12440, dir: 1, rows: [['right', 'Cala Murta'], ['left', 'Cala Figuera']] },
      { s: 12690, dir: -1, rows: [['left', 'Cala Murta'], ['right', 'Cala Figuera']] },
      { s: 18900, dir: -1, rows: [['up', 'Port de Pollença', 'Ma-2210', 0]] },
    ],
    // In summer the road is closed to cars by day from 10 to 22 h. Bikes and buses go through; cars wait at the beach.
    closed: { gates: [2030, 8700] },
    centre: [[0, 8600]],
    tunnels: [{ a: 13465.4, b: 13661.5 }],
  },
  port: { file: 'road-port.bin' }, // the streets of Port de Pollença between the two
};
export const RIDES = [
  { id: 'pollenca-sa-calobra', name: 'Sa Calobra', ends: ['Port de Pollença', 'Sa Calobra'], parts: [['calobra', 1]], text: 'Over Coll de Femenia and past Lluc to the most famous climb on the island.' },
  { id: 'cap-de-formentor', name: 'Cap de Formentor', ends: ['Port de Pollença', 'Cap de Formentor'], parts: [['formentor', 1]], text: 'Up to the Colomer viewpoint, down to the beach and out to the lighthouse.' },
  { id: 'formentor-sa-calobra', name: 'Coast to coast', ends: ['Cap de Formentor', 'Sa Calobra'], parts: [['formentor', -1], ['port', 1], ['calobra', 1]], text: 'Lighthouse to harbour: both roads in one long ride.' },
  ...BROUGHTON.RIDES,
];
