// Choosing a workout for TrainerCycle World: the rider's library with today's plan session, or today's suggested rides, on top.
// FTP and other tests are left out: they end when you can't go on, and only Live Ride knows how to do that.
import { showSheet } from './sheet.js?v=4';
import { flatten, total, blocks } from './world-workout.js?v=3';
import { nextSession, loadFollowState, loadDoneDays, todayIso, addDays, isoDate, plannedTss } from './plan-schedule.js?v=6';

const KINDS = { recovery:'Recovery', endurance:'Endurance', tempo:'Tempo', sweet_spot:'Sweet Spot', threshold:'Threshold', over_under:'Over/Under', vo2max:'VO2 Max', anaerobic:'Anaerobic' };
const LENGTHS = { '':'Any length', s:'Up to 45 min', m:'45 to 75 min', l:'Over 75 min' };
const fits = (min, k) => k === 's' ? min <= 45 : k === 'm' ? min >= 45 && min <= 75 : k === 'l' ? min > 75 : true;
const long = min => min >= 60 ? Math.floor(min / 60)+' h'+(min % 60 ? ' '+min % 60+' min' : '') : min+' min';
export function facts(w, ftp){ const steps = flatten(w.steps), min = Math.round(total(steps) / 60), tss = plannedTss(w.steps, ftp); return { steps, min, text:[long(min), tss != null && 'TSS '+tss, KINDS[w.category]].filter(Boolean).join(' · ') }; }

// everything the rider can pick: { library, today: [{ w, why }], linkOf(id) }
export async function loadChoices(supabase, user, ftp){
  const key = 'tc_workout_library_'+user.id; let all = [];
  try { const { data, error } = await supabase.from('workouts').select('id,name,steps,category').order('created_at', { ascending:false }); if (error) throw error; all = data || []; } catch(_){ try { all = JSON.parse(localStorage.getItem(key) || '[]'); } catch(_){} }
  const library = all.filter(w => w.category !== 'test' && flatten(w.steps).length), byId = new Map(library.map(w => [w.id, w])), out = { library, today:[], linkOf:() => null };
  let session = null, followed = null; // the next bike session of the plan being followed
  try { followed = await followedPlan(supabase, user); session = followed && nextSession(followed.plan, followed.st.startedAt, { cursorDay:followed.st.cursorDay, moves:followed.st.moves, skips:followed.st.skips, doneDays:followed.done, filter:s => followed.isBikeDay(s.dayObj) }); } catch(e){ console.warn('plan', e); }
  if (session && session.date < addDays(todayIso(), 7)){ const id = session.dayObj.workoutId, link = { planId:followed.plan.id, dayIndex:session.dayIndex }; out.linkOf = x => x === id ? link : null; if (session.date === todayIso() && byId.has(id)) out.today.push({ w:byId.get(id), why:'Today\'s plan session' }); }
  if (!out.today.length) try { out.today = await suggested(supabase, user, ftp, all, !!followed, byId); } catch(e){ console.warn('suggestions', e); }
  return out;
}
async function followedPlan(supabase, user){
  const st = await loadFollowState(supabase, user.id); if (!st.planId || !st.startedAt) return null; const { data:plan } = await supabase.from('training_plans').select('id,weeks').eq('id', st.planId).maybeSingle(); if (!plan) return null;
  const [{ applySwaps }, { loadHolidays, applyHolidays }, { addRuns }, { isBikeDay }] = await Promise.all([import('./adapt.js?v=5'), import('./holidays.js?v=3'), import('./run.js?v=9'), import('./plan-kit.js?v=4')]), [days, done] = await Promise.all([loadHolidays(supabase, user.id), loadDoneDays(supabase, user.id, plan.id, st.startedAt)]);
  return { st, done, isBikeDay, plan:applyHolidays(applySwaps(addRuns(plan, st.runs), st.swaps), st.startedAt, st.moves, days) };
}
// the same rides Today suggests, when nothing has been done yet today
async function suggested(supabase, user, ftp, library, planned, byId){
  const [{ computeLevels }, { suggestRide, rideZone, loadFeel, loadLength }, { loadGoals, guidesFor }, { focusPoints, focusWeights }] = await Promise.all([import('./levels.js?v=2'), import('./suggest.js?v=14'), import('./goals.js?v=6'), import('./focus.js?v=2')]), today = todayIso();
  const [{ data }, goals] = await Promise.all([supabase.from('completed_rides').select('id,started_at,duration_sec,completed,workout_id,workout_name,feel,np,intensity_factor,sport,source,tss,distance_m,power_bests,plan_id').eq('user_id', user.id), loadGoals(supabase, user.id)]), rides = data || []; if (!rides.length || rides.some(r => isoDate(new Date(r.started_at)) === today)) return [];
  const byName = {}; for (const w of library) byName[w.name] ||= w; const { levels, byRide } = computeLevels(rides.filter(r => (r.sport || 'ride') === 'ride' && !['strava', 'garmin', 'manual'].includes(r.source)), r => library.find(w => w.id === r.workout_id) || byName[r.workout_name] || null, ftp);
  const guides = guidesFor({ goals, rides, byRide, today, rideZone }), res = suggestRide({ rides, byRide, levels, library:library.filter(w => w.steps), ftp, today, maxMin:loadLength(today) || 'auto', feel:loadFeel(today), restDay:planned, goal:guides.ride, focus:focusWeights(focusPoints({ rides, byRide, levels, guides, rideZone, today }), 'ride') });
  return (res ? res.picks : []).filter(p => byId.has(p.w.id)).slice(0, 3).map(p => ({ w:p.w, why:res.rest ? 'Rest day recommended, a light spin' : 'Suggested for today' }));
}

// the list to pick from. Resolves with a workout, null for none, or undefined when closed without choosing
export async function pickWorkout(choices, ftp, chosen){
  const box = document.createElement('div'); box.className = 'wk-pick'; box.innerHTML = '<div class="wk-f"><select aria-label="Length"></select><select aria-label="Type"></select></div><div class="wk-l" tabindex="-1"></div>'; const [len, kind] = box.querySelectorAll('select'), list = box.querySelector('.wk-l');
  for (const k in LENGTHS) len.add(new Option(LENGTHS[k], k)); kind.add(new Option('Any type', '')); for (const k in KINDS) if (choices.library.some(w => w.category === k)) kind.add(new Option(KINDS[k], k));
  const row = (w, why) => { const b = document.createElement('button'), f = facts(w, ftp); b.type = 'button'; b.dataset.sheetValue = w.id; if (chosen && w.id === chosen.id) b.setAttribute('aria-current', 'true'); b.innerHTML = blocks(f.steps, ftp)+'<b></b><span></span>'; b.children[1].textContent = w.name; b.children[2].textContent = (why ? why+' · ' : '')+f.text; if (why) b.className = 'top'; return b; };
  const fill = () => { const plain = !len.value && !kind.value; list.replaceChildren(...(plain ? choices.today.map(t => row(t.w, t.why)) : []), ...choices.library.filter(w => (!kind.value || w.category === kind.value) && fits(Math.round(total(flatten(w.steps)) / 60), len.value) && !(plain && choices.today.some(t => t.w.id === w.id))).map(w => row(w))); if (!list.children.length) list.textContent = 'No workouts like that. Try another length or type.'; list.scrollTop = 0; };
  len.addEventListener('change', fill); kind.addEventListener('change', fill); fill();
  const v = await showSheet({ title:'Choose a workout', content:box, buttons:[...(chosen ? [{ label:'Ride without a workout', value:'none' }] : []), { label:'Close', value:'close' }], dismissValue:'close' }); return v === 'close' ? undefined : v === 'none' ? null : choices.library.find(w => w.id === v);
}
