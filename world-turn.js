// The question at a junction: every way on as a button, from left to right, with the way the ride goes by itself picked.
// Tap one, or use the arrow keys: left and right move along the ways, up keeps to the ride. Doing nothing keeps to it too.
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/></svg>', BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 20V10a5 5 0 0 1 10 0v6M13 12.5l4 4 4-4"/></svg>', LAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.2-5.1M17.5 2.5v4.6h-4.6"/></svg>';
const far = m => m < 950 ? Math.round(m / 50) * 50+' m' : m < 9950 ? (m / 1000).toFixed(1)+' km' : Math.round(m / 1000)+' km';

export class TurnPanel {
  constructor(el){ this.el = el; el.innerHTML = '<p role="status"><b></b><span></span></p><div role="group" aria-label="Which way?"></div>'; this.head = el.querySelector('b'); this.note = el.querySelector('span'); this.row = el.querySelector('div'); this.at = null; }
  // the ways to show: where the ride itself ends here, carrying on means turning round, or another lap
  open(J, ride){
    this.at = J; const loop = !!ride.w.route.ride.loop; this.ways = J.ways.some(w => w.stay) ? J.ways : [...J.ways, { stay:true, name:loop ? 'Another lap' : 'Turn round', icon:loop ? LAP : BACK }]; this.row.innerHTML = ''; this.el.style.setProperty('--n', this.ways.length); this.said = '';
    this.buttons = this.ways.map(w => { const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('b'), s = document.createElement('span'); b.type = 'button'; i.innerHTML = w.icon || ARROW; if (!w.icon) i.style.transform = 'rotate('+Math.round(w.angle * 180 / Math.PI)+'deg)'; t.textContent = w.name; s.textContent = [w.far && far(w.far), w.via && 'by '+w.via, w.stay && !w.icon && 'your ride'].filter(Boolean).join(' · '); b.append(i, t, s); b.addEventListener('click', () => { this.pick(w, ride); b.blur(); }); this.row.append(b); return b; }); this.mark(); this.el.classList.add('on');
  }
  get chosen(){ return this.at.pick || this.ways.find(w => w.stay); }
  mark(){ const c = this.chosen; this.buttons.forEach((b, i) => { b.setAttribute('aria-pressed', String(this.ways[i] === c)); b.disabled = !!this.ways[i].failed; }); this.last = c; }
  pick(w, ride){ if (!this.at || w.failed) return; ride.choose(w); this.mark(); }
  key(k, ride){
    if (!this.at || !{ ArrowLeft:1, ArrowRight:1, ArrowUp:1 }[k]) return false; const can = this.ways.filter(w => !w.failed), i = can.indexOf(this.chosen), n = k === 'ArrowUp' ? can.find(w => w.stay) : can[Math.max(0, Math.min(can.length - 1, i + (k === 'ArrowLeft' ? -1 : 1)))]; if (n && n !== this.chosen) this.pick(n, ride); return true;
  }
  close(){ if (!this.at) return; this.at = null; this.el.classList.remove('on'); }
  update(ride){
    const J = ride.junction; if (!J || !J.ways.length){ this.close(); return false; } if (J !== this.at) this.open(J, ride); if (this.chosen !== this.last || this.ways.some((w, i) => !!w.failed !== this.buttons[i].disabled)) this.mark();
    const h = 'Junction in '+Math.max(10, Math.round(J.away / 10) * 10)+' m', c = this.chosen, n = this.ways.some(w => w.failed) ? 'That road couldn\'t load' : c.stay ? 'Which way?' : 'Turning for '+c.name; if (h !== this.said){ this.said = h; this.head.textContent = h; } if (this.note.textContent !== n) this.note.textContent = n; return true;
  }
}
