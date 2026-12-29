// One-time "What's new" sheet for riders who were already here before the release named in WHATS_NEW_ID.
// Shown once on Today; the settings row records which release they've seen, so a later release can
// bump WHATS_NEW_ID and show its own list. Brand-new riders get the first-week setup instead.
import { showSheet } from './sheet.js?v=3';

export const WHATS_NEW_KEY = 'whats_new_seen';
export const WHATS_NEW_ID = '2026-12-29';
// Accounts made after this already started on the new app.
const RELEASED_AT = '2026-12-29T22:00:00Z';

const ICON = {
  live:     '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8"/><path d="M9 2h6"/>',
  start:    '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z"/>',
  cup:      '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.5c0 3 1.3 4.6 3.6 5M16 5h3.5c0 3-1.3 4.6-3.6 5M12 13v4M8.5 20h7M10 17h4"/>',
};

// The headline: two pictures, each opening TrainerCycle World on what it shows (links: fromLink in world-page.js).
const PLACES = [
  { name:'Race the Broughton crit', href:'world.html?ride=crit&amp;race=1', img:'cards/race.webp', alt:'A line of racers on the way up a street in Broughton',
    text:'You against 10 to 15 riders matched to your FTP. They attack, sit on wheels and get tired, just like you.' },
  { name:'Broughton as it is right now', href:'world.html?ride=low-villages&amp;now=1', img:'cards/christmas.webp', alt:'Club riders passing the Red Lion Inn at night, with Christmas lights on the houses',
    text:'The real time of day and weather. After dark the street lights, bike lights and Christmas lights come on.' },
];

const ITEMS = [
  { icon:'live', title:'Workouts on the crit',
    text:'Ride any workout as laps of the circuit, for as long as it lasts.' },
  { icon:'start', title:'Quicker to get to',
    text:'Workout, Explore the world and Race are now pictures under Start.' },
  { icon:'cup', title:'Your race results',
    text:'Wins, best finish and best lap are on My Fitness, under Progress.' },
];

const CSS = '<style>'
  + '.tc-new .n-sub{margin:0 0 12px;font-size:14px;color:#B4BDC9;line-height:1.5}'
  + '.tc-new .n-pic{display:block;position:relative;margin:0 0 10px;border-radius:12px;overflow:hidden;color:#fff;text-decoration:none;background:#1D242D}'
  + '.tc-new .n-pic img{display:block;width:100%;height:auto;aspect-ratio:20/9;object-fit:cover}'
  + '.tc-new .n-pic div{padding:9px 12px 10px}'
  + '.tc-new .n-pic b{display:block;font-size:15px;font-weight:700;line-height:1.3}'
  + '.tc-new .n-pic span{display:block;font-size:12.5px;line-height:1.4;color:#B4BDC9}'
  + '.tc-new .n-pic:hover{background:#242D38}'
  + '.tc-new a:focus-visible{outline:2px solid #45D6C4;outline-offset:2px}'
  + '.tc-new .n-list{display:flex;flex-direction:column;gap:2px;margin:0 -8px}'
  + '.tc-new .n-item{display:flex;gap:12px;align-items:flex-start;padding:9px 8px;border-radius:10px}'
  + '.tc-new .n-ic{flex:none;width:34px;height:34px;border-radius:9px;background:rgba(69,214,196,.12);display:flex;align-items:center;justify-content:center}'
  + '.tc-new .n-ic svg{width:19px;height:19px;fill:none;stroke:#45D6C4;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'
  + '.tc-new .n-item b{display:block;font-size:14px;font-weight:600;color:#E7ECF2;margin:1px 0 2px}'
  + '.tc-new .n-item span{display:block;font-size:12.5px;color:#8B96A5;line-height:1.45}'
  // keep Got it in view while the list scrolls on phones
  + '.tc-sheet:has(.tc-new) .tc-sheet-btns{position:sticky;bottom:-16px;margin:12px -20px -16px;padding:12px 20px 16px;background:#171D25;border-top:1px solid #2A323D}'
  + '@media (max-width:600px){.tc-sheet:has(.tc-new) .tc-sheet-btns{margin:12px -18px calc(-16px - env(safe-area-inset-bottom, 0px));padding:12px 18px calc(16px + env(safe-area-inset-bottom, 0px));bottom:calc(-16px - env(safe-area-inset-bottom, 0px))}}'
  + '</style>';

const seenLocal = user => 'tc_whats_new_' + WHATS_NEW_ID + '_' + user.id;

// seenId: the stored whats_new_seen value. isNew: the rider is getting the first-week setup.
export function shouldShowWhatsNew({ user, seenId, isNew }){
  if (isNew || seenId === WHATS_NEW_ID) return false;
  if (user.created_at && user.created_at >= RELEASED_AT) return false;
  if (new URLSearchParams(location.search).get('subscribed') === '1') return false;
  try { if (localStorage.getItem(seenLocal(user))) return false; } catch(_){}
  return true;
}

// Settings row for this release, also written by the first-week setup so new riders never see it.
export function whatsNewRow(user){
  return { user_id:user.id, key:WHATS_NEW_KEY, value:{ v:WHATS_NEW_ID }, updated_at:new Date().toISOString() };
}

export async function openWhatsNew({ supabase, user }){
  // Mark it seen as soon as it opens, so following a link counts too.
  try { localStorage.setItem(seenLocal(user), '1'); } catch(_){}
  supabase.from('settings').upsert(whatsNewRow(user), { onConflict:'user_id,key' }).then(()=>{}, ()=>{});
  const box = document.createElement('div');
  box.className = 'tc-new';
  box.innerHTML = CSS + '<p class="n-sub">Two new reasons to ride in TrainerCycle World. Tap a picture to go there.</p>'
    + PLACES.map(p => '<a class="n-pic" href="'+p.href+'"><img src="'+p.img+'" width="1120" height="504" alt="'+p.alt+'"><div><b>'+p.name+'</b><span>'+p.text+'</span></div></a>').join('')
    + '<div class="n-list">' + ITEMS.map(it => '<div class="n-item"><i class="n-ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[it.icon]+'</svg></i><div><b>'+it.title+'</b><span>'+it.text+'</span></div></div>').join('') + '</div>';
  await showSheet({ title:'New: race the Broughton crit', content:box, buttons:[{ label:'Got it', value:true, kind:'primary' }], dismissValue:true });
}
