// Progress → My Fitness: the page Progress opens on. Four plain answers from everything the rider has done:
//   Am I getting fitter?  Fitness, FTP and run pace over 12 weeks, with one verdict
//   Am I fresh or tired?  Form going into the next session, and what to do about it
//   Am I balanced?        this week by sport, easy to hard, against the plan or a usual week
//   Am I on track?        goals, and the latest personal bests
// Each card opens the tab with the full charts. Nothing here is stored. The verdicts come from the same
// helpers as Today and Fitness & form (statusNow, formZone, goalProgress), so the pages can't disagree.
import { isoDate, parseIso, addDays, daysBetween } from './plan-schedule.js?v=6';
import { loadSeries, formLabel, FORM_ZONES } from './training-load.js?v=3';
import { statusNow, trainingStatus } from './suggest.js?v=14';
import { sessionZones, distribution, BANDS3 } from './zone-time.js?v=1';
import { estimateFtp, shouldSuggest } from './ftp-estimate.js?v=1';
import { paceFromRuns } from './run-plans.js?v=4';
import { fmtPace } from './run.js?v=9';
import { goalProgress, progressBarHtml } from './goal-progress.js?v=2';
import { runGoalStatus, rideGoalStatus, goalsCardHtml, goalLabel } from './goals.js?v=6';
import { liftSummary, fmtLoad } from './strength-kit.js?v=7';
import { PB_DURS, pbLabel } from './motion.js?v=1';
import { racesIn, raceCard, RACE_HREF } from './races.js?v=2';
import { climbCard } from './climb-bests.js?v=2';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const dayOf = r => isoDate(new Date(r.started_at));
const sportOf = r => r.sport || 'ride';
const mondayOf = iso => addDays(iso, -((parseIso(iso).getDay() + 6) % 7));
const signed = n => (n > 0 ? '+' : '') + n;
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const fmtHrs = sec => { const m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0') : m + 'm'; };
const shortDay = iso => parseIso(iso).toLocaleDateString('en-GB', { day:'numeric', month:'short' });
const joinAnd = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';

const BACK = 84;            // the trends cover 12 weeks
const CLEAR = 0.015;        // an FTP or pace change under 1.5% is noise, so it reads as steady
const SPORTS = [['ride', 'Riding'], ['run', 'Running'], ['swim', 'Swimming'], ['strength', 'Strength']];
const RUN_DISTS = [[1000, '1K'], [1609, '1 mile'], [5000, '5K'], [10000, '10K'], [21097, 'Half marathon'], [42195, 'Marathon']];

// ---- Am I getting fitter? ----
// Weekly points for the last 12 weeks, oldest first, ending today.
const weekDays = today => { const out = []; for (let i = BACK; i >= 0; i -= 7) out.push(addDays(today, -i)); return out; };

function fitnessTrend(acts, today){
  const daily = new Map();
  acts.forEach(r => { if (r.tss != null) daily.set(dayOf(r), (daily.get(dayOf(r)) || 0) + r.tss); });
  const first = dayOf(acts[0]);
  const series = loadSeries(daily, first, today, today);
  const at = new Map(series.map(p => [p.date, p.ctl]));
  // Fitness always climbs from zero over the first six weeks of history, so don't count that as a gain.
  const from = [addDays(today, -BACK), addDays(first, 42)].sort()[1];
  const points = weekDays(today).filter(d => d >= from && d < today).map(d => ({ d, v: at.get(d) })).concat({ d: today, v: at.get(today) });
  return { points, now: at.get(today) };   // the same number as the Fitness & form tile
}
// The FTP in use on each date (NP / IF of the latest ride by then), ending on the saved one.
function ftpTrend(acts, today, ftp){
  const used = acts.filter(r => sportOf(r) === 'ride' && Number(r.np) > 0 && Number(r.intensity_factor) > 0)
    .map(r => ({ d: dayOf(r), v: r.np / r.intensity_factor }));
  const now = ftp || (used.length ? Math.round(used[used.length - 1].v) : null);
  if (!now || !acts.some(r => sportOf(r) === 'ride')) return null;
  const points = [];
  weekDays(today).forEach(d => {
    if (d === today) return;
    const u = used.filter(x => x.d <= d).pop();
    // IF is stored to two decimals, so NP / IF wobbles by up to 1%: that's the same FTP
    if (u) points.push({ d, v: Math.abs(u.v / now - 1) <= 0.01 ? now : Math.round(u.v) });
  });
  return { points: points.concat({ d: today, v: now }), now };
}
// Threshold pace implied by the best efforts of the 90 days up to each date.
function paceTrend(acts, today){
  const runs = acts.filter(r => r.sport === 'run');
  const points = weekDays(today).map(d => {
    const est = paceFromRuns(runs.filter(r => dayOf(r) <= d), new Date(d + 'T23:59:00'));
    return est && { d, v: est.pace };
  }).filter(Boolean);
  if (!points.length || points[points.length - 1].d !== today) return null;
  return { points, now: points[points.length - 1].v };
}
// change: now minus the first point, or null when there's under two weeks to compare.
function changeOf(t){
  if (!t || daysBetween(t.points[0].d, t.points[t.points.length - 1].d) < 14) return null;
  return t.now - t.points[0].v;
}

export function fitterVerdict({ rd, ftp, pace }){
  // Tiredness is the next card's question, so this one reads the trend alone.
  const st = trainingStatus({ ...rd, rest: false });
  const gain = (t, sign) => { const c = changeOf(t); return c != null && sign * c / t.points[0].v >= CLEAR ? Math.round(Math.abs(c)) : 0; };
  const up = [], down = [];
  if (gain(ftp, 1)) up.push('your FTP is up ' + gain(ftp, 1) + ' W');
  if (gain(pace, -1)) up.push('your run pace is ' + gain(pace, -1) + ' s/km quicker');
  if (gain(ftp, -1)) down.push('your FTP is down ' + gain(ftp, -1) + ' W');
  if (gain(pace, 1)) down.push('your run pace is ' + gain(pace, 1) + ' s/km slower');
  let title = { new:'Too early to say', improving:'Yes, you\'re getting fitter', maintaining:'Holding steady', declining:'Slipping a little', break:'You\'ve had some time off' }[st.key];
  if (st.key === 'maintaining' && up.length && !down.length) title = 'Yes, your training is paying off';
  if (st.key === 'declining' && up.length && !down.length) title = 'Stronger, but easing off';
  const moved = [ftp, pace].find(t => gain(t, 1) || gain(t, -1));
  const since = moved ? ' since ' + shortDay(moved.points[0].d) : '';
  const extra = st.key === 'new' ? '' : [up.length ? joinAnd(up) : '', down.length ? joinAnd(down) : ''].filter(Boolean).join(', but ');
  // good news after a dip in Fitness reads as a "but"
  const said = extra && (st.key === 'declining' || st.key === 'break') && up.length ? 'but ' + extra : extra;
  return { key: st.key, title, text: st.text + (said ? ' ' + said[0].toUpperCase() + said.slice(1) + since + '.' : '') };
}

function spark(points, invert){
  if (points.length < 2) return '<div class="mf-spark"></div>';
  const vals = points.map(p => p.v), lo = Math.min(...vals), hi = Math.max(...vals);
  const span = Math.max(hi - lo, Math.abs(hi) * 0.04) || 1, mid = (hi + lo) / 2;
  const x = i => i / (points.length - 1) * 100;
  const y = v => 50 + (invert ? 1 : -1) * (v - mid) / span * 76;
  const f = n => n.toFixed(1);
  const line = points.map((p, i) => (i ? 'L' : 'M') + f(x(i)) + ' ' + f(y(p.v))).join('');
  return '<div class="mf-spark" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="a" d="' + line + 'L100 100L0 100Z"/><path class="l" d="' + line + '"/></svg>'
    + '<i style="top:' + f(y(points[points.length - 1].v)) + '%"></i></div>';
}
function trendTile({ label, value, unit, trend, invert, view, fmtChange, note }){
  const c = changeOf(trend), clear = c != null && Math.abs(c) / (Math.abs(trend.points[0].v) || 1) >= CLEAR && Math.round(Math.abs(c)) >= 1;
  const good = clear && (invert ? c < 0 : c > 0);
  const txt = c == null ? 'Building up history' : !clear ? 'Level since ' + shortDay(trend.points[0].d)
    : '<b class="' + (good ? 'up' : 'down') + '">' + (good ? '▲ ' : '▼ ') + fmtChange(Math.round(Math.abs(c)), good) + '</b> since ' + shortDay(trend.points[0].d);
  return '<a class="mf-trend" data-view="' + view + '" href="?view=' + view + '"><span class="k">' + label + '</span><span class="v">' + value + (unit ? '<small>' + unit + '</small>' : '') + '</span>'
    + spark(trend.points, invert) + '<span class="n">' + txt + '</span>' + (note ? '<span class="n">' + note + '</span>' : '') + '</a>';
}

// ---- Am I fresh or tired? ----
// ctx: { rd, trainedToday, restDay, hasSession }. rd is read without the plan's rest day, which is said separately.
export function freshVerdict({ rd, trainedToday, restDay, hasSession }){
  const when = trainedToday ? 'tomorrow' : 'today', whens = when + '\'s';
  const title = rd.rest ? (rd.restWhy.key === 'fatigue' || rd.restWhy.key === 'tired' ? 'Tired: time to rest' : 'Time for a rest day') : ['Tired', 'A little tired', 'Ready to train', 'Fresh'][rd.band];
  const why = rd.rest ? rd.restWhy.text + '. ' : rd.why.length ? joinAnd(rd.why) + '. ' : '';
  let todo;
  if (rd.rest) todo = hasSession ? 'Skip ' + whens + ' session or swap it for an easier one.' : 'Take ' + when + ' off. If you want to move, keep it very light.';
  else if (restDay) todo = when[0].toUpperCase() + when.slice(1) + ' is a rest day in your plan, so take it easy.';
  else if (rd.band <= 1) todo = hasSession ? 'Take ' + whens + ' session steady, or swap it for an easier one.' : 'Keep ' + when + (rd.band ? ' easy.' : ' very easy.');
  else if (hasSession) todo = 'You\'re good to do ' + whens + ' session as planned.';
  else if (rd.sinceLast > 10) todo = 'Ease back in with a steady session ' + when + '.';
  else if (rd.hardCount >= 3) todo = 'You\'ve had ' + rd.hardCount + ' hard days in the last week, so keep ' + when + ' easy.';
  else if (rd.why.length) return { title, text: why[0].toUpperCase() + why.slice(1, -2) + ', but you should be ready for a normal session ' + when + '.' };
  else todo = rd.band === 3 ? 'A good day for a hard session, a long one or a test.' : 'A normal training day is fine, hard sessions included.';
  return { title, text: (why ? why[0].toUpperCase() + why.slice(1) : '') + todo };
}
function formScale(form){
  const lo = -45, hi = 35, pos = v => (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * 100;
  const zones = FORM_ZONES.slice().reverse();
  return '<div class="mf-scale" role="img" aria-label="Form ' + signed(form) + ': ' + esc(formLabel(form)) + '"><div class="z">'
    + zones.map(z => '<i style="flex:' + (Math.min(hi, z.max) - Math.max(lo, z.min)) + ';background:' + z.color + '"></i>').join('')
    + '</div><b style="left:' + pos(form).toFixed(1) + '%"></b><div class="e"><span>Tired</span><span>Fresh</span></div></div>';
}

// ---- Am I balanced? ----
export function weekBalance({ acts, planned, library, details, ftp, runPace, today }){
  const byId = {}; (library || []).forEach(w => { byId[w.id] = w; });
  const zones = r => sessionZones(r, { workout: r.workout_id && byId[r.workout_id], detail: details && details[r.id], ftp, runPace });
  const mon = mondayOf(today), sun = addDays(mon, 6), before = addDays(mon, -28);
  const plan = (planned || []).filter(p => p.date >= mon && p.date <= sun && !p.skipped);
  const settled = acts.some(r => dayOf(r) <= before);   // four full weeks to call a week usual
  const rows = SPORTS.map(([id, label]) => {
    const mine = acts.filter(r => sportOf(r) === id), week = mine.filter(r => dayOf(r) >= mon && dayOf(r) <= today);
    const z = [0, 0, 0]; let other = 0;
    week.forEach(r => { const s = zones(r); if (s) s.z.forEach((v, k) => { z[k] += v; }); else other += r.duration_sec || 0; });
    const p = plan.filter(x => x.sport === id);
    return { id, label, z, other, total: z[0] + z[1] + z[2] + other, planned: p.length, done: p.filter(x => x.done).length,
      usual: !settled ? 0 : mine.filter(r => dayOf(r) >= before && dayOf(r) < mon).reduce((t, r) => t + (r.duration_sec || 0), 0) / 4 };
  }).filter(r => r.total || r.planned || r.usual);
  const mix = [0, 0, 0];
  acts.forEach(r => { const d = dayOf(r); if (d <= addDays(today, -28) || d > today) return; const s = zones(r); if (s) s.z.forEach((v, k) => { mix[k] += v; }); });
  return { rows, mix, dist: distribution(mix), plan: { total: plan.length, done: plan.filter(p => p.done).length, missed: plan.filter(p => !p.done && p.date < today).length },
    total: rows.reduce((t, r) => t + r.total, 0), usual: rows.reduce((t, r) => t + r.usual, 0) };
}
const MIX_TITLE = { easy:'Almost all easy', polarised:'Nicely balanced', pyramidal:'Nicely balanced', threshold:'Too much in the middle', intense:'A lot of hard work', mixed:'A mixed bag' };
function balanceVerdict(b){
  const vs = b.usual >= 600 ? fmtHrs(b.total) + ' so far this week. You usually do about ' + fmtHrs(b.usual) + '.' : fmtHrs(b.total) + ' so far this week.';
  if (b.plan.total) return { title: b.plan.missed ? plural(b.plan.missed, 'session') + ' missed this week' : b.plan.done === b.plan.total ? 'This week\'s plan is done' : 'On plan this week',
    text: b.plan.done + ' of ' + b.plan.total + ' planned sessions done. ' + vs };
  return { title: !b.total ? 'Nothing yet this week' : b.dist ? MIX_TITLE[b.dist.key] : 'This week so far', text: vs };
}
function balanceHtml(b){
  const max = Math.max(1, ...b.rows.map(r => Math.max(r.total, r.usual)));
  const w = v => (v / max * 100).toFixed(1) + '%';
  const rows = b.rows.map(r => {
    const note = r.planned ? r.done + ' of ' + r.planned + ' done' : r.usual >= 300 ? 'usually ' + fmtHrs(r.usual) : '';
    const segs = r.z.map((v, k) => v ? '<i style="width:' + w(v) + ';background:' + BANDS3[k].color + '"></i>' : '').join('') + (r.other ? '<i class="o" style="width:' + w(r.other) + '"></i>' : '');
    const read = r.label + ' ' + fmtHrs(r.total) + (r.total > r.other ? ': ' + BANDS3.map((x, k) => fmtHrs(r.z[k]) + ' ' + x.label.toLowerCase()).join(', ') : '');
    return '<div class="mf-sport"><div class="h"><span>' + r.label + '</span><span><b>' + fmtHrs(r.total) + '</b>' + (note ? ' · ' + note : '') + '</span></div>'
      + '<div class="t" role="img" aria-label="' + esc(read) + '">' + segs + (r.usual >= 300 ? '<u style="left:min(' + w(r.usual) + ', 100% - 2px)"></u>' : '') + '</div></div>';
  }).join('');
  const strength = b.rows.some(r => r.other), all = b.mix[0] + b.mix[1] + b.mix[2];
  const legend = '<div class="mf-key">' + BANDS3.map(x => '<span><i style="background:' + x.color + '"></i>' + x.label + '</span>').join('') + (strength ? '<span><i class="o"></i>No zones</span>' : '')
    + (b.rows.some(r => r.usual >= 300) ? '<span><u></u>Usual week</span>' : '') + '</div>';
  const mix = all ? '<p class="mf-mix"><b>Last 4 weeks:</b> ' + BANDS3.map((x, k) => Math.round(b.mix[k] / all * 100) + '% ' + x.label.toLowerCase()).join(', ') + '. ' + esc(b.dist.note) + '</p>' : '';
  return rows + legend + mix;
}

// ---- Am I on track? ----
// The records that still stand and beat an earlier effort, newest first: { label, value, gain, date, ride }.
export function latestBests(rides, lifts){
  const out = [], asc = rides.slice().sort((a, b) => a.started_at < b.started_at ? -1 : 1);
  const scan = (list, field, keys, better, make) => keys.forEach(k => {
    let best = null, prev = null;
    list.forEach(r => { const v = Number(r[field] && r[field][k]); if (v > 0 && (!best || better(v, best.v))){ prev = best; best = { v, r }; } });
    if (best && prev) out.push({ ...make(k, best.v, prev.v), date: dayOf(best.r), ride: best.r.id });
  });
  scan(asc.filter(r => sportOf(r) === 'ride'), 'power_bests', PB_DURS, (a, b) => a > b, (d, v, p) => ({ label: pbLabel(d) + ' power', value: v + ' W', gain: '+' + (v - p) + ' W' }));
  scan(asc.filter(r => r.sport === 'run'), 'run_bests', RUN_DISTS.map(x => x[0]), (a, b) => a < b, (m, v, p) => ({ label: RUN_DISTS.find(x => x[0] === m)[1], value: fmtClock(v), gain: (p - v < 60 ? Math.round(p - v) + ' s' : fmtClock(p - v)) + ' faster' }));
  Object.entries(lifts || {}).forEach(([id, sessions]) => {
    const L = liftSummary(id, sessions); if (!L.best) return;
    const was = liftSummary(id, sessions.filter(s => s.at < L.best.at)).best;
    if (was) out.push({ label: L.name, value: fmtLoad(id, L.best.set.weight_kg) + ' × ' + L.best.set.reps, gain: '', date: isoDate(new Date(L.best.at)), ride: L.best.session_id });
  });
  return out.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}
function fmtClock(sec){ sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = String(sec % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s; }

function goalsPart(ctx, today){
  const { goals, acts, ftp, runPace, planned } = ctx;
  const estFtp = (estimateFtp(acts) || {}).ftp;
  const statuses = { run: goals.run ? runGoalStatus(goals.run, runPace) : null, ride: goals.ride ? rideGoalStatus(goals.ride, { ftp, estFtp, rides: acts }) : null };
  const progress = {}, behind = [], reached = [], set = ['run', 'ride'].filter(k => goals[k]);
  set.forEach(k => {
    const p = goalProgress(k, goals[k], { rides: acts, ftp, estFtp, runPace, today });
    progress[k] = p && { html: progressBarHtml(p) + '<p class="mf-goal-text">' + esc(p.text) + '</p>', pace: p.pace };
    if (statuses[k].state === 'there') reached.push(goalLabel(k, goals[k]));
    else if (p && p.pace === 'behind') behind.push(goalLabel(k, goals[k]));
  });
  const dated = set.some(k => progress[k] && progress[k].pace === 'ahead');
  const left = set.filter(k => statuses[k].state !== 'there');
  const title = !set.length ? 'No goal set yet' : behind.length ? 'Behind on ' + (behind.length > 1 ? 'both goals' : behind[0]) : reached.length === set.length ? (set.length > 1 ? 'Goals reached' : 'Goal reached')
    : dated ? 'Yes, on track' : 'Working towards ' + (left.length > 1 ? 'both goals' : goalLabel(left[0], goals[left[0]]));
  const race = (planned || []).find(p => p.sport === 'race' && p.date >= today), days = race && daysBetween(today, race.date);
  return { title, race: race ? (days ? plural(days, 'day') + ' to your race.' : 'It\'s race day.') : '',
    html: goalsCardHtml(goals, statuses, esc, { onPlan: (planned || []).some(p => p.date >= today), progress }) };
}

// ---- The page ----
// ctx: loadHistory()'s { acts, planned, library, ftp, runPace, goals, details } plus rides (the whole history, for
// records), byRide (computeLevels), feel, restDay, hasSession, lifts (strength history) raceFacts (levels and laps of crit races) and climbs
// (climb-bests.js), each once loaded.
export function renderMyFitness(el, ctx, today){
  const { acts } = ctx;
  if (!acts.length){
    el.innerHTML = '<div class="panel mf-empty"><h2>Your fitness story starts with one session</h2><p>Ride, run, swim or lift, and this page will show whether you\'re getting fitter, how fresh you are, how your week balances and how your goals are going.</p>'
      + '<div class="mf-btns"><a class="go" href="live.html">Start a ride</a><a href="settings.html">Connect Strava</a>' + (ctx.goals.run || ctx.goals.ride ? '' : '<button type="button" data-goal-edit="ride">Set a goal</button>') + '</div></div>';
    return;
  }
  const { rd, trainedToday } = statusNow({ rides: acts, byRide: ctx.byRide, now: today, feel: ctx.feel, plannedOn: () => !!ctx.hasSession });
  const ftp = ftpTrend(acts, today, ctx.ftp), pace = paceTrend(acts, today), fit = fitnessTrend(acts, today);
  const v1 = fitterVerdict({ rd, ftp, pace });
  const v2 = freshVerdict({ rd, trainedToday, restDay: ctx.restDay, hasSession: ctx.hasSession });
  const b = weekBalance({ ...ctx, today }), v3 = balanceVerdict(b);
  const g = goalsPart(ctx, today), all = latestBests(ctx.rides, ctx.lifts), bests = all.slice(0, 4);
  const fresh = all.filter(x => x.date > addDays(today, -28)).length;
  const est = estimateFtp(acts), detected = ftp && ctx.ftp && shouldSuggest(est, ctx.ftp) ? 'Your rides suggest ' + est.ftp + ' W' : '';
  const race = raceCard(racesIn(ctx.rides), ctx.raceFacts), climb = ctx.climbs && climbCard(ctx.climbs);
  const card = (cls, view, q, title, body) => '<section class="panel mf-card ' + cls + '"><div class="mf-q">' + q + '</div><h2><a data-view="' + view.split('#')[0] + '" href="?view=' + view + '">' + esc(title) + '</a></h2>' + body + '</section>';
  el.innerHTML = '<div class="mf">'
    + card('mf-fit k-' + v1.key, 'fitness', 'Am I getting fitter?', v1.title, '<p>' + esc(v1.text) + '</p><div class="mf-trends">'
      + trendTile({ label:'Fitness', value: Math.round(fit.now), trend: fit, view:'fitness', fmtChange: n => n })
      + (ftp ? trendTile({ label:'FTP', value: ftp.now, unit:'W', trend: ftp, view:'performance', fmtChange: n => n + ' W', note: detected }) : '')
      + (pace ? trendTile({ label:'Run threshold pace', value: fmtPace(pace.now), unit:'/km', trend: pace, invert: true, view:'records', fmtChange: (n, good) => n + ' s ' + (good ? 'quicker' : 'slower') }) : '')
      + '</div>')
    + '<div class="mf-col">'
    + card('mf-fresh', 'fitness', 'Am I fresh or tired?', v2.title, '<p>' + esc(v2.text) + '</p>' + formScale(rd.form)
      + (trainedToday ? '<div class="mf-when">Going into tomorrow</div>' : '') + '<div class="mf-nums"><span>Form<b>' + signed(rd.form) + '</b></span><span>Fitness<b>' + Math.round(rd.ctl) + '</b></span><span>Fatigue<b>' + Math.round(rd.atl) + '</b></span></div>')
    + card('mf-goals', 'fitness#goals', 'Am I on track?', g.title, (g.race ? '<p>' + g.race + '</p>' : '') + g.html)
    + '</div><div class="mf-col">'
    + card('mf-bal', 'performance', 'Am I balanced?', v3.title, '<p>' + esc(v3.text) + '</p>' + balanceHtml(b))
    + card('mf-pbs', 'records', 'Latest personal bests', fresh ? fresh + ' new in the last 4 weeks' : bests.length ? 'None in the last 4 weeks' : 'None yet',
      bests.length ? '<div class="mf-bests">' + bests.map(x => '<button type="button" class="mf-best" data-ride="' + esc(x.ride) + '"><span>' + esc(x.label) + '<small>' + shortDay(x.date) + '</small></span><span><b>' + esc(x.value) + '</b>' + (x.gain ? '<small>' + esc(x.gain) + '</small>' : '') + '</span></button>').join('') + '</div>'
        : '<p>Beat an earlier best for power, a run distance or a lift and it shows here.</p>')
    + (acts.some(r => sportOf(r) === 'ride') ? '<section class="panel mf-card mf-race"><div class="mf-q">Crit racing</div><h2><a href="' + RACE_HREF + '">' + race.title + '</a></h2>' + race.html + '</section>' : '')
    + (climb && acts.some(r => sportOf(r) === 'ride') ? card('mf-climbs', 'records#climbs', 'Climbs in 3D', climb.title, climb.html) : '')
    + '</div></div>';
}

export const MY_FITNESS_CSS = `
  .mf{ display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:14px; align-items:start; }
  .mf-col{ display:flex; flex-direction:column; gap:14px; min-width:0; }
  .mf-card{ position:relative; margin:0; padding:16px 18px; min-width:0; }
  .mf-fit{ grid-column:1 / -1; }
  @media (max-width:699px){ .mf{ grid-template-columns:minmax(0,1fr); gap:10px; } .mf-col{ gap:10px; } .mf-card{ padding:14px; } }
  .mf-q{ font-size:12.5px; font-weight:600; color:var(--text-dim); }
  .mf-card h2{ font-size:20px; line-height:1.25; margin:3px 0 0; letter-spacing:-.01em; }
  .mf-fit h2{ font-size:clamp(23px, 3.4vw, 30px); }
  .mf-card h2 a{ color:var(--text); text-decoration:none; }
  .mf-card h2 a::after{ content:""; position:absolute; inset:0; border-radius:12px; }  /* the whole card opens its charts */
  .mf-card h2 a:focus-visible{ outline:none; } .mf-card h2 a:focus-visible::after{ outline:2px solid var(--accent); outline-offset:2px; }
  .mf-card:hover{ border-color:#3A4452; }
  .mf-card > p{ margin:6px 0 0; font-size:14px; line-height:1.5; color:var(--text-dim); max-width:680px; }
  .mf-fit.k-improving{ border-color:color-mix(in srgb, var(--accent) 45%, var(--line)); }
  .mf-trends{ display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-top:14px; }
  .mf-trend{ position:relative; z-index:1; display:block; padding:11px 13px; border-radius:10px; background:var(--bg); border:1px solid var(--line); color:var(--text); text-decoration:none; min-width:0; }
  .mf-trend:hover{ border-color:#3A4452; } .mf-trend > span{ display:block; }
  .mf-trend .k{ font-size:12px; color:var(--text-dim); }
  .mf-trend .v{ font-family:var(--mono); font-size:26px; font-weight:600; line-height:1.2; }
  .mf-trend .v small{ font-size:12px; color:var(--text-dim); font-weight:500; margin-left:4px; }
  .mf-trend .n{ font-size:12px; color:var(--text-dim); } .mf-trend .n b{ font-weight:600; }
  .mf-trend .up{ color:#3DBE7A; } .mf-trend .down{ color:#E8B93D; }
  .mf-spark{ position:relative; height:36px; margin:6px 5px 6px 0; }
  .mf-spark svg{ width:100%; height:100%; display:block; overflow:visible; }
  .mf-spark .l{ fill:none; stroke:var(--accent); stroke-width:2; vector-effect:non-scaling-stroke; stroke-linejoin:round; stroke-linecap:round; } .mf-spark .a{ fill:var(--accent); opacity:.1; }
  .mf-spark i{ position:absolute; left:100%; width:8px; height:8px; margin:-4px 0 0 -4px; border-radius:50%; background:var(--accent); box-shadow:0 0 0 2px var(--bg); }
  @media (max-width:699px){
    .mf-trends{ grid-template-columns:1fr; gap:8px; }
    .mf-trend{ display:grid; grid-template-columns:minmax(0,1fr) 92px; column-gap:14px; align-items:center; }
    .mf-trend .k, .mf-trend .v, .mf-trend .n{ grid-column:1; } .mf-trend .mf-spark{ grid-column:2; grid-row:1 / span 3; height:44px; }
  }
  .mf-scale{ position:relative; margin:22px 0 0; } .mf-scale .z{ display:flex; gap:2px; } .mf-scale .z i{ height:10px; } .mf-scale .z i:first-child{ border-radius:5px 0 0 5px; } .mf-scale .z i:last-child{ border-radius:0 5px 5px 0; }
  .mf-scale > b{ position:absolute; top:-5px; width:6px; height:20px; margin-left:-3px; border-radius:3px; background:var(--text); box-shadow:0 0 0 2px var(--panel); }
  .mf-scale .e{ display:flex; justify-content:space-between; font-size:12px; color:var(--text-dim); margin-top:7px; }
  .mf-when{ margin-top:12px; font-size:13px; } .mf-when + .mf-nums{ margin-top:4px; }
  .mf-nums{ display:flex; gap:26px; margin-top:12px; } .mf-nums span{ font-size:12px; color:var(--text-dim); } .mf-nums b{ display:block; font-family:var(--mono); font-size:20px; font-weight:600; color:var(--text); }
  .mf-sport{ margin-top:12px; } .mf-sport .h{ display:flex; justify-content:space-between; gap:10px; font-size:13px; color:var(--text-dim); } .mf-sport .h > :first-child{ color:var(--text); } .mf-sport .h b{ font-family:var(--mono); font-weight:600; color:var(--text); }
  .mf-sport .t{ position:relative; display:flex; height:10px; margin-top:5px; border-radius:5px; background:var(--panel-2); } .mf-sport .t i{ height:100%; box-shadow:inset -2px 0 0 var(--panel); } .mf-sport .t i:first-child{ border-radius:5px 0 0 5px; }
  .mf-sport .t u{ position:absolute; top:-3px; bottom:-3px; width:2px; background:var(--text); }
  .mf-card i.o{ background:var(--text-dim); }
  .mf-key{ display:flex; flex-wrap:wrap; gap:4px 14px; margin-top:12px; font-size:12px; color:var(--text-dim); } .mf-key span{ display:flex; align-items:center; gap:6px; } .mf-key i{ width:9px; height:9px; border-radius:3px; } .mf-key u{ width:2px; height:12px; background:var(--text); }
  .mf-card > .mf-mix{ margin-top:10px; font-size:13px; } .mf-mix b{ color:var(--text); font-weight:600; }
  .mf-goals .goal-rows{ margin-top:12px; } .mf-goals .goal-body p{ display:none; } .mf-goals .goal-row{ cursor:inherit; } .mf-goals .goal-prog{ grid-column:1 / -1; }
  .rc-nums{ flex-wrap:wrap; gap:14px 30px; } .rc-nums small{ display:block; font-size:12px; } .rc-go{ position:relative; z-index:1; margin-top:12px; }
  .mf-goal-text{ margin:6px 0 0; font-size:13px; color:var(--text-dim); } .mf-goals .goal-add, .mf-goals .goal-plan{ position:relative; z-index:1; } .mf-goals .goal-empty{ margin-top:6px; } .mf-goals .goal-add .link-btn{ margin:0; min-height:32px; }
  .mf-bests{ margin-top:10px; }
  .mf-best{ position:relative; z-index:1; display:flex; justify-content:space-between; align-items:center; gap:12px; width:100%; margin:0; padding:9px 0; border:0; border-top:1px solid var(--line); border-radius:0; background:none; color:var(--text); font:inherit; font-size:14px; text-align:left; cursor:pointer; }
  .mf-best:hover{ color:var(--accent); } .mf-best span:last-child{ text-align:right; } .mf-best small{ display:block; font-size:12px; color:var(--text-dim); } .mf-best b{ font-family:var(--mono); font-weight:600; }
  .mf-climbs .mf-best span:last-child{ flex:none; }
  .mf-empty{ padding:26px 22px; } .mf-empty h2{ font-size:22px; margin:0; } .mf-empty p{ font-size:14.5px; line-height:1.55; color:var(--text-dim); max-width:560px; margin:8px 0 18px; }
  .mf-btns{ display:flex; flex-wrap:wrap; gap:10px; } .mf-btns > *{ display:inline-flex; align-items:center; width:auto; margin:0; min-height:42px; padding:8px 16px; border-radius:8px; border:1px solid var(--line); background:var(--panel-2); color:var(--text); font:inherit; font-weight:600; text-decoration:none; } .mf-btns .go{ background:var(--accent); border-color:var(--accent); color:#08211E; }
`;
