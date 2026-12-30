// Pick a strength session on the phone, and it plays on the TV.
//
// A TV open on Today, TrainerStrength or the gym display listens on the rider's own line (ride-remote.js):
//   tv?      {}                              the phone: is there a TV?
//   tv       { id, name, busy, left }        the TV. busy: a session is on; left: one that was cut off
//   play     { to, from, n, what }           the phone: play this. what: { id, plan, day, lighter, circuit, resume }
//   playing  { from, n }                     the TV got it, and is opening the session
// The TV then opens the player, which starts by itself. From there the phone is its remote (remote.html).
import { join } from './ride-remote.js?v=2';

const ASK = 4000, LOST = 10000, ANSWER = 5000;
const PLAY_KEY = 'tc_strength_play', LIVE_KEY = 'tc_strength_live';
const newId = () => Math.random().toString(36).slice(2, 10);

// The same test as isTv() in auth.js: TVs, and Amazon's Silk browser however it describes itself.
export function onTv(){
  let forced = null; try { forced = localStorage.getItem('tc_tv'); } catch(_){}
  if (forced === '1' || forced === '0') return forced === '1';
  return /AFT[A-Z0-9]|Silk\/|Android TV|GoogleTV|SMART-TV|SmartTV|Tizen|Web0S|webOS|BRAVIA|HbbTV|CrKey/i.test(navigator.userAgent);
}

// A session that was cut off on this TV, so the phone can ask what to do with it.
function unfinished(){
  try {
    const st = JSON.parse(localStorage.getItem(LIVE_KEY) || 'null');
    if (!st || st.v !== 1 || Date.now() - st.savedAt > 12*3600*1000) return null;
    const done = st.flat.slice(0, st.idx).filter(e => e.type === 'work').length;
    return done ? { id:st.workoutId, name:st.name || '', done, of:st.totalSets } : null;
  } catch(_){ return null; }
}

// ---- the TV ----
// What the TV listens for. send: how to answer; busy(): is a session on?
export function tvAnswers(send, busy = () => false){
  const id = newId(); let going = false;
  return {
    'tv?'(){ if (!document.hidden && !going) send('tv', { id, name:/AFT[A-Z0-9]|Silk\//i.test(navigator.userAgent) ? 'Fire TV' : 'TV', busy:busy(), left:unfinished() }); },
    play({ to, from, n, what }){
      if (to !== id || going || busy() || !what || typeof what.id !== 'string') return;
      try { sessionStorage.setItem(PLAY_KEY, JSON.stringify({ ...what, at:Date.now() })); } catch(_){ return; }
      going = true; send('playing', { from, n });
      const q = new URLSearchParams({ load:what.id }); if (what.plan && what.day != null){ q.set('plan', what.plan); q.set('day', what.day); }
      setTimeout(() => { location.href = 'trainerstrength.html?'+q; }, 250); // time for the answer to leave
    },
  };
}
export function waitForPhone(supabase, userId){
  const link = join(supabase, userId, tvAnswers((event, payload) => link.send(event, payload)));
}
// In the player: what the phone asked for, once. Null when the page was opened any other way.
export function takePlay(){
  try {
    const p = JSON.parse(sessionStorage.getItem(PLAY_KEY) || 'null'); sessionStorage.removeItem(PLAY_KEY);
    return p && Date.now() - p.at < 60000 ? p : null;
  } catch(_){ return null; }
}

// ---- the phone ----
// onChange(tv or null) whenever a TV comes, goes or gets busy
export function findTv(supabase, userId, onChange){
  const from = newId(); let tv = null, seen = 0, n = 0, wait = null;
  const link = join(supabase, userId, {
    tv(t){
      if (tv && t.id !== tv.id && !tv.busy && Date.now() - seen < ASK) return; // two TVs: stay with the first
      const changed = JSON.stringify(t) !== JSON.stringify(tv); tv = t; seen = Date.now(); if (changed) onChange(tv);
    },
    playing(p){ if (wait && p.from === from && p.n === wait.n) wait.done(true); },
  }, up => { if (up) ask(); });
  const ask = () => { if (document.hidden) return; if (tv && Date.now() - seen > LOST){ tv = null; onChange(null); } link.send('tv?', {}); };
  setInterval(ask, ASK); document.addEventListener('visibilitychange', () => { if (!document.hidden){ seen = Math.max(seen, Date.now() - ASK); ask(); } });
  return {
    get tv(){ return tv; },
    // true once the TV says it's opening the session
    play(what){
      if (!tv || wait || !link.send('play', { to:tv.id, from, n:++n, what })) return Promise.resolve(false);
      return new Promise(ok => { const t = setTimeout(() => wait.done(false), ANSWER); wait = { n, done(v){ clearTimeout(t); wait = null; ok(v); } }; });
    },
  };
}
