// Where the sun is, and what the time of year is, over a place. No 3D code here, so Today can ask it too.
const RAD = Math.PI / 180, DAY = 864e5;
// where the sun is: degrees above the horizon and clockwise from north
export function sunAt(ms, lat, lon) {
  const d = ms / DAY + 2440587.5 - 2451545, g = (357.529 + .98560028 * d) * RAD, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const h = (((18.697374558 + 24.06570982441908 * d) * 15 + lon) * RAD - ra), f = lat * RAD, el = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)), az = Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(h)); return { el: el / RAD, az: (az / RAD + 360) % 360 };
}
// which it is on a day in England: Christmas from 1 December to the end of the first weekend in January, Halloween from two weeks before to the day after
export function festival(ms) {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms)).split('-').map(Number);
  if (m === 12) return 'christmas'; if (m === 1) { const sat = 1 + (6 - new Date(Date.UTC(y, 0, 1)).getUTCDay() + 7) % 7; return d <= sat + 1 ? 'christmas' : ''; } return m === 10 && d > 16 || m === 11 && d === 1 ? 'halloween' : '';
}
