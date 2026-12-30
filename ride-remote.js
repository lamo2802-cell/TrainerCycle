// A ride on one device, steered and read from another one signed in to the same account (remote.html).
//
// Both join one private Supabase Realtime channel, ride:<user id>, which only that rider may use (see
// supabase/migrations/2026-12-30-ride-remote.sql). Nothing is stored: the messages go straight from one device to the other.
//   hello  { peek }                        the phone, every few seconds: is there a ride?
//   state  { id, seq, ack, ... }           the ride, once a second while a phone listens (what is in it: rideState in world-page.js and live.html)
//   do     { id, n, act, arg }             the phone: a button. The next state says ack:n, so the phone knows it arrived
//   bye    { id, saved, kept, ride }       the ride is over; ride: where its summary is
// A strength session on a TV uses the same line (kind:'strength' in its state), and strength-tv.js adds tv?, tv, play and playing to it.
const HELLO = 5000, LISTENS = 16000, LOST = 7000, ANSWER = 4000;

export function join(supabase, userId, on, joined){
  let up = false; const ch = supabase.channel('ride:'+userId, { config:{ private:true, broadcast:{ self:false, ack:false } } });
  for (const [event, fn] of Object.entries(on)) ch.on('broadcast', { event }, m => { try { fn(m.payload || {}); } catch(e){ console.warn('remote', e); } });
  // without a connection a message is dropped, never kept for later: a button must not work long after it was pressed
  Promise.resolve(supabase.realtime?.setAuth?.()).catch(() => {}).then(() => ch.subscribe(s => { up = s === 'SUBSCRIBED'; joined?.(up); }));
  return { get up(){ return up; }, send(event, payload){ if (!up) return false; Promise.resolve(ch.send({ type:'broadcast', event, payload })).catch(() => {}); return true; }, leave(){ up = false; try { supabase.removeChannel(ch); } catch(_){} } };
}

// On the device with the ride. state(): what to show; acts: { name: arg => {} }, the buttons; onPhone(): a phone has just come along.
// state() may say null: nothing on right now. stay: keep the line open after end(), for the next one; more(send): other messages to listen for
export function shareRide(supabase, userId, { state, acts, onPhone, stay = false, more }){
  const newId = () => Math.random().toString(36).slice(2, 10); let id = newId(), seq = 0, ack = {}, until = 0, over = false;
  const tell = () => { const s = over ? null : state(); if (s) link.send('state', { ...s, id, seq:++seq, ack }); };
  const link = join(supabase, userId, {
    ...more?.((event, payload) => link.send(event, payload)),
    hello({ peek }){ if (over) return; if (!peek){ const was = until; until = Date.now() + LISTENS; if (Date.now() > was) onPhone?.(); } tell(); },
    do({ id:to, from, n, act, arg }){ if (over || to !== id || !(n > (ack[from] || 0)) || !Object.hasOwn(acts, act)) return; ack = { ...ack, [from]:n }; until = Date.now() + LISTENS; acts[act](arg); tell(); },
  }, up => { if (up) tell(); });
  const timer = setInterval(() => { if (Date.now() < until) tell(); }, 1000);
  return { get id(){ return id; }, tell, end(how = {}){ if (over) return; link.send('bye', { id, ...how }); if (stay){ id = newId(); seq = 0; ack = {}; return; } over = true; clearInterval(timer); setTimeout(() => link.leave(), 1500); } };
}

// On the phone. onState(state or null while there is no ride), onBye(how), onLink('on' | 'off')
export function followRide(supabase, userId, { onState, onBye, onLink }){
  const from = Math.random().toString(36).slice(2, 10); let cur = null, seen = 0, n = 0, gone = '', waits = [];
  const hello = () => { if (!document.hidden) link.send('hello', {}); };
  const link = join(supabase, userId, {
    state(s){
      if (!s.id || s.id === gone) return; const now = Date.now(); if (cur && s.id !== cur.id && now - seen < LOST && !(s.status === 'riding' && cur.status !== 'riding')) return; // two rides at once: stay with this one, unless only the other moves
      if (cur && s.id === cur.id && s.seq <= cur.seq) return; cur = s; seen = now; const a = s.ack?.[from] || 0; waits = waits.filter(w => { if (w.n > a) return true; clearTimeout(w.t); w.ok(true); return false; }); onState(s);
    },
    bye(b){ if (!cur || b.id !== cur.id) return; gone = b.id; cur = null; drop(true); onBye(b); },
  }, up => { onLink?.(up ? 'on' : 'off'); if (up) hello(); });
  const drop = (ok = false) => { for (const w of waits.splice(0)){ clearTimeout(w.t); w.ok(ok); } };
  const beat = setInterval(hello, HELLO), watch = setInterval(() => { if (cur && Date.now() - seen > LOST){ cur = null; drop(); onState(null); } }, 1000);
  const back = () => { if (!document.hidden) hello(); }; document.addEventListener('visibilitychange', back);
  return {
    // a button pressed: true once the ride says it did it, false when no answer came
    act(act, arg){ if (!cur || !link.send('do', { id:cur.id, from, n:++n, act, arg })) return Promise.resolve(false); const k = n; return new Promise(ok => { waits.push({ n:k, ok, t:setTimeout(() => { waits = waits.filter(w => w.n !== k); ok(false); }, ANSWER) }); }); },
    stop(){ clearInterval(beat); clearInterval(watch); document.removeEventListener('visibilitychange', back); drop(); link.leave(); },
  };
}

// Is there a ride on another device right now? Its state, or null after a few seconds without an answer
export function findRide(supabase, userId, ms = 5000){
  return new Promise(done => { let t = 0; const end = s => { clearTimeout(t); link.leave(); done(s); }; const link = join(supabase, userId, { state:end }, up => { if (up) link.send('hello', { peek:true }); }); t = setTimeout(() => end(null), ms); });
}

// Today: a line at the bottom that leads to the remote while a ride is on elsewhere. Looked for when the page opens and when you come back to it
export function offerRemote(supabase, userId){
  let busy = false, el = null;
  const look = async () => {
    if (busy || document.hidden || navigator.onLine === false) return; busy = true; const s = await findRide(supabase, userId); busy = false; if (!s){ el?.remove(); el = null; return; }
    if (!el){ el = document.createElement('a'); el.href = 'remote.html'; el.className = 'remote-offer'; el.innerHTML = '<style>.remote-offer{ position:fixed; z-index:60; left:12px; right:12px; bottom:calc(18px + env(safe-area-inset-bottom, 0px)); max-width:460px; margin:0 auto; display:flex; align-items:center; gap:12px; padding:12px 14px 12px 16px; border-radius:14px; background:#1D242D; border:1px solid #45D6C4; box-shadow:0 10px 30px rgba(0,0,0,.45); color:#E7ECF2; text-decoration:none; } .remote-offer div{ flex:1; min-width:0; } .remote-offer b,.remote-offer small{ display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .remote-offer b{ font-size:15px; } .remote-offer small{ font-size:12.5px; color:#8C97A6; } .remote-offer span{ background:#45D6C4; color:#0B0E12; font-weight:700; font-size:14px; padding:9px 14px; border-radius:9px; } @media (max-width:759px){ .remote-offer{ bottom:calc(92px + env(safe-area-inset-bottom, 0px)); } }</style><div><b></b><small></small></div><span>Remote</span>'; document.body.append(el); }
    el.querySelector('b').textContent = s.kind === 'strength' ? 'Strength session on your TV' : 'You\'re riding on another device'; el.querySelector('small').textContent = s.title || '';
  };
  look(); document.addEventListener('visibilitychange', look);
}
