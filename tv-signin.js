// Sign in on a TV by phone: the TV shows a QR code, the rider opens it on a phone that's signed in
// (tv.html) and says yes, and the TV signs itself in. The server side is the tv-signin edge function.
import qrcode from './qrcode-lib.js?v=1';

const LINK = 'https://trainercycle.com/tv.html?code=';
const EVERY_MS = 3000;
const MAX_CODES = 3; // each lasts ten minutes; after that wait for a press, so a TV left on doesn't ask all night

export const showCode = c => c.slice(0, 4) + '-' + c.slice(4);

function qrSvg(text){
  const qr = qrcode(0, 'M');
  qr.addData(text); qr.make();
  const n = qr.getModuleCount(), q = 4; // q: the white edge phones need
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += 'M' + (x+q) + ' ' + (y+q) + 'h1v1h-1z';
  return '<svg viewBox="0 0 '+(n+2*q)+' '+(n+2*q)+'" shape-rendering="crispEdges" role="img" aria-label="QR code to sign in with your phone"><path fill="#fff" d="M0 0h'+(n+2*q)+'v'+(n+2*q)+'H0z"/><path d="'+d+'"/></svg>';
}

const CSS = '<style>'
  + '#authGate.tvq .box{ max-width:min(880px, 94vw); padding:clamp(18px, 4vh, 40px) clamp(20px, 4vw, 48px); }'
  + '#authGate.tvq .back-home, #authGate.tvq img.logo{ display:none; }'
  + '.tq{ display:grid; grid-template-columns:auto 1fr; gap:clamp(20px, 4vw, 48px); align-items:center; text-align:left; }'
  + '.tq-code{ width:min(52vh, 36vw, 380px); aspect-ratio:1; border-radius:12px; overflow:hidden; background:#1D242D; display:flex; align-items:center; justify-content:center; }'
  + '.tq-code svg{ width:100%; height:100%; display:block; }'
  + '#authGate .tq .tq-code button{ width:auto; margin:0; padding:14px 22px; font-size:17px; }'
  + '#authGate .tq h2{ font-size:clamp(20px, 4.8vh, 32px); margin:0 0 .6em; }'
  + '.tq ol{ margin:0 0 1.1em; padding-left:1.3em; color:#E7ECF2; font-size:clamp(14px, 3vh, 20px); line-height:1.5; }'
  + '.tq ol li{ margin-bottom:.35em; }'
  + '#authGate .tq p{ font-size:clamp(12.5px, 2.5vh, 16px); margin:0 0 .9em; }'
  + '.tq p b{ color:#E7ECF2; white-space:nowrap; }'
  + '.tq .tq-n{ font-family:"JetBrains Mono", ui-monospace, monospace; letter-spacing:.06em; }'
  + '#authGate .tq .tq-say{ color:#45D6C4; min-height:1.4em; }'
  + '#authGate .tq .tq-other{ width:auto; display:inline-block; margin:0; padding:10px 16px; background:transparent; color:#E7ECF2; font-size:clamp(13px, 2.5vh, 16px); }'
  + '@media (max-width:600px){ .tq{ grid-template-columns:1fr; } .tq-code{ width:min(70vw, 300px); margin:0 auto; } }'
  + '</style>';

// Fills `el` with the QR code screen and signs this device in once the phone says yes. onOther is the
// "use a password" button. Returns a function that stops it.
export function showPhoneSignIn(supabase, el, onOther){
  let stopped = false, timer = 0, secret = null, codes = 0, busy = false, misses = 0;
  el.innerHTML = CSS + '<div class="tq"><div class="tq-code"></div><div>'
    + '<h2>Sign in with your phone</h2>'
    + '<ol><li>Point your phone\'s camera at the code.</li><li>Open the link it finds.</li><li>Tap <b>Sign in</b>.</li></ol>'
    + '<p class="tq-type" hidden>No camera? Open <b>trainercycle.com/tv</b> on your phone and type <b class="tq-n"></b></p>'
    + '<p class="tq-say" role="status"></p>'
    + '<button type="button" class="tq-other">Use Google or a password instead</button></div></div>';
  const $ = s => el.querySelector(s);
  const say = t => { $('.tq-say').textContent = t; };
  $('.tq-other').addEventListener('click', ()=>{ stop(); onOther(); });

  const call = async body => {
    const { data, error } = await supabase.functions.invoke('tv-signin', { body });
    if (error || !data) throw error || new Error('empty');
    return data;
  };
  const next = (fn, ms) => { clearTimeout(timer); if (!stopped) timer = setTimeout(fn, ms); };

  function button(label){
    $('.tq-code').innerHTML = '<button type="button" class="primary"></button>';
    const b = $('.tq-code button');
    b.textContent = label;
    b.addEventListener('click', ()=>{ codes = 0; start(); });
    $('.tq-type').hidden = true;
  }
  async function start(){
    secret = null; clearTimeout(timer);
    if (codes >= MAX_CODES){ say(''); button('Show a new code'); return; }
    codes++;
    $('.tq-code').textContent = ''; say('Getting a code…');
    try {
      const r = await call({ action:'start' });
      if (stopped) return;
      if (!r.code || !r.secret) throw new Error('no code');
      secret = r.secret; misses = 0;
      $('.tq-code').innerHTML = qrSvg(LINK + r.code);
      $('.tq-n').textContent = showCode(r.code);
      $('.tq-type').hidden = false;
      say('Waiting for your phone…');
      next(poll, EVERY_MS);
    } catch (e){
      if (stopped) return;
      console.error('Phone sign-in:', e);
      say('Couldn\'t get a code. Check the internet connection.'); button('Try again');
    }
  }
  async function poll(){
    if (stopped || busy || !secret) return;
    if (document.hidden){ next(poll, EVERY_MS); return; }
    busy = true;
    const mine = secret;
    try {
      const r = await call({ action:'poll', secret: mine });
      misses = 0;
      if (stopped || mine !== secret) return;
      if (r.state === 'approved'){
        secret = null; // the code is spent, whatever happens next
        say('Signing in…');
        const { error } = await supabase.auth.verifyOtp({ token_hash: r.token_hash, type:'email' });
        if (error) throw Object.assign(error, { spent:true });
        return; // the sign-in gate closes itself
      }
      if (r.state === 'waiting') next(poll, EVERY_MS); else start();
    } catch (e){
      if (stopped) return;
      console.error('Phone sign-in:', e);
      if (e && e.spent){ say('That didn\'t work.'); button('Try again'); return; }
      misses++;
      if (misses > 2) say('Connection trouble, still trying…');
      next(poll, EVERY_MS * Math.min(5, misses + 1));
    } finally { busy = false; }
  }
  function stop(){ stopped = true; clearTimeout(timer); }
  start();
  return stop;
}
