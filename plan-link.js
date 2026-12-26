// Ticks off planned steady rides that were done outside. Live Ride saves which plan session a ride was for, but
// a ride from Strava or Garmin, or one logged by hand, arrives without that, so a club ride on the day of the
// planned long ride would leave it looking missed. (Imported runs and swims: linkRunsToPlan in run.js.)
import { isoDate } from './plan-schedule.js?v=6';

const STEADY = ['endurance', 'recovery'];   // hard sessions and tests have to be ridden as planned
const MIN_SHARE = 0.5;                      // of the planned time, so a ride to the shops doesn't count

function countsFor(ride, s){
  const planned = s.durationSec;
  return !!planned && ride.duration_sec >= planned * MIN_SHARE;
}
function canBeOutside(s){
  if (s.done || s.skipped || s.isStrength || s.isRun || s.isSwim || s.isBrick) return false;
  // an event that is only a bike ride says so; a triathlon can't be ticked off by its bike leg
  if (s.isRace) return !!(s.dayObj.race && s.dayObj.race.sport === 'ride');
  return STEADY.includes(s.category);
}
// Which ride goes with which session: same day, longest ride first, one ride per session. -> [{ ride, session }]
// sessions: planSessions() rows with done, skipped, category, durationSec and the is* flags set.
export function matchOutdoorRides(rides, sessions){
  const free = rides.filter(r => (r.sport || 'ride') === 'ride' && r.source && r.source !== 'trainercycle' && !r.plan_id)
    .map(ride => ({ ride, day: isoDate(new Date(ride.started_at)) }))
    .sort((a, b) => b.ride.duration_sec - a.ride.duration_sec);
  const out = [];
  for (const s of sessions){
    if (!canBeOutside(s)) continue;
    const i = free.findIndex(f => f.day === s.date && countsFor(f.ride, s));
    if (i >= 0) out.push({ ride: free.splice(i, 1)[0].ride, session: s });
  }
  return out;
}
// Saves the matches and marks them done in `sessions` and `doneDays`. A failed save is tried again next time.
export async function linkOutdoorRides(supabase, rides, sessions, planId, doneDays){
  await Promise.all(matchOutdoorRides(rides, sessions).map(async ({ ride, session }) => {
    try {
      const { error } = await supabase.from('completed_rides').update({ plan_id: planId, plan_day_index: session.dayIndex }).eq('id', ride.id);
      if (error) return;
    } catch(_){ return; }
    ride.plan_id = planId; ride.plan_day_index = session.dayIndex;
    session.done = true;
    doneDays.set(session.dayIndex, ride);
  }));
}
