// What is along the road, in metres from Port de Pollença. Shared by the page and the 3D scene.
export const ROUTE = {
  id: 'pollenca-sa-calobra', name: 'Port de Pollença to Sa Calobra', back: 'Sa Calobra to Port de Pollença', place: 'Mallorca', length: 47890,
  ends: ['Port de Pollença', 'Sa Calobra'],
};
// a: foot of the climb, b: top. b > a is climbed riding towards Sa Calobra, b < a riding towards Port de Pollença.
export const CLIMBS = [
  { id: 'femenia', name: 'Coll de Femenia', a: 12000, b: 20270 },
  { id: 'batalla', name: 'Coll de sa Batalla', a: 24930, b: 26480 },
  { id: 'escorca', name: 'Escorca climb', a: 26480, b: 28730 },
  { id: 'reis', name: 'Coll dels Reis', a: 35160, b: 37750 },
  { id: 'calobra', name: 'Sa Calobra', a: 47250, b: 37750 },
  { id: 'escorca-back', name: 'Escorca climb', a: 34430, b: 28730 },
  { id: 'pixarells', name: 'Pixarells', a: 24930, b: 23280 },
];
export const PLACES = [
  { s: 0, name: 'Port de Pollença', note: 'The seafront' },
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
  { s: 47800, name: 'Sa Calobra', note: 'The harbour' },
];
// place-name boards at the edge of each town: where, and which side the town lies on (+1 further along the route)
export const TOWNS = [{ s: 1500, name: 'Port de Pollença', side: -1 }, { s: 4950, name: 'Pollença', side: 1 }, { s: 7450, name: 'Pollença', side: -1 }, { s: 31050, name: 'Escorca', side: 1 }, { s: 47200, name: 'Sa Calobra', side: 1 }];
