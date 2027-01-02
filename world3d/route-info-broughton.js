// The roads and rides around Broughton, North Lincolnshire: Sunday club rides of the Broughton Wheelers, laid onto the
// real roads. Every ride starts and finishes at the Co-op by the Dog and Rat. Same shape as route-info.js.
// again: where a road is ridden a second time on the way home, so that it is only built once.
export const PLACES = {
  broughton: {
    name: 'Broughton', land: 'land-broughton/', leaves: 'land-broughton/leaf', utm: [662000, 5935000], zone: 30, kit: 'club', live: [53.565, -.548], left: true, river: true, walls: false, goats: false, margin: 14, minis: [[-138.8, -2988.1, 1.25]],
    lead: 'Broughton Wheelers club rides on the real roads round Broughton and Brigg. Pick a ride, and your trainer follows every slope.',
    map: { file: 'data/map-broughton.webp', x: -31667, z: -17498, size: 59792, w: 1080, h: 667, names: [['Broughton', -300, -2700, 'start'], ['Brigg', 4275, -1609, 'end'], ['Scunthorpe', -6785, -5241, 'start'], ['Kirton in Lindsey', -2398, 6972, 'start'], ['Humber', 3200, -14300, 'mid']] },
    modules: { plants: () => import('./plants-britain.js'), signs: () => import('./signs-britain.js'), places: () => import('./places-britain.js'), ground: () => import('./ground-britain.js'), road: () => import('./road-britain.js'), group: () => import('./group.js'), tandem: () => import('./tandem.js'), circuit: () => import('./crit.js'), daylight: () => Promise.all([import('./daylight.js'), import('./weather.js')]) },
  },
};
// the motor circuit on the old airfield at Blyton, half an hour from Broughton. Its own land, as it lies outside the club rides'
PLACES.blyton = {
  ...PLACES.broughton, id: 'blyton', name: 'Blyton Park', land: 'land-blyton/', live: [53.46, -.69], river: false, minis: [], town: false,
  lead: 'Laps of the motor circuit on the old airfield at Blyton, on your own or in a race. It is flat, wide and fast.',
  map: { file: 'data/map-blyton.webp', x: -12307, z: 7169, size: 6971, w: 1080, h: 667, names: [['Blyton', -10600, 11170, 'end'], ['Northorpe', -6240, 8620, 'end']] },
};
// Silverstone, where the Grand Prix is held, on its own land two hours to the south
PLACES.silverstone = {
  ...PLACES.broughton, id: 'silverstone', name: 'Silverstone', land: 'land-silverstone/', utm: [636000, 5771000], live: [52.072, -1.016], river: false, minis: [], town: false,
  lead: 'The Grand Prix circuit in Northamptonshire. Ride the full Formula 1 lap in your own time, or race the shorter National circuit.',
  map: { file: 'data/map-silverstone.webp', x: -2753, z: -1479, size: 5379, w: 1080, h: 667, names: [] },
};
const HOME = 'The Co-op by the Dog and Rat';
export const LINES = {
  villages: {
    file: 'road-villages.bin', streetFile: 'street-villages.json', placesFile: 'places-villages.json', again: [[0, 37], [40608, 40658]],
    rounds: [[6620, 12.9, 'lawn', 3867.8, -1834.4], [7342, 13.3, 'lawn', 4522.3, -1603.7]], // roundabouts: where, radius of the lane, what is in the middle, and the middle itself
    climbs: [
      { id: 'ermine-n', name: 'Ermine Street to Broughton', sign: 'Ermine Street', a: 35972, b: 40073 },
      { id: 'horkstow-back', name: 'Horkstow bank', a: 24122, b: 19672 },
      { id: 'wressle-back', name: 'Broughton bank', a: 2024, b: 174 },
    ],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 374, name: 'St Mary’s, Broughton', note: 'The Saxon tower with the round stair', photo: 65 }, { s: 1810, name: 'Wressle' }, { s: 4204, name: 'Castlethorpe' },
      { s: 6424, name: 'Brigg', note: 'Over the old River Ancholme' }, { s: 9272, name: 'Wrawby', note: 'The post mill is up on the left' }, { s: 11092, name: 'Elsham crossing' }, { s: 15018, name: 'Worlaby', note: 'The low villages, under the edge of the Wolds' },
      { s: 17258, name: 'Bonby' }, { s: 18992, name: 'Saxby All Saints' }, { s: 20900, name: 'Horkstow' }, { s: 23532, name: 'South Ferriby', note: 'The Humber opens up ahead' }, { s: 24792, name: 'Ferriby Sluice', note: 'Where the Ancholme meets the Humber' },
      { s: 34390, name: 'Appleby' }, { s: 40644, name: 'Broughton', note: HOME },
    ],
  },
  cliff: {
    file: 'road-cliff.bin', streetFile: 'street-cliff.json', placesFile: 'places-cliff.json', again: [[0, 37], [42023, 45604]],
    rounds: [[10276, 9.9, 'lawn', 1342.1, 6232.8]],
    climbs: [
      { id: 'hollowgate', name: 'Up to the Cliff', a: 15312, b: 22112 }, { id: 'cleatham', name: 'Cleatham to Manton', sign: 'Cleatham', a: 33013, b: 36913 },
      { id: 'spa-hill', name: 'Spa Hill', a: 33013, b: 31712 }, { id: 'hollowgate-back', name: 'Hollowgate Hill', a: 24662, b: 22112 },
    ],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 3822, name: 'Scawby', note: 'The Sutton Arms' }, { s: 4614, name: 'Sturton' }, { s: 7016, name: 'Hibaldstow' }, { s: 9680, name: 'Redbourne' }, { s: 13784, name: 'Waddingham', note: 'The Marquis of Granby' }, { s: 15476, name: 'Snitterby' },
      { s: 17412, name: 'Atterby' }, { s: 22112, name: 'The Cliff', note: 'The top of the Lincoln Edge, looking over the Trent valley' }, { s: 23286, name: 'Willoughton' }, { s: 24838, name: 'Blyborough' }, { s: 26626, name: 'Grayingham' }, { s: 31891, name: 'Kirton in Lindsey', note: 'The market place, then down Spa Hill' },
      { s: 34675, name: 'Cleatham' }, { s: 36571, name: 'Manton' }, { s: 39567, name: 'Greetwell' }, { s: 41813, name: 'Scawby' }, { s: 45590, name: 'Broughton', note: HOME },
    ],
  },
  kelseys: {
    file: 'road-kelseys.bin', streetFile: 'street-kelseys.json', placesFile: 'places-kelseys.json', again: [[0, 37], [39675, 44166]],
    rounds: [[12554, 9.9, 'lawn', 1342.1, 6232.8]],
    climbs: [{ id: 'nkelsey', name: 'North Kelsey to Howsham', sign: 'Howsham', a: 28911, b: 30009 }, { id: 'howsham-back', name: 'Howsham', a: 31209, b: 30009 }],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 3446, name: 'Castlethorpe' }, { s: 4822, name: 'Scawby Brook' }, { s: 9296, name: 'Hibaldstow' }, { s: 11960, name: 'Redbourne' }, { s: 16156, name: 'Waddingham' }, { s: 20055, name: 'Brandy Wharf', note: 'Over the Ancholme by the cider pub' },
      { s: 23505, name: 'South Kelsey' }, { s: 27351, name: 'North Kelsey', note: 'The Royal Oak' }, { s: 30305, name: 'Howsham' }, { s: 33401, name: 'Cadney' }, { s: 38409, name: 'Brigg', note: 'Through the market place' }, { s: 44152, name: 'Broughton', note: HOME },
    ],
  },
  trent: {
    file: 'road-trent.bin', streetFile: 'street-trent.json', placesFile: 'places-trent.json', again: [[0, 37], [55751, 55801]],
    rounds: [[27022, 18.9, 'lawn', -9699.0, -7290.3]],
    climbs: [
      { id: 'halton-hill', name: 'West Halton Hill', a: 41570, b: 42520 }, { id: 'stather', name: 'Flixborough to Burton Stather', sign: 'Burton Stather', a: 30072, b: 33772 }, { id: 'appleby-up', name: 'Ermine Street to Broughton', sign: 'Ermine Street', a: 51120, b: 55220 },
      { id: 'coleby-back', name: 'Coleby to Alkborough', sign: 'Alkborough', a: 41570, b: 35822 }, { id: 'greetwell-back', name: 'Greetwell', a: 9372, b: 6522 },
    ],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 3072, name: 'Scawby' }, { s: 6028, name: 'Greetwell' }, { s: 11610, name: 'Messingham', note: 'The Horn Inn' }, { s: 18416, name: 'East Butterwick', note: 'Along the bank of the Trent' }, { s: 21672, name: 'Burringham' }, { s: 24072, name: 'Gunness', note: 'The Keadby bridge is just off the road' },
      { s: 29848, name: 'Flixborough' }, { s: 32846, name: 'Burton upon Stather', note: 'High over the Trent' }, { s: 37772, name: 'Alkborough', note: 'Julian’s Bower, the turf maze, looks out over Trent Falls' }, { s: 40322, name: 'West Halton' }, { s: 44628, name: 'Winterton' }, { s: 49534, name: 'Appleby' }, { s: 55787, name: 'Broughton', note: HOME },
    ],
  },
  shaw: {
    file: 'road-shaw.bin', streetFile: 'street-shaw.json', placesFile: 'places-shaw.json', again: [[0, 37], [32446, 32866], [43152, 55134]],
    rounds: [[5862, 12.9, 'lawn', 3867.8, -1834.4], [6584, 13.3, 'lawn', 4522.3, -1603.7], [48548, 13.3, 'lawn', 4522.3, -1603.7], [49270, 12.9, 'lawn', 3867.8, -1834.4]],
    climbs: [
      { id: 'worlaby-hill', name: 'Worlaby Hill', sign: 'Worlaby', a: 14050, b: 15360 }, { id: 'broughton-home', name: 'Broughton bank', a: 53160, b: 54640 },
      { id: 'elsham-hill', name: 'Elsham Hill', sign: 'Elsham', a: 43050, b: 41440 }, { id: 'broughton-back', name: 'Broughton bank', a: 1980, b: 500 },
    ],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 1762, name: 'Wressle' }, { s: 3446, name: 'Castlethorpe' }, { s: 5666, name: 'Brigg', note: 'Over the old River Ancholme' }, { s: 8514, name: 'Wrawby', note: 'The post mill is up on the left' },
      { s: 14250, name: 'Worlaby', note: 'Off the low road here and straight up onto the Wolds' }, { s: 15380, name: 'The top of the Wolds' }, { s: 20082, name: 'Burnham' }, { s: 23300, name: 'Thornton Curtis' }, { s: 26946, name: 'Barrow upon Humber' },
      { s: 28890, name: 'Shawbriggs Farm Shop', note: 'The café stop. The ride keeps rolling' }, { s: 32790, name: 'Thornton Curtis' }, { s: 34972, name: 'Wootton' }, { s: 42604, name: 'Elsham', note: 'At the bottom of Elsham Hill' }, { s: 46620, name: 'Wrawby' }, { s: 49470, name: 'Brigg' }, { s: 53380, name: 'Wressle' }, { s: 55120, name: 'Broughton', note: HOME },
    ],
  },
  // a club ride that goes straight over at Caenby Corner: the Cliff ride's road to Atterby and home from Kirton, new road between
  glen: {
    file: 'road-glen.bin', streetFile: 'street-glen.json', placesFile: 'places-glen.json', again: [[0, 37], [46121, 49702]],
    rounds: [[10276, 9.9, 'lawn', 1342.1, 6232.8], [25260, 24.7, 'lawn', 1068.8, 16213.6], [28264, 12.9, 'lawn', -1829.3, 15680.8]],
    climbs: [{ id: 'hemswell-cliff', name: 'Glentham to the Cliff', sign: 'Hemswell Cliff', a: 22400, b: 28150 }, { id: 'greetwell-cliff', name: 'Greetwell to the Cliff', sign: 'Gainsthorpe', a: 46100, b: 41250 }],
    places: [
      { s: 0, name: 'Broughton', note: HOME }, { s: 3822, name: 'Scawby', note: 'The Sutton Arms' }, { s: 4614, name: 'Sturton' }, { s: 7016, name: 'Hibaldstow' }, { s: 9680, name: 'Redbourne' }, { s: 13784, name: 'Waddingham', note: 'The Marquis of Granby' }, { s: 15476, name: 'Snitterby' },
      { s: 17412, name: 'Atterby' }, { s: 18212, name: 'Bishop Norton' }, { s: 21476, name: 'Glentham', note: 'Right onto the A631' }, { s: 25260, name: 'Caenby Corner', note: 'Straight on at the roundabout. The old hotel is on the left, the petrol station on the right' },
      { s: 26950, name: 'Hemswell Cliff', note: 'The old RAF station, now full of antiques' }, { s: 28264, name: 'Middle Street', note: 'Right at the roundabout, along the top of the Lincoln Edge' }, { s: 37300, name: 'Kirton in Lindsey' }, { s: 39956, name: 'Gainsthorpe', note: 'A lost medieval village lies in the fields here' },
      { s: 43665, name: 'Greetwell' }, { s: 45911, name: 'Scawby' }, { s: 49688, name: 'Broughton', note: HOME },
    ],
  },
  // one lap of the town: it ends where it begins, on the finish line by the church
  crit: { file: 'road-crit.bin', streetFile: 'street-crit.json', placesFile: 'places-crit.json' },
  // the outer circuit of Blyton Park. Its metres run anticlockwise from the line; the crit is ridden the other way round
  blyton: {
    file: 'road-blyton.bin', streetFile: 'street-blyton.json', placesFile: 'places-blyton.json',
    places: [
      { s: 196, name: 'Jochen', note: 'The last corner. The line is just round it' }, { s: 236, name: 'The Ump' }, { s: 396, name: 'Lancaster', note: 'The long right at the north end' }, { s: 836, name: 'The Wiggler' }, { s: 1256, name: 'Bishops' },
      { s: 1480, name: 'Bunga Bunga', note: 'The tightest one, off the old runway' }, { s: 1746, name: 'Port Froid' }, { s: 2072, name: 'Ushers' }, { s: 2196, name: 'Twickers', note: 'Straight after the line' },
    ],
  },
  // Silverstone: the Grand Prix lap from the line in front of the Wing, and the National lap from the line on the old pit straight.
  // Both run clockwise and lie on exactly the same tarmac between Copse and Becketts and from the Wellington Straight to Copse
  gp: {
    file: 'road-gp.bin', streetFile: 'street-gp.json', placesFile: 'places-gp.json',
    places: [
      { s: 325, name: 'Abbey', note: 'Flat out from the start, past the Wing' }, { s: 565, name: 'Farm' }, { s: 825, name: 'Village', note: 'The first slow corner' }, { s: 980, name: 'The Loop', note: 'The slowest corner of the lap' }, { s: 1180, name: 'Aintree', note: 'Left onto the Wellington Straight' }, { s: 1850, name: 'Brooklands' }, { s: 2110, name: 'Luffield', note: 'The long right-hander, under the grandstands' }, { s: 2470, name: 'Woodcote', note: 'Onto the old pit straight' }, { s: 3010, name: 'Copse', note: 'One of the fastest corners in Formula 1' }, { s: 3530, name: 'Maggotts' }, { s: 3810, name: 'Becketts', note: 'Left, right, left' }, { s: 4120, name: 'Chapel', note: 'Onto the Hangar Straight' }, { s: 5000, name: 'Stowe' }, { s: 5440, name: 'Vale' }, { s: 5540, name: 'Club', note: 'The last corner. The line is just ahead' },
    ],
  },
  nat: {
    file: 'road-nat.bin', streetFile: 'street-nat.json', placesFile: 'places-nat.json',
    places: [
      { s: 256, name: 'Copse', note: 'The first corner after the line' }, { s: 776, name: 'Maggotts' }, { s: 890, name: 'Becketts', note: 'Sharp right, off the Grand Prix circuit' }, { s: 1140, name: 'Wellington Straight' }, { s: 1730, name: 'Brooklands' }, { s: 1990, name: 'Luffield', note: 'The long right-hander' }, { s: 2350, name: 'Woodcote', note: 'Then uphill to the finish' },
    ],
  },
};
const ends = ['Broughton', 'Broughton'], place = 'broughton', loop = ['As the club rides it', 'The other way round'];
export const RIDES = [
  { id: 'low-villages', name: 'The low villages', place, loop, ends, parts: [['villages', 1]], text: 'Brigg, then along under the Wolds through Worlaby, Bonby and Horkstow to the Humber, and home up Ermine Street.' },
  { id: 'cliff-villages', name: 'The Cliff', place, loop, ends, parts: [['cliff', 1]], text: 'South to Waddingham, up onto the Lincoln Edge and back through the villages below it to Kirton in Lindsey.' },
  { id: 'kelseys', name: 'Brandy Wharf and the Kelseys', place, loop, ends, parts: [['kelseys', 1]], text: 'The flat one: over the Ancholme at Brandy Wharf, round the Kelseys and through Brigg market place.' },
  { id: 'trent-side', name: 'Trent side', place, loop, ends, parts: [['trent', 1]], text: 'Along the bank of the Trent, up to Burton Stather and Alkborough, and home through Winterton.' },
  { id: 'shawbriggs', name: 'Shawbriggs Farm Shop', place, loop, ends, parts: [['shaw', 1]], text: 'Over the Wolds from Worlaby to the farm shop between Barrow and Goxhill, and home through Thornton Curtis, Wootton and down Elsham Hill.' },
  { id: 'glentham', name: 'Glentham and Caenby Corner', place, loop, ends, parts: [['glen', 1]], text: 'South to Bishop Norton and Glentham, straight over at Caenby Corner and up to Hemswell Cliff, then the long straight of Middle Street along the top of the Cliff to Kirton and home.' },
  // circuit: laps without end, one way round. crit.js closes the roads for the race and brings the crowd
  { id: 'crit', name: 'Broughton crit', place, circuit: true, names: [['High Street', 330, -3075, 'end'], ['Town Hill', 560, -3560, 'end'], ['South View', 20, -3560, 'below'], ['Appleby Lane', -250, -3170, 'start'], ['St Mary’s', 156, -2965, 'below']], ends: ['the finish line', 'the finish line'], parts: [['crit', 1]], text: 'Laps of a closed circuit in the town, all left turns: up the High Street, down Town Hill, along South View and back by the Co-op, with the finish by the church. It never ends, so it fits a workout of any length.' },
  { id: 'blyton-crit', name: 'Blyton Park crit', place: 'blyton', circuit: true, track: true, names: [['Lancaster', -8740, 8875, 'start'], ['The Wiggler', -8920, 9262, 'start'], ['Bishops', -9105, 9636, 'start'], ['Bunga Bunga', -8925, 9775, 'end'], ['Port Froid', -8800, 9520, 'end'], ['Ushers', -8705, 9290, 'end'], ['Twickers', -8575, 9185, 'end']], ends: ['the finish line', 'the finish line'], parts: [['blyton', -1]], text: 'Laps of the outer circuit on the old airfield, clockwise as the crit goes: flat, wide and fast, with nine named corners from Twickers to Jochen. It never ends, so it fits a workout of any length.' },
  // race: false, a circuit for free riding and workouts only
  { id: 'silverstone', name: 'Silverstone Grand Prix', place: 'silverstone', circuit: true, track: 'grand', race: false, names: [['Abbey', -324, 180, 'end'], ['Village', 128, 1, 'end'], ['Brooklands', -162, -422, 'start'], ['Luffield', -470, -292, 'end'], ['Woodcote', -336, -640, 'end'], ['Copse', 311, -685, 'start'], ['Becketts', 471, 28, 'start'], ['Stowe', -126, 1132, 'below'], ['Club', -595, 750, 'end']], ends: ['the start line', 'the start line'], parts: [['gp', 1]], text: 'The full Formula 1 lap, eighteen corners from Abbey to Club: past the Wing, flat out through Copse, Maggotts and Becketts and down the Hangar Straight to Stowe. Ride it free or with a workout, for as many laps as you like.' },
  { id: 'silverstone-crit', name: 'Silverstone National crit', place: 'silverstone', circuit: true, track: 'grand', names: [['Brooklands', -162, -422, 'start'], ['Luffield', -470, -292, 'end'], ['Woodcote', -336, -640, 'end'], ['Copse', 311, -685, 'start'], ['Becketts', 471, 28, 'start']], ends: ['the finish line', 'the finish line'], parts: [['nat', 1]], text: 'Laps of the shorter National circuit: Copse, Maggotts, sharp right at Becketts, the Wellington Straight, then Brooklands, Luffield and Woodcote, with an uphill drag to the finish. It never ends, so it fits a workout of any length.' },
];
