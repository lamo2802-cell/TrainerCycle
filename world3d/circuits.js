// What the crit race has to know about each circuit: what its parts are called and where it gets hard. No 3D code here, so
// that the race can run without a picture. Keys are ride ids (route-info-broughton.js); places are metres from the line.
//
// hard: only for a circuit without a climb: the stretches where the strong ones make it hurt instead, out of slow corners.
// where: names a spot. last: said with the bell. drive: somebody rides hard at the front. tips: after a race, by who won it.
// king, home: for the signs that the crowd holds up
export const CIRCUITS = {
  crit: {
    where: m => m < 620 || m >= 2260 ? 'on the High Street' : m < 800 ? 'on the way down Town Hill' : m < 1060 ? 'on the climb of Town Hill' : m < 1220 ? 'at the top of Town Hill' : m < 1720 ? 'on South View' : m < 1880 ? 'on the rise at the end of South View' : 'on Appleby Lane',
    king: 'TOWN HILL', home: 'BROUGHTON', last: 'Last time up Town Hill', drive: 'drives it up the climb',
    tips: { sprinter: 'Next time, make it hard on Town Hill before the finish.', climber: 'Be near the front at the foot of Town Hill.' },
  },
  'blyton-crit': {
    hard: [[430, 745], [1440, 1640]],
    where: m => m < 140 || m >= 2170 ? 'on the finish straight' : m < 235 ? 'between Jochen and The Ump' : m < 430 ? 'round Lancaster' : m < 750 ? 'on the straight to The Wiggler' : m < 830 ? 'at The Wiggler' : m < 1170 ? 'on the straight to Bishops' : m < 1240 ? 'at Bishops' : m < 1395 ? 'on the way to Bunga Bunga' : m < 1450 ? 'at Bunga Bunga' : m < 1625 ? 'out of Bunga Bunga' : m < 1730 ? 'at Port Froid' : m < 1995 ? 'on the old runway' : m < 2060 ? 'at Ushers' : 'at Twickers',
    king: 'TWICKERS', home: 'BLYTON', last: 'Twickers is the last corner, and the line is just after it', drive: 'winds it up out of the corner',
    tips: { sprinter: 'Next time, make it hard out of Bunga Bunga, well before the finish.', climber: 'Be near the front when it speeds up.' },
  },
};
export const circuit = id => CIRCUITS[id] || CIRCUITS.crit;
