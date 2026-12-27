import { Decoder } from './decode.js';
let d;
onmessage = async ({ data: m }) => {
  if (m.init) { d = new Decoder(...m.init); postMessage({ ready: 1 }); return; }
  try {
    const t = await d[m.kind](m.i, m.j), o = m.kind === 'far' ? Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.slice()])) : t; // far tiles are kept here too
    postMessage({ id: m.id, t: o }, Object.values(o).map(a => a.buffer));
  } catch (e) { postMessage({ id: m.id, error: String(e.message || e) }); }
};
