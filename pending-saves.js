// Finished sessions that haven't reached the server yet. A strength session is put here before the first
// attempt to save it and taken out once it's in the rider's history, so a dropped connection, a closed
// tab or a locked phone can't lose it. A ride comes here if saving it failed (while riding, Live Ride
// keeps its own copy, tc_unsaved_ride_...). Today, TrainerStrength and Live Ride send anything waiting
// when they open and when the connection comes back.
const keyFor = userId => 'tc_unsaved_sessions_' + userId;

export function pendingSessions(userId){
  try { const l = JSON.parse(localStorage.getItem(keyFor(userId)) || '[]'); return Array.isArray(l) ? l : []; } catch(_){ return []; }
}
function store(userId, list){
  try { if (list.length) localStorage.setItem(keyFor(userId), JSON.stringify(list)); else localStorage.removeItem(keyFor(userId)); return true; } catch(_){ return false; }
}
// record: the completed_rides row. sets: its strength_sets rows, or [] for a ride. True if the copy is on the device.
export function keepSession(userId, record, sets){
  return store(userId, pendingSessions(userId).filter(p => p.record.id !== record.id).concat({ record, sets }));
}

// Safe to repeat: a session that did arrive, but whose answer was lost, isn't saved twice.
async function send(supabase, { record, sets }){
  const { error } = await supabase.from('completed_rides').insert(record);
  const again = !!error && error.code === '23505';
  if (error && !again) throw error;
  if (!sets.length) return;
  const { data, error: readError } = await supabase.from('strength_sets').select('set_no').eq('session_id', record.id).limit(1);
  if (readError) throw readError;
  if (data && data.length) return;
  const { error: setsError } = await supabase.from('strength_sets').insert(sets);
  if (setsError) throw setsError;
}

let busy = Promise.resolve();
// Sends everything waiting. Resolves with { saved:[record], left:[{record,sets}], error }.
export function sendPending(supabase, userId){
  const run = async () => {
    const saved = []; let error = null;
    for (const p of pendingSessions(userId)){
      try {
        await send(supabase, p);
        saved.push(p.record);
        store(userId, pendingSessions(userId).filter(x => x.record.id !== p.record.id));
      } catch(e){ error = e; }
    }
    return { saved, left: pendingSessions(userId), error };
  };
  return (busy = busy.then(run, run));
}

// Send now if anything is waiting, and again whenever the connection comes back.
export function sendWhenOnline(supabase, userId, onSaved){
  const go = async () => {
    if (!pendingSessions(userId).length) return;
    const { saved } = await sendPending(supabase, userId);
    if (saved.length && onSaved) onSaved(saved);
  };
  window.addEventListener('online', go);
  go();
}

// Save a session that has just finished. 'saved', 'kept' (on this device, to be sent later) or 'failed'
// (the device couldn't hold a copy either).
export async function saveSessionSafely(supabase, userId, record, sets){
  const kept = keepSession(userId, record, sets);
  for (let i = 0; i < (navigator.onLine === false && kept ? 1 : 3); i++){
    if (i) await new Promise(r => setTimeout(r, 1500 * i));
    if (kept){
      const { left } = await sendPending(supabase, userId);
      if (!left.some(p => p.record.id === record.id)) return 'saved';
    } else {
      try { await send(supabase, { record, sets }); return 'saved'; } catch(_){}
    }
  }
  return kept ? 'kept' : 'failed';
}

// For the message once something kept earlier has gone through.
export function savedText(saved){
  return (saved.length === 1 ? (saved[0].workout_name || 'Your session') + ' is' : saved.length + ' sessions are') + ' now in your history.';
}
