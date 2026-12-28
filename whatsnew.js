// One-time "What's new" sheet for riders who were already here before the release named in WHATS_NEW_ID.
// Shown once on Today; the settings row records which release they've seen, so a later release can
// bump WHATS_NEW_ID and show its own list. Brand-new riders get the first-week setup instead.
import { showSheet } from './sheet.js?v=3';

export const WHATS_NEW_KEY = 'whats_new_seen';
export const WHATS_NEW_ID = '2026-12-28';
// Accounts made after this already started on the new app.
const RELEASED_AT = '2026-12-28T16:00:00Z';

const ICON = {
  live:     '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8"/><path d="M9 2h6"/>',
  hill:     '<path d="M2.5 19l6-10 3.5 5.5L15 10l6.5 9z"/>',
  route:    '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>',
};

// The headline: a picture for each place, which opens TrainerCycle World on that ride.
const PLACES = [
  { name:'Mallorca', ride:'cap-de-formentor', img:'whatsnew-mallorca.webp', alt:'A rider on the cliff road to the Formentor lighthouse, with the sea behind',
    text:'Sa Calobra, Formentor and the coast to Andratx' },
  { name:'Broughton', ride:'low-villages', img:'whatsnew-broughton.webp', alt:'A group of club riders passing the Red Lion Inn in Broughton',
    text:'Four club rides, with other riders for company' },
];

const ITEMS = [
  { icon:'hill', title:'Your trainer follows the road',
    text:'Climbs feel as steep as the real ones, or make the hills easier.' },
  { icon:'route', title:'Choose your way',
    text:'Start anywhere, ride either direction, and pick your road where routes meet.' },
  { icon:'live', title:'Race your own best',
    text:'See your time against your best on every climb.' },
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
  box.innerHTML = CSS + '<p class="n-sub">TrainerCycle World puts you on real roads in 3D. Tap a picture to ride there, or find it any time under Start.</p>'
    + PLACES.map(p => '<a class="n-pic" href="world.html" data-ride="'+p.ride+'"><img src="'+p.img+'" width="840" height="378" alt="'+p.alt+'"><div><b>'+p.name+'</b><span>'+p.text+'</span></div></a>').join('')
    + '<div class="n-list">' + ITEMS.map(it => '<div class="n-item"><i class="n-ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[it.icon]+'</svg></i><div><b>'+it.title+'</b><span>'+it.text+'</span></div></div>').join('') + '</div>';
  // World opens on the ride it was last left on, so set that to the one in the picture (see pref in world-page.js).
  box.querySelectorAll('[data-ride]').forEach(a => a.addEventListener('click', () => { try { localStorage.setItem('tc_world_ride', a.dataset.ride); } catch(_){} }));
  await showSheet({ title:'New: ride Mallorca and Broughton in 3D', content:box, buttons:[{ label:'Got it', value:true, kind:'primary' }], dismissValue:true });
}
