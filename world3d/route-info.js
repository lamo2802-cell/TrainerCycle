// The roads of the world and the rides made from them. Shared by the page and the 3D scene.
// A place is a stretch of country on its own metre grid. To add one, spread its places, lines and rides in from its own file.
//   land: its folder; utm, zone: where its grid starts; left: drive on the left; walls, goats, sea: false to leave them out; river: brown water
//   modules: { plants, signs, places, ground }: functions that import another version of plants.js, signs.js or places.js,
//   or a file whose GROUND_FRAGMENT colours the ground; kit: the usual jersey; map: the picture on the start page, and names on it (a 1 at the end: only for rides that pass there)
import * as BROUGHTON from './route-info-broughton.js';

export const PLACES = {
  ...BROUGHTON.PLACES,
  mallorca: {
    name: 'Mallorca', lead: 'Real roads of Mallorca. Pick a ride, and your trainer follows every slope.', land: 'land/', utm: [494006, 4409196], zone: 31, kit: 'green',
    map: { file: 'data/mallorca.webp', x: -40000, z: -28000, size: 84000, w: 2400, h: 1829, names: [['Port de Pollença', 13130, -8360, 'end'], ['Sa Calobra', -13000, -1500, 'start'], ['Cap de Formentor', 24100, -14300, 'cape'], ['Lluc', -3400, 2200, 'below', 1], ['Alcúdia', 16200, -2300, 'end', 1], ['Can Picafort', 19031, 7660, 'end', 1], ['Muro', 10900, 10600, 'start', 1], ['Sa Pobla', 7960, 6950, 'start', 1], ['Petra', 15650, 24230, 'end', 1], ['Sineu', 6930, 21080, 'start', 1], ['Santa Margalida', 14650, 14500, 'end', 1], ['Inca', -1580, 12700, 'below', 1], ['Caimari', -2900, 6900, 'start', 1], ['Campanet', 3100, 6900, 'below', 1], ['Port de Sóller', -20000, 4100, 'start'], ['Sóller', -18400, 6900, 'below', 1]] },
  },
};
export const placeOf = ride => PLACES[ride.place || 'mallorca'];

// A line is one real road, measured in metres from its start. A ride is one or more lines joined end to end.
// A part of a ride can also be a stretch of a line: [line, direction, from, to].
// A line can name its own `placesFile` and `streetFile`, or a ride can name one pair for all its lines (`files`), so that nothing is drawn twice; `again: [[a, b]]` marks where it runs back over its earlier road.
export const LINES = {
  ...BROUGHTON.LINES,
  calobra: { // Ma-2200, Ma-10 and Ma-2141, from Port de Pollença
    file: 'road.bin', off: 262, // its first metres were cut off when the start moved to the real seafront junction
    rounds: [[950, 30.6, 'seaplane', 12428.8, -7964.6], [1480, 14, 'palms', 11914.6, -7760.8], [6026, 20.6, 'olives', 7911.0, -5745.8]], // roundabouts: where, radius of the lane, what stands in the middle, and the middle itself in the world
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
    unlined: [[35200, 47860]], // and where it has no paint at all
  },
  formentor: { // Ma-2210, from the same corner of the seafront to the lighthouse
    file: 'road-formentor.bin',
    rounds: [[1738, 16.8, 'palms', 14503.7, -8890.1]],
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
    centre: [[0, 8600], [13700, 19150]],
    tunnels: [{ a: 13465.4, b: 13661.5 }],
  },
  bay: { // round the bay to Can Picafort and home over the plain: Ma-2220, Ma-12, Son Morei, Muro, Sa Pobla, Ma-2200
    file: 'road-bay.bin', placesFile: 'places-bay.json', streetFile: 'street-bay.json', again: [[57030, 57620]],
    rounds: [[686, 30.6, 'seaplane', 12428.8, -7964.6], [1220, 21.7, 'olives', 12296.9, -7438.0], [1644, 23.5, 'olives', 12294.3, -7022.8], [2280, 26, 'olives', 12300.6, -6390.2], [3326, 20, 'palms', 12780.0, -5641.3], [8236, 16.4, 'lawn', 15850.0, -2107.3], [9596, 24, 'horse', 16655.9, -1474.2], [10318, 14, 'lawn', 16353.6, -784.6], [11308, 9.3, 'lawn', 16005.6, 117.9], [13180, 10.9, 'palms', 15774.2, 1952.2], [13394, 11.3, 'palms', 15829.7, 2159.8], [14446, 18.8, 'palms', 16076.5, 3169.4], [15014, 12.7, 'palms', 16216.7, 3722.8], [15868, 9.8, 'lawn', 16493.7, 4530.4], [19244, 9.7, 'lawn', 18499.9, 7194.7], [19600, 10.6, 'palms', 18725.9, 7470.7], [21628, 19.1, 'palms', 18174.7, 6794.8], [21754, 20.5, 'olives', 18060.2, 6867.1], [32276, 17.9, 'olives', 10466.0, 10324.9], [35726, 14, 'olives', 8543.4, 7484.7], [36412, 8.4, 'lawn', 7934.4, 7691.4], [38246, 18.7, 'olives', 8074.7, 6295.8], [40164, 15.3, 'olives', 7845.6, 4410.1], [40570, 15.4, 'olives', 7775.7, 4070.4], [50776, 24.5, 'lawn', 7826.4, -4773.3], [51866, 20.6, 'olives', 7911.0, -5745.8], [56408, 14, 'palms', 11914.6, -7760.8], [56960, 30.6, 'seaplane', 12428.8, -7964.6]],
    climbs: [
      { id: 'muro', name: 'Muro', a: 27000, b: 31392 },
      { id: 'muro-back', name: 'Muro', a: 33500, b: 31392, quiet: 1 },
      { id: 'llompart', name: 'Coll de Can Llompart', a: 41500, b: 45813 },
    ],
    places: [
      { s: 0, name: 'Port de Pollença', note: 'The seafront' },
      { s: 4700, name: 'Can Cullerassa', note: 'The road runs along the edge of the sea' },
      { s: 6427, name: 'S’Albufereta', note: 'The little marsh behind the beach' },
      { s: 8579, name: 'Alcúdia', note: 'The old town walls and the Porta de Mallorca' },
      { s: 9299, name: 'Oratori de Santa Anna', note: 'A chapel from the 13th century' },
      { s: 10900, name: 'Port d’Alcúdia' },
      { s: 14790, name: 'S’Albufera', note: 'The Pont dels Anglesos over the Gran Canal' },
      { s: 17500, name: 'Es Comú', note: 'Pines and dunes between the road and the beach' },
      { s: 19950, name: 'Can Picafort', note: 'The square in the middle of town' },
      { s: 26300, name: 'Son Morei', note: 'The quiet road to Muro' },
      { s: 31700, name: 'Muro', note: 'Sant Joan Baptista and its bell tower' },
      { s: 34000, name: 'The windmills', note: 'They pumped water for the potato fields' },
      { s: 37150, name: 'Sa Pobla', note: 'Past the church of Sant Antoni' },
      { s: 40370, name: 'Crestatx' },
      { s: 45813, name: 'Coll de Can Llompart', note: 'The low pass over to Pollença' },
      { s: 51866, name: 'Pollença', note: 'Onto the road home' },
    ],
    towns: [{ s: 1560, name: 'Port de Pollença', side: -1 }, { s: 8080, name: 'Alcúdia', side: 1 }, { s: 9420, name: 'Alcúdia', side: -1 }, { s: 9760, name: 'Port d’Alcúdia', side: 1 }, { s: 18700, name: 'Can Picafort', side: 1 }, { s: 21950, name: 'Can Picafort', side: -1 }, { s: 31200, name: 'Muro', side: 1 }, { s: 32480, name: 'Muro', side: -1 }, { s: 35560, name: 'Sa Pobla', side: 1 }, { s: 38420, name: 'Sa Pobla', side: -1 }, { s: 50560, name: 'Pollença', side: 1 }, { s: 52930, name: 'Pollença', side: -1 }],
    signs: [
      { s: 500, dir: 1, rows: [['left', 'Alcúdia', 'Ma-2220', 8579], ['up', 'Pollença', 'Ma-2200']] },
      { s: 880, dir: -1, rows: [['right', 'Port de Pollença', '', 0], ['left', 'Pollença', 'Ma-2200']] },
      { s: 7950, dir: 1, rows: [['up', 'Alcúdia'], ['up', 'Port d’Alcúdia', '', 10900], ['right', 'Palma', 'Ma-13']] },
      { s: 9480, dir: 1, rows: [['up', 'Can Picafort', 'Ma-12', 19950], ['left', 'Port d’Alcúdia']] },
      { s: 9720, dir: -1, rows: [['up', 'Alcúdia', '', 8579], ['up', 'Port de Pollença', 'Ma-2220', 0]] },
      { s: 15200, dir: 1, rows: [['up', 'Can Picafort', 'Ma-12', 19950], ['up', 'Artà', 'Ma-12']] },
      { s: 21560, dir: 1, rows: [['up', 'Muro', '', 31700], ['left', 'Santa Margalida', '', 30454]] },
      { s: 22050, dir: -1, rows: [['up', 'Can Picafort', '', 19950], ['left', 'Alcúdia', 'Ma-12', 8579]] },
      { s: 32150, dir: 1, rows: [['left', 'Sa Pobla', '', 37150]] },
      { s: 35600, dir: 1, rows: [['up', 'Sa Pobla'], ['left', 'Pollença', '', 51866]] },
      { s: 40050, dir: 1, rows: [['up', 'Pollença', 'Ma-2200', 51866], ['left', 'Palma', 'Ma-13']] },
      { s: 40700, dir: -1, rows: [['up', 'Sa Pobla', '', 37150], ['right', 'Palma', 'Ma-13']] },
      { s: 51700, dir: 1, rows: [['right', 'Port de Pollença', 'Ma-2200', 57620], ['left', 'Lluc', 'Ma-10']] },
      { s: 52050, dir: -1, rows: [['left', 'Palma', 'Ma-2200'], ['up', 'Lluc', 'Ma-10']] },
    ],
    centre: [[0, 19700], [21540, 30200], [32290, 36330], [38000, 57620]],
  },
  pla: { // over the plain from Can Picafort to Santa Margalida, Petra, Sineu and Llubí, and into Muro. plain: farmland, so no goats and few parapets
    file: 'road-pla.bin', placesFile: 'places-pla.json', streetFile: 'street-pla.json', plain: true,
    rounds: [[8180, 24.1, 'lawn', 14503.3, 14028.7], [15150, 24.9, 'olives', 14601.8, 20717.6], [36298, 25.5, 'olives', 6305.6, 15386.7], [44234, 7.6, 'lawn', 10589.2, 10948.6]],
    climbs: [
      { id: 'margalida', name: 'Santa Margalida', a: 300, b: 4990 },
      { id: 'sineu', name: 'Sineu', a: 26900, b: 30036 },
      { id: 'sineu-back', name: 'Sineu', a: 36250, b: 31688 },
      { id: 'muro-south', name: 'Muro', a: 42200, b: 44598, quiet: 1 },
    ],
    places: [
      { s: 700, name: 'Son Sant Martí', note: 'Pine woods behind the bay' },
      { s: 8700, name: 'Santa Margalida', note: 'The church on its terrace above the road' },
      { s: 11849, name: 'Torrent de Banderola' },
      { s: 17273, name: 'Ses Ferritges', note: 'Vineyards on the way into Petra' },
      { s: 18950, name: 'Petra', note: 'The square where cyclists stop for coffee' },
      { s: 24300, name: 'Pont de sa Fumassa' },
      { s: 30070, name: 'Sineu', note: 'Santa Maria and its tower, in the middle of the island' },
      { s: 37250, name: 'Llubí', note: 'Plaça de la Carretera, under the trees' },
    ],
    towns: [{ s: 7960, name: 'Santa Margalida', side: 1 }, { s: 9640, name: 'Santa Margalida', side: -1 }, { s: 18480, name: 'Petra', side: 1 }, { s: 19860, name: 'Petra', side: -1 }, { s: 29330, name: 'Sineu', side: 1 }, { s: 30960, name: 'Sineu', side: -1 }, { s: 36760, name: 'Llubí', side: 1 }, { s: 38060, name: 'Llubí', side: -1 }, { s: 43700, name: 'Muro', side: 1 }],
    signs: [
      { s: 300, dir: 1, rows: [['up', 'Santa Margalida', '', 8700], ['up', 'Petra', '', 18950]] },
      { s: 260, dir: -1, rows: [['right', 'Can Picafort']] },
      { s: 8020, dir: 1, rows: [['left', 'Petra', '', 18950], ['up', 'Inca']] },
      { s: 8360, dir: -1, rows: [['right', 'Can Picafort', '', 0], ['left', 'Inca']] },
      { s: 14980, dir: 1, rows: [['up', 'Petra', '', 18950], ['right', 'Sineu']] },
      { s: 15320, dir: -1, rows: [['up', 'Santa Margalida', '', 8700], ['left', 'Sineu']] },
      { s: 19800, dir: 1, rows: [['up', 'Sineu', '', 30070]] },
      { s: 29280, dir: -1, rows: [['up', 'Petra', '', 18950]] },
      { s: 30880, dir: 1, rows: [['up', 'Llubí', '', 37250]] },
      { s: 36130, dir: 1, rows: [['up', 'Llubí', '', 37250], ['left', 'Inca'], ['right', 'Santa Margalida']] },
      { s: 36470, dir: -1, rows: [['up', 'Sineu', '', 30070], ['right', 'Inca'], ['left', 'Santa Margalida']] },
      { s: 40990, dir: 1, rows: [['right', 'Muro', '', 44670], ['left', 'Inca']] },
      { s: 41290, dir: -1, rows: [['left', 'Llubí', '', 37250], ['up', 'Inca']] },
    ],
    centre: [[0, 18600], [19900, 29560], [30660, 36960], [38700, 44100]],
  },
  inca: { // Ma-2130, from the garage at Coll de sa Batalla down through Caimari and Selva to Inca
    file: 'road-inca.bin', placesFile: 'places-inca.json', streetFile: 'street-inca.json', plain: [[8000, 14340]],
    climbs: [
      { id: 'batalla-caimari', name: 'Coll de sa Batalla', a: 8400, b: 0 },
      { id: 'selva', name: 'Selva', a: 12200, b: 9800 },
      { id: 'selva-back', name: 'Selva', a: 9180, b: 9800, quiet: 1 },
    ],
    places: [
      { s: 20, name: 'Coll de sa Batalla', note: 'The Repsol garage and café, where every rider stops' },
      { s: 1858, name: 'Mirador de la Pedra en Sec', note: 'Dry stone walls and terraces, built by hand' },
      { s: 2260, name: 'Salt de la Bella Dona', note: 'The cliff with the sad old legend' },
      { s: 6527, name: 'The hairpin wall', note: 'Climbers hang on the rock beside the bend' },
      { s: 7511, name: 'Mirador de ses Rotes', note: 'Olive terraces above Caimari' },
      { s: 8300, name: 'Caimari', note: 'The olive village at the foot of the climb' },
      { s: 10450, name: 'Selva', note: 'Sant Llorenç stands on the hill above the houses' },
      { s: 14318, name: 'Inca', note: 'The leather town, under the tower of Santa Maria la Major' },
    ],
    towns: [{ s: 7930, name: 'Caimari', side: 1 }, { s: 8680, name: 'Caimari', side: -1 }, { s: 10130, name: 'Selva', side: 1 }, { s: 10680, name: 'Selva', side: -1 }, { s: 13480, name: 'Inca', side: 1 }],
    rocks: [2050, 6350],
    signs: [
      { s: 130, dir: -1, rows: [['up', 'Sóller', 'Ma-10'], ['up', 'Sa Calobra'], ['right', 'Lluc', 'Ma-10']] },
      { s: 260, dir: 1, rows: [['up', 'Caimari', 'Ma-2130', 8300], ['up', 'Inca', 'Ma-2130', 14318]] },
      { s: 8400, dir: 1, rows: [['up', 'Selva', '', 10450], ['up', 'Inca', 'Ma-2130', 14318], ['left', 'Moscari']] },
      { s: 8640, dir: -1, rows: [['up', 'Lluc', 'Ma-2130'], ['right', 'Moscari']] },
      { s: 10760, dir: 1, rows: [['up', 'Inca', 'Ma-2130', 14318]] },
      { s: 13620, dir: -1, rows: [['up', 'Selva', 'Ma-2130', 10450], ['up', 'Caimari', '', 8300], ['up', 'Lluc', 'Ma-2130']] },
    ],
    centre: [[0, 8050], [8600, 10180], [10620, 13650]],
  },
  campanet: { // from Caimari over the hill to Moscari and Campanet, then the old lane to Pollença
    file: 'road-campanet.bin', placesFile: 'places-campanet.json', streetFile: 'street-campanet.json', plain: true,
    climbs: [
      { id: 'moscari', name: 'Moscari', a: 1200, b: 2400 },
      { id: 'moscari-back', name: 'Moscari', a: 5000, b: 2400, quiet: 1 },
      { id: 'campanet', name: 'Campanet', a: 8300, b: 6350 },
    ],
    places: [
      { s: 1268, name: 'Pont d’en Blai' },
      { s: 3632, name: 'Moscari', note: 'A quiet village round the church of Santa Anna' },
      { s: 6250, name: 'Campanet', note: 'The square is up in the village' },
      { s: 8170, name: 'Sant Miquel', note: 'One of the oldest chapels on the island' },
      { s: 8356, name: 'Coves de Campanet', note: 'The caves are in the hill beside the road' },
      { s: 9352, name: 'Fonts Ufanes', note: 'After heavy rain, springs burst out of the woods here' },
      { s: 13000, name: 'Camí Vell de Pollença', note: 'The old lane, with hardly a car on it' },
    ],
    towns: [{ s: 130, name: 'Caimari', side: -1 }, { s: 3330, name: 'Moscari', side: 1 }, { s: 3960, name: 'Moscari', side: -1 }, { s: 5930, name: 'Campanet', side: 1 }, { s: 6580, name: 'Campanet', side: -1 }],
    signs: [
      { s: 90, dir: -1, rows: [['right', 'Lluc', 'Ma-2130'], ['left', 'Inca', 'Ma-2130']] },
      { s: 4060, dir: 1, rows: [['up', 'Campanet', '', 6250]] },
      { s: 5860, dir: -1, rows: [['up', 'Moscari', '', 3632], ['up', 'Caimari', '', 100]] },
      { s: 6660, dir: 1, rows: [['up', 'Coves de Campanet', '', 8356]] },
      { s: 16290, dir: 1, rows: [['left', 'Pollença', 'Ma-2200'], ['right', 'Sa Pobla', 'Ma-2200']] },
    ],
    centre: [[2400, 5950]],
    lanes: [[20, 2300], [6620, 16370]], // no lines at all, and narrower
  },
  soller: { // Ma-10 from Els Arcs past the two big reservoirs, over Puig Major and down to the harbour of Port de Sóller
    file: 'road-soller.bin', placesFile: 'places-soller.json', streetFile: 'street-soller.json',
    rounds: [[22414, 11.3, 'palms', -19324, 5991]],
    climbs: [
      { id: 'puig-major', name: 'Puig Major', a: 22000, b: 7746 },
      { id: 'puig-major-east', name: 'Puig Major', a: 2760, b: 7746, quiet: 1 },
    ],
    places: [
      { s: 120, name: 'Pont de Turixant', note: 'The old bridge below the road, by the turn for Sa Calobra' },
      { s: 830, name: 'Turixant tunnel', note: '250 metres through the mountain, to the lake' },
      { s: 1614, name: 'Gorg Blau', note: 'The blue lake, and an old column from a sanctuary' },
      { s: 4774, name: 'Cúber', note: 'The lake where walkers set off for Tossals Verds' },
      { s: 5972, name: 'Coll des Xoriguer', note: 'Look back over the lake of Cúber' },
      { s: 7746, name: 'Puig Major', note: 'The highest road on the island, at the mouth of the Monnàber tunnel' },
      { s: 13150, name: 'Bàlitx valley', note: 'Olive terraces all the way down to the sea' },
      { s: 15676, name: 'Mirador de ses Barques', note: 'Port de Sóller, straight below you' },
      { s: 17742, name: 'Fornalutx', note: 'The stone village is across the valley' },
      { s: 19652, name: 'Sa Capelleta', note: 'A small chapel among the orange groves' },
      { s: 22414, name: 'Sóller', note: 'The town is up the valley; the road joins the tram here' },
      { s: 24650, name: 'Port de Sóller', note: 'The round harbour, with the tram along the beach' },
    ],
    towns: [{ s: 21560, name: 'Sóller', side: 1 }, { s: 22560, name: 'Sóller', side: -1 }, { s: 23640, name: 'Port de Sóller', side: 1 }],
    stones: [{ road: 'Ma-10', from: 860, first: 33, last: 54, cap: '#e0a526' }],
    rocks: [3300, 9300],
    signs: [
      { s: 90, dir: -1, rows: [['up', 'Lluc', 'Ma-10'], ['up', 'Pollença', 'Ma-10'], ['left', 'Sa Calobra', 'Ma-2141']] },
      { s: 260, dir: 1, rows: [['up', 'Sóller', 'Ma-10', 22414]] },
      { s: 4500, dir: 1, rows: [['up', 'Sóller', 'Ma-10', 22414], ['left', 'Embassament de Cúber']] },
      { s: 8300, dir: -1, rows: [['up', 'Lluc', 'Ma-10'], ['up', 'Sa Calobra']] },
      { s: 17520, dir: 1, rows: [['left', 'Fornalutx'], ['up', 'Sóller', 'Ma-10', 22414]] },
      { s: 22250, dir: 1, rows: [['up', 'Port de Sóller', 'Ma-11', 24650], ['left', 'Palma', 'Ma-11']] },
      { s: 22600, dir: -1, rows: [['left', 'Lluc', 'Ma-10'], ['left', 'Sa Calobra'], ['up', 'Palma', 'Ma-11']] },
    ],
    centre: [[0, 24000]],
    rail: [{ a: 22436, b: 24738, side: -1 }], // the tram runs beside the road
    tunnels: [{ a: 826, b: 1074 }, { a: 7746, b: 8146 }, { a: 14070, b: 14092 }],
  },
  deia: { // the coast road: Ma-10 from the roundabout in Sóller over Coll d'en Bleda, through Deià and past Son Marroig to Valldemossa
    file: 'road-deia.bin', placesFile: 'places-deia.json', streetFile: 'street-deia.json',
    climbs: [
      { id: 'bleda', name: 'Coll d’en Bleda', a: 400, b: 4728 },
      { id: 'bleda-west', name: 'Coll d’en Bleda', a: 7480, b: 4728, quiet: 1 },
      { id: 'can-costa', name: 'Can Costa', a: 11078, b: 17614 },
      { id: 'can-costa-south', name: 'Can Costa', a: 18964, b: 17614, quiet: 1 },
    ],
    places: [
      { s: 140, name: 'Tram crossing', note: 'The old tram from Sóller to its harbour crosses the road' },
      { s: 7480, name: 'Llucalcari', note: 'A handful of stone houses above the sea' },
      { s: 9760, name: 'Deià', note: 'The village of poets, up on its hill' },
      { s: 12180, name: 'Sa Pedrissa', note: 'The big pine and the old tower above the coast' },
      { s: 13434, name: 'Son Marroig', note: 'Look down at Sa Foradada, the rock with a hole through it' },
      { s: 15522, name: 'Miramar', note: 'The monastery Ramon Llull founded in 1276' },
      { s: 16816, name: 'Ermita de la Trinitat', note: 'A quiet hermitage in the oak woods' },
      { s: 17614, name: 'Can Costa', note: 'The top of the climb from Deià' },
      { s: 20086, name: 'Valldemossa', note: 'The Charterhouse where Chopin spent a winter' },
    ],
    towns: [{ s: 720, name: 'Sóller', side: -1 }, { s: 9020, name: 'Deià', side: 1 }, { s: 10380, name: 'Deià', side: -1 }, { s: 19560, name: 'Valldemossa', side: 1 }],
    stones: [{ road: 'Ma-10', from: 1450, first: 56, last: 73, cap: '#e0a526' }],
    signs: [
      { s: 470, dir: 1, rows: [['right', 'Deià', 'Ma-10', 9760], ['right', 'Valldemossa', 'Ma-10', 20086], ['up', 'Palma', 'Ma-11']] },
      { s: 660, dir: -1, rows: [['left', 'Port de Sóller', 'Ma-11'], ['left', 'Lluc', 'Ma-10'], ['right', 'Palma', 'Ma-11']] },
      { s: 10420, dir: 1, rows: [['up', 'Valldemossa', 'Ma-10', 20086]] },
      { s: 8960, dir: -1, rows: [['up', 'Sóller', 'Ma-10', 0]] },
      { s: 19100, dir: 1, rows: [['left', 'Valldemossa', 'Ma-1110', 20086], ['left', 'Palma', 'Ma-1110'], ['right', 'Andratx', 'Ma-10']] },
      { s: 19300, dir: -1, rows: [['right', 'Deià', 'Ma-10', 9760], ['right', 'Sóller', 'Ma-10', 0], ['up', 'Andratx', 'Ma-10']] },
    ],
    crossings: [140], // the tram
    centre: [[0, 19980]],
  },
  port: { file: 'road-port.bin' }, // the streets of Port de Pollença between the two
};
export const RIDES = [
  { id: 'pollenca-sa-calobra', name: 'Sa Calobra', ends: ['Port de Pollença', 'Sa Calobra'], parts: [['calobra', 1]], text: 'Over Coll de Femenia and past Lluc to the most famous climb on the island.' },
  { id: 'cap-de-formentor', name: 'Cap de Formentor', ends: ['Port de Pollença', 'Cap de Formentor'], parts: [['formentor', 1]], text: 'Up to the Colomer viewpoint, down to the beach and out to the lighthouse.' },
  { id: 'formentor-sa-calobra', name: 'Coast to coast', ends: ['Cap de Formentor', 'Sa Calobra'], parts: [['formentor', -1], ['port', 1], ['calobra', 1]], text: 'Lighthouse to harbour: both roads in one long ride.' },
  { id: 'puig-major', name: 'Puig Major', ends: ['Port de Sóller', 'Els Arcs'], parts: [['soller', -1], ['calobra', -1, 34900, 35100]], text: 'The longest climb on the island: 14 km from the harbour to the highest road, then down past the mountain lakes to the Sa Calobra turn.' },
  { id: 'pollenca-soller', name: 'Over the Tramuntana', ends: ['Port de Pollença', 'Port de Sóller'], parts: [['calobra', 1, 262, 35100], ['soller', 1]], text: 'The big mountain day: Femenia, Lluc and Puig Major, past the lakes and down to the harbour and its tram.' },
  { id: 'deia-valldemossa', name: 'Deià and Valldemossa', ends: ['Port de Sóller', 'Valldemossa'], parts: [['soller', -1, 22414, 24738], ['deia', 1]], text: 'The coast road high above the sea: Coll d’en Bleda, the hill village of Deià and the long climb of Can Costa past Son Marroig.' },
  { id: 'pollenca-valldemossa', name: 'The whole coast', ends: ['Port de Pollença', 'Valldemossa'], parts: [['calobra', 1, 262, 35100], ['soller', 1, 0, 22414], ['deia', 1]], text: 'The Ma-10 from end to end of the high mountains: Femenia, Lluc, Puig Major, Deià and Can Costa in one day.' },
  { id: 'bay-of-alcudia', name: 'The bay and the plain', ends: ['Port de Pollença', 'Port de Pollença'], loop: ['By Alcúdia first', 'By Sa Pobla first'], parts: [['bay', 1]], text: 'The flat ride: along the bay to Can Picafort, then home past the windmills and potato fields of Muro and Sa Pobla.' },
  { id: 'petra-sineu', name: 'Petra and Sineu', ends: ['Port de Pollença', 'Port de Pollença'], loop: ['By Alcúdia first', 'By Sa Pobla first'], parts: [['bay', 1, 0, 21754], ['pla', 1], ['bay', 1, 31728, 57620]], text: 'The long flat ride: out to the coffee stop in Petra, through the old market town of Sineu, and home by Llubí and Muro.' },
  { id: 'inca-batalla', name: 'Coll de sa Batalla', ends: ['Inca', 'Coll de sa Batalla'], parts: [['inca', -1]], text: 'The classic climb from Inca: through Selva and Caimari, then 8 km of steady hairpins to the Repsol garage.' },
  // the road home from Pollença is the road out, so it is only drawn once
  { id: 'lluc-caimari', name: 'Lluc and Caimari', ends: ['Port de Pollença', 'Port de Pollença'], loop: ['By Lluc first', 'By Campanet first'], parts: [['calobra', 1, 262, 26452], ['inca', 1, 0, 8526], ['campanet', 1], ['bay', 1, 45742, 57620]], again: [['bay', 51980, 57620]], files: '-caimari.json', text: 'Over Coll de Femenia to the garage, down the hairpins to Caimari, and home on the old lane past Campanet.' },
  ...BROUGHTON.RIDES,
];
