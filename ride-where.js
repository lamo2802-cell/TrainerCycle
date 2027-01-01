// "Ride it" on a workout asks where: Live Ride, or TrainerCycle World, whose start page then asks which road.
// Importing this is enough for links: any link to live.html?load=... on the page asks first. Buttons call rideWorkout().
import { showSheet } from './sheet.js?v=4';

// FTP tests end when you can't go on, and only Live Ride knows how to do that (see world-picker.js)
const LIVE_ONLY = /ramp-test|ftptest|8min-test/;
const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
const PLACES = [
  { id:'live', name:'Live Ride', text:'Your numbers and the workout, full screen', icon:'<circle cx="6" cy="16.5" r="3.7"/><circle cx="18" cy="16.5" r="3.7"/><path d="M6 16.5l3.6-7h5.2l3.2 7M9.6 9.5l3.1 7h-6.7M14.8 9.5l-2.1 7M14.8 9.5l-.8-2.7h2.3M8.4 7.3h2.5"/>' },
  { id:'world', name:'TrainerCycle World', text:'The same workout on real roads in 3D. Choose where next', icon:'<path d="M2.5 19l6-10 3.5 5.5L15 10l6.5 9z"/><circle cx="17" cy="5.5" r="1.8"/>' },
];
const CSS = `<style>
.rw{ display:grid; gap:10px; margin-top:12px; }
.tc-sheet .rw button{ display:flex; align-items:center; gap:14px; width:100%; min-height:72px; margin:0; padding:12px 14px; text-align:left; background:#1D242D; border:1px solid #2A323D; border-radius:12px; color:#E7ECF2; font:inherit; cursor:pointer; }
.tc-sheet .rw button:hover{ background:#242D38; border-color:#45D6C4; } .tc-sheet .rw button:focus-visible{ outline:2px solid #45D6C4; outline-offset:2px; }
.rw i{ flex:none; width:42px; height:42px; border-radius:11px; background:rgba(69,214,196,.12); display:grid; place-items:center; }
.rw svg{ width:25px; height:25px; fill:none; stroke:#45D6C4; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
.rw b{ display:block; font-size:15.5px; font-weight:600; line-height:1.3; } .rw span span{ display:block; margin-top:2px; font-size:13px; line-height:1.4; color:#A3AEBB; }
</style>`;

let asking = false;
// href: the Live Ride link, live.html?load=...; the World takes the same ?load=&plan=&day=
async function choose(href){
  if (asking) return; asking = true;
  const box = document.createElement('div'); box.className = 'rw';
  box.innerHTML = CSS + PLACES.map(p => '<button type="button" data-sheet-value="'+p.id+'"><i>'+svg(p.icon)+'</i><span><b>'+p.name+'</b><span>'+p.text+'</span></span></button>').join('');
  const v = await showSheet({ title:'Where do you want to ride?', content:box, buttons:[{ label:'Cancel', value:'' }], dismissValue:'' });
  asking = false; if (v) location.href = v === 'world' ? href.replace('live.html', 'world.html') : href;
}
const asks = href => /(^|\/)live\.html\?load=/.test(href) && !LIVE_ONLY.test(href) && navigator.onLine !== false; // the World's roads need a connection

export function rideWorkout(id){
  const href = 'live.html?load=' + encodeURIComponent(id); if (asks(href)) choose(href); else location.href = href;
}
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !asks(a.getAttribute('href'))) return;
  e.preventDefault(); choose(a.getAttribute('href'));
}, true);
