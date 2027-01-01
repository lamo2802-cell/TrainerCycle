// The weather over a place right now, from the Norwegian Meteorological Institute (api.met.no, CC BY 4.0). Asked for one
// fixed point, the village, never for where the rider is, and not again before the answer has run out.
const KINDS = { // cover: how much of the sky is cloud; rain: 0 to 1; fog: 0 to 1; snow: whether it falls as snow
  clear: { cover: .12, rain: 0, fog: 0, snow: 0, text: 'clear' }, fair: { cover: .42, rain: 0, fog: 0, snow: 0, text: 'some cloud' }, cloudy: { cover: 1, rain: 0, fog: 0, snow: 0, text: 'cloudy' }, rain: { cover: 1, rain: .55, fog: 0, snow: 0, text: 'rain' }, fog: { cover: .9, rain: 0, fog: .85, snow: 0, text: 'fog' },
  frost: { cover: .12, rain: 0, fog: 0, snow: 0, temp: -3, text: 'frost' }, snow: { cover: 1, rain: .6, fog: 0, snow: 1, temp: -1, text: 'snow' },
};
const read = j => {
  const T = j.properties.timeseries, now = Date.now(); let t = T[0]; for (const q of T) if (Date.parse(q.time) <= now + 18e5) t = q; const d = t.data.instant.details, h = t.data.next_1_hours || t.data.next_6_hours || {}, code = h.summary?.symbol_code || '', mm = h.details?.precipitation_amount || 0, fog = Math.max(/^fog/.test(code) ? .8 : 0, Math.min(1, (d.fog_area_fraction || 0) / 100));
  const rain = mm > 0 || /rain|sleet|snow/.test(code) ? Math.min(1, .22 + Math.sqrt(mm) * .4) : 0, snow = /snow/.test(code) ? 1 : 0, cover = Math.max((d.cloud_area_fraction ?? 40) / 100, rain ? .85 : 0); return { cover, rain, fog, snow, temp: d.air_temperature, text: fog ? 'fog' : snow ? 'snow' : rain ? mm > 2 ? 'heavy rain' : 'rain' : cover > .8 ? 'cloudy' : cover > .3 ? 'some cloud' : 'clear' };
};
const KEY = 'tcw-weather';
export class Weather {
  constructor(at, pick) { this.at = at; this.pick = KINDS[pick] ? pick : ''; this.now = { ...(KINDS[pick] || KINDS.fair) }; this.till = 0; }
  static async load(at, pick) { const w = new Weather(at, pick); if (!w.pick) await Promise.race([w.ask(), new Promise(r => setTimeout(r, 2500))]); return w; }
  fresh() { if (!this.pick && !this.busy && Date.now() > this.till) this.ask(); }
  async ask() {
    this.busy = true; try { const id = this.at.join(); let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* no storage */ } if (!s || s.id !== id || Date.now() > s.till) { const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${this.at[0]}&lon=${this.at[1]}`); if (!r.ok) throw new Error(r.status); const j = await r.json(); j.properties.timeseries.length = Math.min(14, j.properties.timeseries.length); s = { id, till: Math.max(Date.now() + 18e5, Date.parse(r.headers.get('expires')) || 0), j }; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* no room */ } }
      this.now = read(s.j); this.till = s.till; this.real = true; } catch (_) { this.till = Date.now() + 6e5; } this.busy = false; // no answer: some cloud, and another try later
  }
}
