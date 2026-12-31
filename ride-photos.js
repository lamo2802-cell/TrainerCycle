// Ride photos on this device: keeps them (IndexedDB, the last ten rides), and shows them as a row of small pictures that open
// large, with a button to share or save. Nothing is uploaded. Strava has no way for an app to add a photo to an activity
// (its upload API takes the ride file only, checked December 2026), so the rider adds them there.
// A photo is { id, ride, at, name, blob }; ride is photoKey(user, when the ride began).

const RIDES = 10;
export const photoKey = (user, began) => user + '|' + new Date(began).getTime();

let opened = null;
const db = () => opened ||= new Promise((ok, no) => { const q = indexedDB.open('tc-ride-photos', 1); q.onupgradeneeded = () => q.result.createObjectStore('photos', { keyPath:'id' }).createIndex('ride', 'ride'); q.onsuccess = () => ok(q.result); q.onerror = () => { opened = null; no(q.error); }; });
const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('photos', mode), q = f(t.objectStore('photos')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };

export async function keepPhoto(p){
  await run('readwrite', s => s.put(p));
  // older rides make room, each rider's own
  const who = p.ride.slice(0, p.ride.lastIndexOf('|') + 1), all = [...new Set(await run('readonly', s => s.index('ride').getAllKeys()).then(ids => ids.map(id => id.slice(0, id.lastIndexOf('|')))))].filter(r => r.startsWith(who));
  for (const old of all.sort((a, b) => b.slice(who.length) - a.slice(who.length)).slice(RIDES)) await dropPhotos(old);
}
export const dropPhoto = id => run('readwrite', s => s.delete(id));
export const dropPhotos = ride => run('readwrite', s => { const q = s.index('ride').openKeyCursor(IDBKeyRange.only(ride)); q.onsuccess = () => { const c = q.result; if (c){ s.delete(c.primaryKey); c.continue(); } }; }).catch(() => {});
export const photosOf = ride => run('readonly', s => s.index('ride').getAll(ride)).then(l => l.sort((a, b) => a.at - b.at)).catch(() => []);

const CSS = `
.rp{ text-align:left; } .rp-h{ display:flex; align-items:center; justify-content:space-between; gap:12px; margin:0 0 8px; } .rp-h b{ font-size:15px; font-weight:600; }
.rp button{ width:auto; margin:0; font:inherit; color:inherit; cursor:pointer; } .rp-all{ min-height:44px; padding:0 14px; border-radius:10px; border:1px solid var(--line, #2A323D); background:var(--panel-2, #1D242D); font-weight:600; font-size:14px; }
.rp-row{ display:flex; gap:8px; overflow-x:auto; padding:2px 2px 8px; scroll-snap-type:x proximity; } .rp-row button{ flex:none; width:128px; aspect-ratio:4/5; padding:0; border:0; border-radius:10px; overflow:hidden; background:#1D242D; scroll-snap-align:start; } .rp-row img{ width:100%; height:100%; object-fit:cover; display:block; }
.rp-n{ font-size:13px; line-height:1.45; color:var(--text-dim, #8C97A6); margin:4px 0 0; }
.rp-row button:focus-visible,.rp-v button:focus-visible{ outline:2px solid var(--accent, #45D6C4); outline-offset:2px; }
.rp-v{ width:100vw; height:100vh; height:100dvh; max-width:none; max-height:none; margin:0; padding:max(12px, env(safe-area-inset-top, 0px)) 16px max(16px, env(safe-area-inset-bottom, 0px)); border:0; background:#0B0E12; color:#E7ECF2; box-sizing:border-box; }
.rp-v[open]{ display:flex; flex-direction:column; align-items:center; gap:14px; } .rp-v img{ flex:1; min-height:0; max-width:100%; object-fit:contain; border-radius:12px; }
.rp-b{ display:flex; gap:8px; width:100%; max-width:440px; } .rp-b button{ flex:1; width:auto; min-height:48px; margin:0; border-radius:10px; border:1px solid #2A323D; background:#1D242D; color:#E7ECF2; font:inherit; font-weight:600; cursor:pointer; } .rp-b .rp-go{ flex:2; background:#45D6C4; border-color:#45D6C4; color:#07211E; } .rp-b [data-to]{ flex:0 0 52px; font-size:20px; }`;

const fileOf = p => new File([p.blob], (p.name || 'ride').normalize('NFD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '-trainercycle.jpg', { type:'image/jpeg' });
// phones open their share sheet, which also has Save Image; elsewhere the pictures are downloaded
const canShare = files => { try { return matchMedia('(pointer:coarse)').matches && !!navigator.canShare && navigator.canShare({ files }); } catch(_){ return false; } };
async function send(photos){
  const files = photos.map(fileOf);
  if (canShare(files)){ try { await navigator.share({ files }); return; } catch(e){ if (e && e.name === 'AbortError') return; } }
  for (const f of files){ const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); await new Promise(r => setTimeout(r, 250)); }
}

function view(photos, urls, i){
  const v = document.createElement('dialog'), share = canShare([fileOf(photos[0])]); v.className = 'rp-v'; v.setAttribute('aria-label', 'Ride photo');
  v.innerHTML = '<img><div class="rp-b"><button type="button" data-to="-1" aria-label="Previous photo">‹</button><button type="button" class="rp-go">' + (share ? 'Share or save' : 'Save photo') + '</button><button type="button" data-shut>Close</button><button type="button" data-to="1" aria-label="Next photo">›</button></div>';
  const img = v.querySelector('img'), show = n => { i = (n + photos.length) % photos.length; img.src = urls[i]; img.alt = photos[i].name; }; show(i); if (photos.length < 2) v.querySelectorAll('[data-to]').forEach(b => { b.hidden = true; b.style.display = 'none'; });
  v.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.to) show(i + +b.dataset.to); else if (b.matches('.rp-go')) send([photos[i]]); else v.close(); });
  v.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'ArrowRight') show(i + 1); }); // the finish screen behind it also listens for keys
  let x0 = null; img.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive:true }); img.addEventListener('touchend', e => { const d = x0 == null ? 0 : e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 45) show(i + (d < 0 ? 1 : -1)); });
  v.addEventListener('close', () => v.remove()); document.body.append(v); v.showModal(); v.querySelector('.rp-go').focus();
}

// the row of small pictures, or null when there are none
export function photoRow(photos){
  if (!photos.length) return null; if (!document.getElementById('rpCss')){ const st = document.createElement('style'); st.id = 'rpCss'; st.textContent = CSS; document.head.append(st); }
  const el = document.createElement('div'), urls = photos.map(p => URL.createObjectURL(p.blob)), share = canShare(photos.map(fileOf)); el.className = 'rp'; el.innerHTML = '<div class="rp-h"><b>Ride photos</b>' + (photos.length > 1 ? '<button type="button" class="rp-all">' + (share ? 'Share all' : 'Save all') + '</button>' : '') + '</div><div class="rp-row"></div><p class="rp-n">Kept on this device only. To put one on Strava, save it, then edit the activity there and add it as a photo.</p>';
  photos.forEach((p, i) => { const b = document.createElement('button'), m = document.createElement('img'); b.type = 'button'; b.setAttribute('aria-label', 'Open photo: ' + p.name); m.src = urls[i]; m.alt = ''; b.append(m); b.addEventListener('click', () => view(photos, urls, i)); el.querySelector('.rp-row').append(b); });
  el.querySelector('.rp-all')?.addEventListener('click', () => send(photos)); return el;
}
