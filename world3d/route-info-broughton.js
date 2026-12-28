// The roads and rides around Broughton, North Lincolnshire: Sunday club rides of the Broughton Wheelers, laid onto the
// real roads. Every ride starts and finishes at the Co-op by the Dog and Rat. Same shape as route-info.js.
// again: where a road is ridden a second time on the way home, so that it is only built once.
export const PLACES = {
  broughton: {
    name: 'Broughton', land: 'land-broughton/', utm: [662000, 5935000], zone: 30, kit: 'club', left: true, river: true, walls: false, goats: false,
    lead: 'Broughton Wheelers club rides on the real roads round Broughton and Brigg. Pick a ride, and your trainer follows every slope.',
    map: { file: 'data/map-broughton.webp', x: -31667, z: -17498, size: 59792, w: 1080, h: 667, names: [['Broughton', -300, -2700, 'start'], ['Brigg', 4275, -1609, 'end'], ['Scunthorpe', -6785, -5241, 'start'], ['Kirton in Lindsey', -2398, 6972, 'start'], ['Humber', 3200, -14300, 'mid']] },
    modules: { plants: () => import('./plants-britain.js'), signs: () => import('./signs-britain.js'), places: () => import('./places-britain.js'), ground: () => import('./ground-britain.js'), road: () => import('./road-britain.js'), group: () => import('./group.js') },
  },
};
const HOME = 'The Co-op by the Dog and Rat';
export const LINES = {
  villages: {
    file: 'road-villages.bin', streetFile: 'street-villages.json', placesFile: 'places-villages.json',
    climbs: [
      { id: 'ermine-n', name: 'Ermine Street to Broughton', sign: 'Ermine Street', a: 35900, b: 40000 },
      { id: 'horkstow-back', name: 'Horkstow bank', a: 24050, b: 19600 },
      { id: 'wressle-back', name: 'Broughton bank', a: 1950, b: 100 },
    ],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 300, name: 'St Mary’s, Broughton', note: 'The Saxon tower with the round stair' }, { s: 1736, name: 'Wressle' }, { s: 4130, name: 'Castlethorpe' },
      { s: 6350, name: 'Brigg', note: 'Over the old River Ancholme' }, { s: 9200, name: 'Wrawby', note: 'The post mill is up on the left' }, { s: 11020, name: 'Elsham crossing' }, { s: 14946, name: 'Worlaby', note: 'The low villages, under the edge of the Wolds' },
      { s: 17186, name: 'Bonby' }, { s: 18920, name: 'Saxby All Saints' }, { s: 20828, name: 'Horkstow' }, { s: 23460, name: 'South Ferriby', note: 'The Humber opens up ahead' }, { s: 24720, name: 'Ferriby Sluice', note: 'Where the Ancholme meets the Humber' },
      { s: 34318, name: 'Appleby' }, { s: 40500, name: 'Broughton', note: HOME },
    ],
  },
  cliff: {
    file: 'road-cliff.bin', streetFile: 'street-cliff.json', placesFile: 'places-cliff.json', again: [[41916, 45366]],
    climbs: [
      { id: 'hollowgate', name: 'Up to the Cliff', a: 15200, b: 22000 }, { id: 'cleatham', name: 'Cleatham to Manton', sign: 'Cleatham', a: 32900, b: 36800 },
      { id: 'spa-hill', name: 'Spa Hill', a: 32900, b: 31600 }, { id: 'hollowgate-back', name: 'Hollowgate Hill', a: 24550, b: 22000 },
    ],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 3708, name: 'Scawby', note: 'The Sutton Arms' }, { s: 4500, name: 'Sturton' }, { s: 6904, name: 'Hibaldstow' }, { s: 9568, name: 'Redbourne' }, { s: 13672, name: 'Waddingham', note: 'The Marquis of Granby' }, { s: 15364, name: 'Snitterby' },
      { s: 17300, name: 'Atterby' }, { s: 22000, name: 'The Cliff', note: 'The top of the Lincoln Edge, looking over the Trent valley' }, { s: 23174, name: 'Willoughton' }, { s: 24726, name: 'Blyborough' }, { s: 26514, name: 'Grayingham' }, { s: 31778, name: 'Kirton in Lindsey', note: 'The market place, then down Spa Hill' },
      { s: 34562, name: 'Cleatham' }, { s: 36458, name: 'Manton' }, { s: 39454, name: 'Greetwell' }, { s: 41700, name: 'Scawby' }, { s: 45400, name: 'Broughton', note: HOME },
    ],
  },
  kelseys: {
    file: 'road-kelseys.bin', streetFile: 'street-kelseys.json', placesFile: 'places-kelseys.json', again: [[39422, 43634]],
    climbs: [{ id: 'nkelsey', name: 'North Kelsey to Howsham', sign: 'Howsham', a: 28650, b: 29750 }, { id: 'howsham-back', name: 'Howsham', a: 30950, b: 29750 }],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 3186, name: 'Castlethorpe' }, { s: 4562, name: 'Scawby Brook' }, { s: 9036, name: 'Hibaldstow' }, { s: 11700, name: 'Redbourne' }, { s: 15896, name: 'Waddingham' }, { s: 19794, name: 'Brandy Wharf', note: 'Over the Ancholme by the cider pub' },
      { s: 23244, name: 'South Kelsey' }, { s: 27090, name: 'North Kelsey', note: 'The Royal Oak' }, { s: 30046, name: 'Howsham' }, { s: 33142, name: 'Cadney' }, { s: 38150, name: 'Brigg', note: 'Through the market place' }, { s: 43800, name: 'Broughton', note: HOME },
    ],
  },
  trent: {
    file: 'road-trent.bin', streetFile: 'street-trent.json', placesFile: 'places-trent.json',
    climbs: [
      { id: 'halton-hill', name: 'West Halton Hill', a: 41500, b: 42450 }, { id: 'stather', name: 'Flixborough to Burton Stather', sign: 'Burton Stather', a: 30000, b: 33700 }, { id: 'appleby-up', name: 'Ermine Street to Broughton', sign: 'Ermine Street', a: 51050, b: 55150 },
      { id: 'coleby-back', name: 'Coleby to Alkborough', sign: 'Alkborough', a: 41500, b: 35750 }, { id: 'greetwell-back', name: 'Greetwell', a: 9300, b: 6450 },
    ],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 3000, name: 'Scawby' }, { s: 5956, name: 'Greetwell' }, { s: 11538, name: 'Messingham', note: 'The Horn Inn' }, { s: 18344, name: 'East Butterwick', note: 'Along the bank of the Trent' }, { s: 21600, name: 'Burringham' }, { s: 24000, name: 'Gunness', note: 'The Keadby bridge is just off the road' },
      { s: 29776, name: 'Flixborough' }, { s: 32774, name: 'Burton upon Stather', note: 'High over the Trent' }, { s: 37700, name: 'Alkborough', note: 'Julian’s Bower, the turf maze, looks out over Trent Falls' }, { s: 40252, name: 'West Halton' }, { s: 44558, name: 'Winterton' }, { s: 49464, name: 'Appleby' }, { s: 55650, name: 'Broughton', note: HOME },
    ],
  },
};
const ends = ['Broughton', 'Broughton'], place = 'broughton', loop = ['As the club rides it', 'The other way round'];
export const RIDES = [
  { id: 'low-villages', name: 'The low villages', place, loop, ends, parts: [['villages', 1]], text: 'Brigg, then along under the Wolds through Worlaby, Bonby and Horkstow to the Humber, and home up Ermine Street.' },
  { id: 'cliff-villages', name: 'The Cliff', place, loop, ends, parts: [['cliff', 1]], text: 'South to Waddingham, up onto the Lincoln Edge and back through the villages below it to Kirton in Lindsey.' },
  { id: 'kelseys', name: 'Brandy Wharf and the Kelseys', place, loop, ends, parts: [['kelseys', 1]], text: 'The flat one: over the Ancholme at Brandy Wharf, round the Kelseys and through Brigg market place.' },
  { id: 'trent-side', name: 'Trent side', place, loop, ends, parts: [['trent', 1]], text: 'Along the bank of the Trent, up to Burton Stather and Alkborough, and home through Winterton.' },
];
