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
    hard: [[300, 560], [1545, 1860]],
    where: m => m < 95 || m >= 2175 ? 'on the finish straight' : m < 175 ? 'at Twickers' : m < 310 ? 'at Ushers' : m < 555 ? 'on the old runway' : m < 665 ? 'at Port Froid' : m < 810 ? 'on the way to Bunga Bunga' : m < 905 ? 'at Bunga Bunga' : m < 1035 ? 'out of Bunga Bunga' : m < 1110 ? 'at Bishops' : m < 1450 ? 'on the straight to The Wiggler' : m < 1550 ? 'at The Wiggler' : m < 1895 ? 'on the straight to Lancaster' : m < 2035 ? 'round Lancaster' : m < 2095 ? 'at The Ump' : 'at Jochen',
    king: 'JOCHEN', home: 'BLYTON', last: 'Jochen is the last corner, and the line is just after it', drive: 'winds it up out of the corner',
    tips: { sprinter: 'Next time, make it hard out of The Wiggler, well before the finish.', climber: 'Be near the front when it speeds up.' },
  },
  'silverstone-crit': {
    hard: [[1060, 1420], [1900, 2300]],
    where: m => m < 190 || m >= 2450 ? 'on the finish straight' : m < 380 ? 'at Copse' : m < 770 ? 'on the way to Maggotts' : m < 900 ? 'at Maggotts' : m < 1090 ? 'at Becketts' : m < 1700 ? 'on the Wellington Straight' : m < 1880 ? 'at Brooklands' : m < 2160 ? 'round Luffield' : 'at Woodcote',
    king: 'LUFFIELD', home: 'SILVERSTONE', last: 'Out of Woodcote it goes uphill to the line', drive: 'winds it up out of the corner',
    tips: { sprinter: 'Next time, make it hard out of Luffield, well before the finish.', climber: 'Be near the front when the road goes up after Woodcote.' },
  },
};
export const circuit = id => CIRCUITS[id] || CIRCUITS.crit;
