// The row of section buttons on long pages (Settings, How to use). The links are in the page; this marks the
// section being read, keeps its button in view, and scrolls to a section when its button is tapped.
export function wireJumpRow(row){
  const links = [...row.querySelectorAll('a[href^="#"]')];
  const at = links.map(a => document.getElementById(a.getAttribute('href').slice(1)));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const edge = () => row.offsetHeight + (parseFloat(getComputedStyle(row).top) || 0);
  let current = null, held = null, due = false;
  function mark(i){
    if (i === current) return;
    current = i;
    links.forEach((a, n) => { a.classList.toggle('on', n === i); if (n === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    const a = links[i];
    if (a) row.scrollTo({ left: a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  }
  function read(){
    due = false;
    const line = edge();
    row.classList.toggle('stuck', row.getBoundingClientRect().bottom <= line + 1 && window.scrollY > 0);
    if (held != null) return mark(held);      // the section asked for, even if the page is too short to reach it
    let i = 0;
    at.forEach((el, n) => { if (el && el.getBoundingClientRect().top <= line + 30) i = n; });
    mark(i);
  }
  const later = () => { if (!due){ due = true; requestAnimationFrame(read); } };
  window.addEventListener('scroll', later, { passive:true });
  window.addEventListener('resize', later);
  ['wheel', 'touchmove', 'keydown'].forEach(ev => window.addEventListener(ev, () => { held = null; }, { passive:true }));
  row.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const i = links.indexOf(a); if (!at[i]) return;
    e.preventDefault();
    held = i;
    history.replaceState(history.state, '', a.getAttribute('href'));
    window.scrollTo({ top: at[i].getBoundingClientRect().top + window.scrollY - edge() - 12, behavior: calm ? 'auto' : 'smooth' });
    later();
  });
  read();
}
