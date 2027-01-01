import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { mountAppNav } from './app-nav.js?v=11';

// Sign-ins last an hour before they're renewed, which needs the internet. Offline, an expired one is read
// as still good so the app opens with what's saved on the device; the stored copy isn't changed, so it's
// renewed as normal once the connection is back.
const authStorage = {
  getItem(k){
    const v = localStorage.getItem(k);
    if (!v || navigator.onLine !== false) return v;
    try {
      const s = JSON.parse(v), soon = Math.floor(Date.now()/1000) + 3600;
      if (s && s.expires_at && s.expires_at < soon) return JSON.stringify(Object.assign(s, { expires_at: soon }));
    } catch(_){}
    return v;
  },
  setItem(k, v){ localStorage.setItem(k, v); },
  removeItem(k){ localStorage.removeItem(k); }
};

// Who the login saved on this device belongs to, before it has been checked. Only for what to show first.
function savedUser(){
  try {
    const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k));
    return (k && JSON.parse(localStorage.getItem(k)).user) || null;
  } catch(_){ return null; }
}
// The navigation is there from the start on app pages, instead of dropping in once the login is checked.
if (document.documentElement.classList.contains('has-appnav') && savedUser()) mountAppNav({ user: savedUser(), early: true });

export function createSupabaseClient(){
  const supabase = createClient(
    'https://uqevjhysxzkivmjwggvu.supabase.co',
    'sb_publishable_SXXjaHNm8mfF8ZHUpYU9QQ_EJjq_E46',
    { auth: { storage: authStorage } }
  );
  supabase.auth.onAuthStateChange(event=>{
    if (event === 'SIGNED_OUT' && window.caches) caches.delete('tc-data-v1').catch(()=>{}); // the offline copy of their data
    if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') setTimeout(warmOffline, 8000);
  });
  offlineNote();
  return supabase;
}

// Ask the service worker to save the main pages for use without internet, at most twice a day.
function warmOffline(){
  try {
    if (!('serviceWorker' in navigator) || navigator.onLine === false || (navigator.connection && navigator.connection.saveData)) return;
    if (Date.now() - Number(localStorage.getItem('tc_warmed') || 0) < 12*3600*1000) return;
    navigator.serviceWorker.ready.then(reg=>{
      if (!reg.active) return;
      reg.active.postMessage({ type:'warm' });
      localStorage.setItem('tc_warmed', String(Date.now()));
    });
  } catch(_){}
}

// A small line at the top while there's no internet.
function offlineNote(){
  const show = ()=>{
    let el = document.getElementById('offlineNote');
    if (navigator.onLine !== false){ if (el) el.remove(); return; }
    if (el || !document.body) return;
    el = document.createElement('div');
    el.id = 'offlineNote';
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed; left:50%; transform:translateX(-50%); top:calc(env(safe-area-inset-top, 0px) + 6px); z-index:840; background:#2A2416; border:1px solid #E8B93D; color:#F1CF74; border-radius:20px; padding:5px 14px; font:600 12px/1.4 Inter,-apple-system,"Segoe UI",sans-serif; white-space:nowrap; pointer-events:none;';
    el.textContent = 'No internet · showing what\'s saved here';
    document.body.appendChild(el);
  };
  window.addEventListener('online', show);
  window.addEventListener('offline', show);
  show();
}

const GOOGLE_CLIENT_ID = '452232016404-njma4hqk5ut7587daeipq9sgcrk8fube.apps.googleusercontent.com';

function generateNonce(){
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr, b => b.toString(16).padStart(2,'0')).join('');
}
async function sha256Hex(input){
  const enc = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(hashBuffer)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

let gisScriptPromise = null;
function loadGoogleScript(){
  if (gisScriptPromise) return gisScriptPromise;
  gisScriptPromise = new Promise((resolve, reject)=>{
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google script'));
    document.head.appendChild(script);
    setTimeout(()=>reject(new Error('Timed out loading Google script')), 3000);
  });
  return gisScriptPromise;
}

// Renders Google's own Sign In With Google button into containerEl, so the whole sign-in exchange
// happens directly between the browser and Google (no Supabase redirect involved) - this is what
// keeps Google's own screen naming trainercycle.com instead of the raw Supabase project address.
// Calls onSignedIn(idToken, rawNonce) once the user completes sign-in via Google's button.
// Returns true if the button rendered successfully, false if the caller should fall back to the
// existing redirect-based flow instead (e.g. Google's script was blocked or failed to load).
export async function tryRenderGoogleButton(containerEl, onSignedIn, onError){
  try {
    await loadGoogleScript();
    if (!window.google || !window.google.accounts || !window.google.accounts.id) throw new Error('Google Identity Services unavailable');
    const rawNonce = generateNonce();
    const hashedNonce = await sha256Hex(rawNonce);
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (response)=>{
        try { await onSignedIn(response.credential, rawNonce); }
        catch(e){ onError(e); }
      },
      nonce: hashedNonce
    });
    window.google.accounts.id.renderButton(containerEl, { theme:'outline', size:'large', width:260, text:'signin_with', shape:'rectangular' });
    return true;
  } catch(e){
    console.error('Google Identity Services unavailable, falling back to redirect sign-in:', e);
    return false;
  }
}

// Shares one signInWithIdToken call site for both sign-in entry points (the shared gate and Home's
// own hero card), so the nonce/error handling only needs to be right in one place.
export async function signInWithGoogleIdToken(supabase, idToken, nonce){
  return supabase.auth.signInWithIdToken({ provider:'google', token: idToken, nonce });
}

// Shared password-strength rule, used by both signup and the reset-password page so the
// requirements shown to the user always match what's actually enforced.
export function passwordRequirements(pw){
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw)
  };
}
export function passwordValid(pw){
  const r = passwordRequirements(pw);
  return r.length && r.upper && r.lower && r.number && r.symbol;
}
// Renders a password input with a show/hide eye toggle button, so people can check what they typed.
export function passwordFieldHtml(id, placeholder, autocomplete){
  return '<div style="position:relative; margin-bottom:10px;">' +
    '<input type="password" id="'+id+'" placeholder="'+placeholder+'" autocomplete="'+autocomplete+'" style="margin-bottom:0; padding-right:38px;">' +
    '<button type="button" data-toggle-pw="'+id+'" style="position:absolute; right:4px; top:0; bottom:0; width:34px; padding:0; margin:0; background:transparent; border:none; color:#8C97A6; font-size:16px; cursor:pointer; display:flex; align-items:center; justify-content:center;">👁</button>' +
    '</div>';
}
function passwordChecklistHtml(id){
  return '<ul id="'+id+'" style="text-align:left; font-size:11.5px; color:#8C97A6; margin:2px 0 12px; padding-left:18px; list-style:none;">' +
    '<li data-req="length">○ At least 8 characters</li>' +
    '<li data-req="upper">○ One uppercase letter</li>' +
    '<li data-req="lower">○ One lowercase letter</li>' +
    '<li data-req="number">○ One number</li>' +
    '<li data-req="symbol">○ One symbol</li>' +
    '</ul>';
}
function updatePasswordChecklist(listId, pw){
  const r = passwordRequirements(pw);
  Object.keys(r).forEach(k=>{
    const li = document.querySelector('#'+listId+' [data-req="'+k+'"]');
    if (!li) return;
    li.textContent = (r[k] ? '✓ ' : '○ ') + li.textContent.slice(2);
    li.style.color = r[k] ? '#45D6C4' : '#8C97A6';
  });
}

// Records marketing-email consent (or its absence) with a timestamp, in the same settings table
// used for FTP/weight/etc, so there's an auditable record of when/whether it was given.
export async function saveMarketingConsent(supabase, userId, consented){
  return supabase.from('settings').upsert(
    { user_id:userId, key:'marketing_consent', value:{ v:consented, consented_at:new Date().toISOString() }, updated_at:new Date().toISOString() },
    { onConflict:'user_id,key' }
  );
}

// TVs, and Amazon's Silk browser however it describes itself. ?tv=1 / ?tv=0 on the strength page is
// remembered in tc_tv and wins.
function isTv(){
  let forced = null;
  try { forced = localStorage.getItem('tc_tv'); } catch(_){}
  if (forced === '1' || forced === '0') return forced === '1';
  return /AFT[A-Z0-9]|Silk\/|Android TV|GoogleTV|SMART-TV|SmartTV|Tizen|Web0S|webOS|BRAVIA|HbbTV|CrKey/i.test(navigator.userAgent);
}

// Shows a full-screen sign-in gate until the user is authenticated, then resolves with the user object.
export function requireAuth(supabase){
  return new Promise((resolve)=>{
    let resolved = false;
    const gate = document.createElement('div');
    gate.id = 'authGate';
    gate.innerHTML =
      '<style>' +
      '#authGate{ position:fixed; inset:0; background:#10141A; z-index:1000; display:flex; align-items:center; justify-content:center; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; overflow-y:auto; padding:20px 0; }' +
      '#authGate .box{ background:#171D25; border:1px solid #2A323D; border-radius:12px; padding:32px; max-width:340px; width:90%; text-align:center; margin:auto; }' +
      '#authGate img.logo{ width:56px; height:56px; border-radius:12px; margin-bottom:14px; }' +
      '#authGate h2{ color:#E7ECF2; font-size:18px; margin:0 0 6px; }' +
      '#authGate p{ color:#8C97A6; font-size:13px; margin:0 0 20px; line-height:1.4; }' +
      '#authGate input[type=email], #authGate input[type=password], #authGate input[type=text]{ width:100%; box-sizing:border-box; padding:10px; margin-bottom:10px; border-radius:6px; border:1px solid #2A323D; background:#1D242D; color:#E7ECF2; font-size:13.5px; }' +
      '#authGate label.consent{ display:flex; align-items:flex-start; gap:8px; text-align:left; font-size:12px; color:#8C97A6; margin-bottom:14px; cursor:pointer; }' +
      '#authGate label.consent input{ margin-top:2px; flex-shrink:0; }' +
      '#authGate button{ width:100%; padding:11px; border-radius:6px; border:1px solid #2A323D; background:#fff; color:#1F1F1F; font-weight:600; font-size:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; margin-bottom:10px; }' +
      '#authGate button.primary{ background:#45D6C4; color:#08211E; border-color:#45D6C4; }' +
      '#authGate button:disabled{ opacity:.5; cursor:not-allowed; }' +
      '#authGate .msg{ color:#8C97A6; font-size:12px; margin-top:4px; min-height:16px; }' +
      '#authGate .msg.error{ color:#E5484D; }' +
      '#authGate .divider{ display:flex; align-items:center; gap:10px; color:#8C97A6; font-size:11.5px; margin:14px 0; }' +
      '#authGate .divider::before, #authGate .divider::after{ content:""; flex:1; height:1px; background:#2A323D; }' +
      '#authGate .switch{ font-size:12.5px; color:#8C97A6; margin-top:6px; }' +
      '#authGate .switch a{ color:#45D6C4; cursor:pointer; text-decoration:underline; }' +
      '#authGate .back-home{ display:block; text-align:left; font-size:12.5px; color:#8C97A6; text-decoration:none; margin-bottom:16px; cursor:pointer; }' +
      '#authGate .back-home:hover{ color:#45D6C4; }' +
      '</style>' +
      '<div class="box">' +
      '<a class="back-home" id="authBackHome">← Back to Home</a>' +
      '<img class="logo" src="logo.svg" alt="TrainerCycle">' +

      '<div id="viewSignin">' +
      '<h2>Sign in to TrainerCycle</h2>' +
      '<p>Sign in to continue.</p>' +
      '<div id="siBody" style="display:flex; flex-direction:column;">' +
      '<div id="siGoogleBlock" style="order:0;">' +
      '<p id="siGoogleHint" style="font-size:12px; color:#45D6C4; font-weight:600; margin-bottom:6px;">For quicker sign in, use Google</p>' +
      '<div id="authGoogleBtnContainer" style="display:flex; justify-content:center; min-height:40px;"></div>' +
      '<button id="authGoogleBtn" style="display:none;">' +
      '<svg width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.7-3.87 2.7-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.83.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58z"/></svg>' +
      'Use Google' +
      '</button>' +
      '</div>' +
      '<div class="divider" id="siDivider" style="order:1;">or use a password</div>' +
      '<div id="siEmailBlock" style="order:2;">' +
      '<input type="email" id="siEmail" placeholder="Email" autocomplete="email">' +
      passwordFieldHtml('siPassword', 'Password', 'current-password') +
      '<button class="primary" id="siSubmit" style="background:#45D6C4;color:#08211E;border-color:#45D6C4;">Sign In</button>' +
      '</div>' +
      '</div>' +
      '<div class="switch"><a id="gotoForgot">Forgot password?</a></div>' +
      '<div class="switch" id="siPhone"><a id="gotoPhone">Sign in with your phone</a></div>' +
      '<div class="switch">No account? <a id="gotoSignup">Sign up</a></div>' +
      '<div class="msg" id="siMsg"></div>' +
      '</div>' +

      '<div id="viewPhone" style="display:none;"></div>' +

      '<div id="viewSignup" style="display:none;">' +
      '<h2>Create your account</h2>' +
      '<p>New subscribers get 7 days free, then £4.99/month.</p>' +
      '<p style="font-size:12px; color:#45D6C4; font-weight:600; margin-bottom:6px;">For quicker sign up, use Google</p>' +
      '<div id="authGoogleBtnContainer2" style="display:flex; justify-content:center; min-height:40px;"></div>' +
      '<button id="authGoogleBtn2" style="display:none;">' +
      '<svg width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.7-3.87 2.7-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.83.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.98v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.98A9 9 0 0 0 0 9c0 1.45.35 2.83.98 4.03l2.97-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .98 4.97l2.97 2.33C4.66 5.17 6.65 3.58 9 3.58z"/></svg>' +
      'Use Google' +
      '</button>' +
      '<p style="font-size:11px; margin:-4px 0 14px; color:#8C97A6;">By continuing with Google, you agree to our <a href="terms.html" target="_blank" style="color:#45D6C4;">Terms of Service</a> and <a href="privacy.html" target="_blank" style="color:#45D6C4;">Privacy Policy</a>.</p>' +
      '<div class="divider">or</div>' +
      '<input type="email" id="suEmail" placeholder="Email" autocomplete="email">' +
      passwordFieldHtml('suPassword', 'Password', 'new-password') +
      passwordFieldHtml('suPasswordConfirm', 'Confirm password', 'new-password') +
      passwordChecklistHtml('suChecklist') +
      '<label class="consent"><input type="checkbox" id="suTerms">I agree to the <a href="terms.html" target="_blank" style="color:#45D6C4;">Terms of Service</a> and <a href="privacy.html" target="_blank" style="color:#45D6C4;">Privacy Policy</a>.</label>' +
      '<label class="consent"><input type="checkbox" id="suMarketing">I\'d like to receive occasional training tips and updates from TrainerCycle by email. You can change this anytime in Settings.</label>' +
      '<button class="primary" id="suSubmit" style="background:#45D6C4;color:#08211E;border-color:#45D6C4;">Create Account</button>' +
      '<div class="switch">Already have an account? <a id="gotoSignin">Sign in</a></div>' +
      '<div class="msg" id="suMsg"></div>' +
      '</div>' +

      '<div id="viewForgot" style="display:none;">' +
      '<h2>Reset your password</h2>' +
      '<p>Enter your email and we\'ll send you a reset link.</p>' +
      '<input type="email" id="fpEmail" placeholder="Email" autocomplete="email">' +
      '<button class="primary" id="fpSubmit" style="background:#45D6C4;color:#08211E;border-color:#45D6C4;">Send Reset Link</button>' +
      '<div class="switch"><a id="gotoSigninFromForgot">Back to sign in</a></div>' +
      '<div class="msg" id="fpMsg"></div>' +
      '</div>' +

      '<div id="viewCheckEmail" style="display:none;">' +
      '<div style="font-size:40px; margin-bottom:6px;">📬</div>' +
      '<h2>Check your email</h2>' +
      '<p>We\'ve sent a confirmation link to <b id="checkEmailAddress" style="color:#E7ECF2;"></b>. Click the link to activate your account, then come back and sign in.</p>' +
      '<div class="switch"><a id="gotoSigninFromCheck">Back to sign in</a></div>' +
      '</div>' +

      '</div>';
    // With a saved login, stay out of sight while it's checked, so the sign-in box doesn't flash on every page.
    if (savedUser()){ gate.style.visibility = 'hidden'; setTimeout(showGate, 6000); }
    function showGate(){ gate.style.visibility = ''; }
    document.body.appendChild(gate);

    document.getElementById('authBackHome').addEventListener('click', ()=>{
      const path = window.location.pathname;
      const onHome = path === '/' || path.endsWith('/index.html');
      if (onHome){ if (stopPhone) stopPhone(); gate.remove(); }
      else window.location.href = 'index.html';
    });

    gate.addEventListener('click', (e)=>{
      const btn = e.target.closest('[data-toggle-pw]');
      if (!btn) return;
      const input = document.getElementById(btn.dataset.togglePw);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.textContent = input.type === 'password' ? '👁' : '🙈';
    });

    // On a TV, Google's sign-in often won't open and typing with a remote is slow, so it starts on a QR
    // code to approve from a phone (tv-signin.js). Other big screens get it as a link.
    let stopPhone = null;
    async function phoneSignIn(){
      showView('phone');
      gate.classList.add('tvq');
      const back = ()=>{ stopPhone = null; gate.classList.remove('tvq'); showView('signin'); };
      try {
        const { showPhoneSignIn } = await import('./tv-signin.js?v=1');
        if (!resolved && gate.classList.contains('tvq')) stopPhone = showPhoneSignIn(supabase, document.getElementById('viewPhone'), back);
      } catch(e){ console.error('Phone sign-in did not load:', e); back(); }
    }
    document.getElementById('gotoPhone').addEventListener('click', phoneSignIn);
    if (window.innerWidth < 700 && !isTv()) document.getElementById('siPhone').style.display = 'none';

    function showView(name){
      ['Phone','Signin','Signup','Forgot','CheckEmail'].forEach(v=>{
        document.getElementById('view'+v).style.display = (v.toLowerCase()===name) ? 'block' : 'none';
      });
    }
    document.getElementById('gotoSignup').addEventListener('click', ()=>showView('signup'));
    // In the Android (Play) app, show the email + password form first and Google underneath.
    // Google's app reviewers get a test account with email/password, and "Use Google" being the
    // first thing on screen led them to sign in with their own Google account instead.
    if (isPlayApp()){
      document.getElementById('siEmailBlock').style.order = '0';
      document.getElementById('siDivider').style.order = '1';
      document.getElementById('siDivider').textContent = 'or use Google';
      document.getElementById('siGoogleBlock').style.order = '2';
      document.getElementById('siGoogleHint').style.display = 'none';
    }
    document.getElementById('gotoSignin').addEventListener('click', ()=>showView('signin'));
    document.getElementById('gotoForgot').addEventListener('click', ()=>showView('forgot'));
    document.getElementById('gotoSigninFromForgot').addEventListener('click', ()=>showView('signin'));
    document.getElementById('gotoSigninFromCheck').addEventListener('click', ()=>showView('signin'));

    // Google button - rendered twice (sign-in view and sign-up view do the exact same thing;
    // Google itself doesn't distinguish "signup" from "signin", it just authenticates).
    async function setupGoogle(containerId, btnId){
      const rendered = await tryRenderGoogleButton(
        document.getElementById(containerId),
        async (idToken, nonce)=>{
          const { error } = await signInWithGoogleIdToken(supabase, idToken, nonce);
          if (error){ document.getElementById('siMsg').textContent = 'Error: ' + error.message; }
        },
        ()=>{ document.getElementById('siMsg').textContent = 'Sign-in failed — try again.'; }
      );
      const fallback = document.getElementById(btnId); // gone if they were signed in already
      if (!rendered && fallback) fallback.style.display = 'flex';
    }
    setupGoogle('authGoogleBtnContainer', 'authGoogleBtn');
    setupGoogle('authGoogleBtnContainer2', 'authGoogleBtn2');
    [ 'authGoogleBtn', 'authGoogleBtn2' ].forEach(id=>{
      document.getElementById(id).addEventListener('click', async ()=>{
        const btn = document.getElementById(id);
        btn.disabled = true;
        const { error } = await supabase.auth.signInWithOAuth({ provider:'google', options:{ redirectTo: window.location.href } });
        if (error){ document.getElementById('siMsg').textContent = 'Error: ' + error.message; btn.disabled = false; }
      });
    });

    // Sign in with email/password
    document.getElementById('siSubmit').addEventListener('click', async ()=>{
      const email = document.getElementById('siEmail').value.trim();
      const password = document.getElementById('siPassword').value;
      const msg = document.getElementById('siMsg');
      msg.className = 'msg'; msg.textContent = '';
      if (!email || !password){ msg.className='msg error'; msg.textContent = 'Enter your email and password.'; return; }
      const btn = document.getElementById('siSubmit');
      btn.disabled = true;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error){
        msg.className='msg error';
        msg.textContent = error.message + ' If you originally signed up with Google, use the Google button above instead of a password.';
        btn.disabled = false;
      }
    });

    // Live password checklist on signup
    document.getElementById('suPassword').addEventListener('input', (e)=>{
      updatePasswordChecklist('suChecklist', e.target.value);
    });

    // Sign up with email/password
    document.getElementById('suSubmit').addEventListener('click', async ()=>{
      const email = document.getElementById('suEmail').value.trim();
      const password = document.getElementById('suPassword').value;
      const passwordConfirm = document.getElementById('suPasswordConfirm').value;
      const marketing = document.getElementById('suMarketing').checked;
      const agreedTerms = document.getElementById('suTerms').checked;
      const msg = document.getElementById('suMsg');
      msg.className = 'msg'; msg.textContent = '';
      if (!email){ msg.className='msg error'; msg.textContent = 'Enter your email.'; return; }
      if (!agreedTerms){ msg.className='msg error'; msg.textContent = 'You need to agree to the Terms of Service and Privacy Policy to continue.'; return; }
      if (!passwordValid(password)){ msg.className='msg error'; msg.textContent = 'Password doesn\'t meet the requirements above.'; return; }
      if (password !== passwordConfirm){ msg.className='msg error'; msg.textContent = 'Passwords don\'t match.'; return; }
      const btn = document.getElementById('suSubmit');
      btn.disabled = true;
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error){ msg.className='msg error'; msg.textContent = error.message; btn.disabled = false; return; }
      // Supabase deliberately returns a fake, session-less "success" for an email that's already
      // registered (to prevent account enumeration) - session is null either way, so the only
      // reliable signal is an empty identities array, which only happens on the already-exists path.
      const alreadyExists = data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
      if (alreadyExists){
        msg.className = 'msg error';
        msg.innerHTML = 'An account already exists for that email. <a id="suGotoSigninInline" style="color:#45D6C4; cursor:pointer; text-decoration:underline;">Sign in instead</a>, or use "Forgot password?" if you don\'t remember it.';
        document.getElementById('suGotoSigninInline').addEventListener('click', ()=>{
          document.getElementById('siEmail').value = email;
          showView('signin');
        });
        btn.disabled = false;
        return;
      }
      if (data && data.user){
        try { await saveMarketingConsent(supabase, data.user.id, marketing); } catch(e){ /* non-fatal */ }
      }
      if (data && data.session){
        // Email confirmation is off - signed in immediately, gate will close via onAuthStateChange
      } else {
        document.getElementById('checkEmailAddress').textContent = email;
        showView('checkemail');
      }
    });

    // Forgot password
    document.getElementById('fpSubmit').addEventListener('click', async ()=>{
      const email = document.getElementById('fpEmail').value.trim();
      const msg = document.getElementById('fpMsg');
      msg.className = 'msg'; msg.textContent = '';
      if (!email){ msg.className='msg error'; msg.textContent = 'Enter your email.'; return; }
      const btn = document.getElementById('fpSubmit');
      btn.disabled = true;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/reset-password.html'
      });
      btn.disabled = false;
      // Supabase deliberately doesn't reveal whether the email exists, to prevent user enumeration -
      // show the same message either way.
      msg.style.color = '#45D6C4';
      msg.textContent = 'If an account exists for that email, a reset link is on its way.';
    });

    function done(user){
      if (resolved) return;
      resolved = true;
      if (stopPhone) stopPhone();
      gate.remove();
      resolve(user);
    }

    supabase.auth.onAuthStateChange((event, session)=>{
      if (session) done(session.user);
    });

    supabase.auth.getSession().then(({data:{session}})=>{
      if (session) return done(session.user);
      showGate();
      if (isTv()) phoneSignIn();
    }, showGate);
  });
}

// Shows a compact user badge (avatar + name/email) fixed top-right; click to sign out.
export function addUserBadge(supabase, user){
  const badge = document.createElement('div');
  badge.id = 'userBadge';
  badge.title = 'Click to sign out';

  const style = document.createElement('style');
  style.textContent =
    '#userBadge{ position:fixed; top:14px; right:14px; z-index:50; display:flex; align-items:center; gap:8px; background:#171D25; border:1px solid #2A323D; border-radius:24px; padding:5px 12px 5px 5px; cursor:pointer; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }' +
    '#userBadge:hover{ border-color:#45D6C4; }' +
    '#userBadge .avatar{ width:28px; height:28px; border-radius:50%; background:#45D6C4; color:#08211E; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:13px; overflow:hidden; flex-shrink:0; }' +
    '#userBadge .avatar img{ width:100%; height:100%; object-fit:cover; }' +
    '#userBadge .label{ color:#E7ECF2; font-size:12.5px; max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }' +
    '@media (max-width:480px){ #userBadge .label{ display:none; } #userBadge{ padding:5px; } }';
  badge.appendChild(style);

  const avatarUrl = user.user_metadata && user.user_metadata.avatar_url;
  const label = (user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name)) || user.email || 'Account';

  const avatarEl = document.createElement('span');
  avatarEl.className = 'avatar';
  if (avatarUrl){
    const img = document.createElement('img');
    img.src = avatarUrl;
    img.alt = '';
    avatarEl.appendChild(img);
  } else {
    avatarEl.textContent = (label || '?').trim().charAt(0).toUpperCase();
  }

  const labelEl = document.createElement('span');
  labelEl.className = 'label';
  labelEl.textContent = label;

  badge.appendChild(avatarEl);
  badge.appendChild(labelEl);

  badge.addEventListener('click', async ()=>{
    if (confirm('Sign out of TrainerCycle?')){
      await supabase.auth.signOut();
      location.reload();
    }
  });
  document.body.appendChild(badge);
}

function showWelcomeMessage(){
  const el = document.createElement('div');
  el.id = 'welcomeToast';
  el.innerHTML =
    '<style>' +
    '#welcomeToast{ position:fixed; inset:0; background:rgba(16,20,26,0.75); z-index:1001; display:flex; align-items:center; justify-content:center; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; padding:20px; }' +
    '#welcomeToast .box{ background:#171D25; border:1px solid #45D6C4; border-radius:12px; padding:32px; max-width:360px; width:100%; text-align:center; }' +
    '#welcomeToast img{ width:56px; height:56px; border-radius:12px; margin-bottom:14px; }' +
    '#welcomeToast h2{ color:#E7ECF2; font-size:19px; margin:0 0 8px; }' +
    '#welcomeToast p{ color:#8C97A6; font-size:13.5px; margin:0 0 20px; line-height:1.5; }' +
    '#welcomeToast button{ width:100%; padding:11px; border-radius:6px; border:1px solid #45D6C4; background:#45D6C4; color:#08211E; font-weight:600; font-size:14px; cursor:pointer; }' +
    '</style>' +
    '<div class="box">' +
    '<img src="logo.svg" alt="TrainerCycle">' +
    '<h2>Welcome to TrainerCycle 🎉</h2>' +
    '<p>Your free trial has started — nothing is charged for 7 days. Connect your trainer in Live Ride, or pick a strength session.</p>' +
    '<button id="welcomeCloseBtn">Let\'s go</button>' +
    '</div>';
  document.body.appendChild(el);
  document.getElementById('welcomeCloseBtn').addEventListener('click', ()=> el.remove());
}

// ---- Google Play Billing (Android app only) ----
// Inside the Android app (a Trusted Web Activity), subscriptions must be sold through Google Play
// rather than Stripe. The app is launched with a referrer of android-app://<package>, which we
// remember because the referrer is only present on the first page load of a session.
const PLAY_PACKAGE = 'com.trainercycle.app';
const PLAY_SKU = 'trainercycle_monthly';
const PLAY_BILLING_URL = 'https://play.google.com/billing';
export const PLAY_MANAGE_URL = 'https://play.google.com/store/account/subscriptions?sku=' + PLAY_SKU + '&package=' + PLAY_PACKAGE;

export function isPlayApp(){
  try {
    if (document.referrer && document.referrer.indexOf('android-app://' + PLAY_PACKAGE) === 0){
      localStorage.setItem('tc_play_app', '1');
    }
  } catch(_){}
  let remembered = false;
  try { remembered = localStorage.getItem('tc_play_app') === '1'; } catch(_){}
  return remembered && typeof window.getDigitalGoodsService === 'function';
}

async function startPlayPurchase(supabase, onError){
  let stage = '';
  try {
    const withTimeout = (p, ms, what)=> Promise.race([p, new Promise((_,rej)=> setTimeout(()=> rej(new Error(what + ' timed out')), ms))]);
    stage = 'connecting to Google Play';
    const service = await withTimeout(window.getDigitalGoodsService(PLAY_BILLING_URL), 15000, 'Connecting to Google Play');
    // Confirms the product exists and is purchasable before showing the Play purchase sheet.
    stage = 'loading the subscription';
    const details = await withTimeout(service.getDetails([PLAY_SKU]), 15000, 'Loading the subscription');
    if (!details || !details.length){
      onError('Subscription isn\'t available in Google Play yet — try again shortly.');
      return;
    }
    const request = new PaymentRequest(
      [{ supportedMethods: PLAY_BILLING_URL, data: { sku: PLAY_SKU } }],
      { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } }
    );
    stage = 'opening Google Play';
    const response = await request.show();
    const purchaseToken = response.details && response.details.purchaseToken;
    if (!purchaseToken){
      await response.complete('fail');
      onError('Google Play didn\'t return a purchase — you haven\'t been charged. Try again.');
      return;
    }
    // Server verifies the purchase with Google, acknowledges it and activates the subscription.
    const { data, error } = await supabase.functions.invoke('verify-play-purchase', {
      body: { purchaseToken, productId: PLAY_SKU }
    });
    if (error || !data || !data.success){
      await response.complete('fail');
      onError('We couldn\'t confirm your purchase yet. If you were charged, reopen the app in a few minutes — it will activate automatically.');
      return;
    }
    await response.complete('success');
    // Reload with the same ?subscribed=1 flag Stripe uses so the welcome message shows.
    window.location.href = window.location.pathname + '?subscribed=1';
  } catch(e){
    if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')){
      onError('Purchase cancelled.');
    } else {
      onError('Couldn\'t start Google Play purchase (' + stage + '): ' + (e && e.message ? e.message : e));
    }
  }
}

// Checks the user's subscription status; shows a paywall gate and blocks until active.
// Starts checkout - Google Play inside the Android app, Stripe Checkout everywhere else. Shared by
// the hard paywall gate and the soft subscribe nudge so the actual checkout call only lives in one
// place. Returns nothing - navigates away on success, or calls onError(message) so the caller can
// show it in its own UI.
export async function startCheckout(supabase, onError){
  if (isPlayApp()){
    await startPlayPurchase(supabase, onError);
    return;
  }
  const { data: fnData, error } = await supabase.functions.invoke('create-checkout-session', {
    body: { returnUrl: window.location.href }
  });
  if (error || !fnData || !fnData.url){
    onError('Checkout isn\'t available yet — try again shortly.');
    return;
  }
  window.location.href = fnData.url;
}

// What this rider can do right now:
//   'active'  subscribed, on a trial, or an owner
//   'free'    never subscribed, and their one free ride or strength session is still to come
//   'none'    never subscribed, free session used
//   'ended'   had a subscription before (so no second trial)
// The database decides what can be saved (see supabase/migrations/2026-12-26-free-session.sql); this is
// for what to show. If it can't be checked (no internet), the last answer on this device stands.
const ACTIVE = ['active', 'owner', 'trialing'];
export async function subscriptionAccess(supabase, user){
  const key = 'tc_access_' + user.id;
  let data = null, error = null;
  try { ({ data, error } = await supabase.from('subscriptions').select('status').eq('user_id', user.id).maybeSingle()); } catch(e){ error = e; }
  if (error){
    try { return localStorage.getItem(key) || 'none'; } catch(_){ return 'none'; }
  }
  let access = 'none';
  if (data && ACTIVE.includes(data.status)) access = 'active';
  else if (data && data.status !== 'none') access = 'ended';
  else {
    let r = {};
    try { r = await supabase.rpc('has_free_session'); } catch(e){ r = { error:e }; }
    if (r.data === true) access = 'free';
    else if (r.error) try { if (localStorage.getItem(key) === 'free') access = 'free'; } catch(_){}
  }
  try { if (access === 'active' || access === 'free') localStorage.setItem(key, access); else localStorage.removeItem(key); } catch(_){}
  return access;
}

// Shows a small, dismissible reminder to subscribe - unlike requireSubscription, this never blocks
// the page; it's for pages that are free to browse (Rides, Settings, Home, Help) but still benefit
// from a nudge. Does nothing if the user already has an active subscription. Once closed, it stays
// closed until the app is next opened. On phones it sits above the tab bar.
export async function showSubscribeNudge(supabase, user){
  const access = await subscriptionAccess(supabase, user);
  if (access === 'active' || document.getElementById('subNudge')) return;
  const seenKey = 'tc_nudge_closed_' + access;
  try { if (sessionStorage.getItem(seenKey)) return; } catch(_){}

  const nudge = document.createElement('div');
  nudge.id = 'subNudge';
  nudge.innerHTML =
    '<style>' +
    '#subNudge{ position:fixed; left:16px; right:16px; bottom:16px; z-index:45; max-width:420px; margin:0 auto; ' +
    'background:#171D25; border:1px solid #45D6C4; border-radius:12px; padding:14px 40px 14px 16px; ' +
    'font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; box-shadow:0 8px 24px rgba(0,0,0,.4); }' +
    '@media (max-width:759px){ html.has-appnav #subNudge{ bottom:calc(env(safe-area-inset-bottom, 0px) + 92px); } }' +
    '#subNudge .close{ position:absolute; top:2px; right:2px; width:40px; height:40px; margin:0; background:none; border:none; color:#8C97A6; font-size:18px; cursor:pointer; padding:0; line-height:1; }' +
    '#subNudge .close:hover{ color:#E7ECF2; }' +
    '#subNudge p{ margin:0 0 10px; color:#E7ECF2; font-size:13px; line-height:1.4; }' +
    '#subNudge .row{ display:flex; gap:8px; }' +
    '#subNudge .cta{ flex:1; box-sizing:border-box; display:block; text-align:center; text-decoration:none; margin:0; padding:10px; border-radius:8px; border:1px solid #45D6C4; background:#45D6C4; color:#08211E; font-weight:600; font-size:13.5px; font-family:inherit; cursor:pointer; }' +
    '#subNudge .cta.alt{ background:transparent; color:#45D6C4; }' +
    '#subNudge .cta:disabled{ opacity:.5; cursor:not-allowed; }' +
    '#subNudge .msg{ color:#8C97A6; font-size:11.5px; margin-top:8px; }' +
    '#subNudge .msg:empty{ display:none; }' +
    '</style>' +
    '<button class="close" id="subNudgeClose" aria-label="Dismiss">✕</button>' +
    (access === 'free'
      ? '<p><b>Your first session is free.</b> No card needed. Pick a ride for your smart trainer, or a strength session you can do anywhere.</p>' +
        '<div class="row"><a class="cta" href="builder.html">Pick a ride</a><a class="cta alt" href="trainerstrength.html">Strength</a></div>'
      : access === 'ended'
        ? '<p>Subscribe again to ride, train and follow plans. £4.99/month, cancel any time.</p><button class="cta" id="subNudgeBtn">Subscribe</button>'
        : '<p>Start your trial to ride, train and follow plans. 7 days free, then £4.99/month. Cancel any time.</p><button class="cta" id="subNudgeBtn">Start free trial</button>') +
    '<div class="msg" id="subNudgeMsg"></div>';
  document.body.appendChild(nudge);

  document.getElementById('subNudgeClose').addEventListener('click', ()=>{
    nudge.remove();
    try { sessionStorage.setItem(seenKey, '1'); } catch(_){}
  });
  const btn = document.getElementById('subNudgeBtn');
  if (btn) btn.addEventListener('click', async ()=>{
    const msg = document.getElementById('subNudgeMsg');
    btn.disabled = true;
    msg.textContent = 'Setting up checkout…';
    await startCheckout(supabase, (errMsg)=>{ msg.textContent = errMsg; btn.disabled = false; });
  });
}

// Checked again as a ride or strength session starts, since the page may have been open for hours. True if
// it can go ahead; otherwise shows the subscribe screen, which can be closed. The real check for saved
// data is server-side (row level security on completed_rides), so this is for the rider, not security.
export async function canStartSession(supabase, user){
  const access = await subscriptionAccess(supabase, user);
  if (access === 'active' || access === 'free') return true;
  showPaywall(supabase, access, true);
  return false;
}

// Shows a small dismissible warning if this browser doesn't support Web Bluetooth (Safari on any
// platform, Firefox, and older browsers). Feature-detects via navigator.bluetooth rather than
// user-agent sniffing, so it stays accurate as browsers change support over time.
export function checkBluetoothSupport(){
  if (navigator.bluetooth) return;

  const el = document.createElement('div');
  el.id = 'btWarning';
  el.innerHTML =
    '<style>' +
    '#btWarning{ position:fixed; left:16px; right:16px; top:calc(env(safe-area-inset-top, 0px) + 68px); z-index:850; max-width:420px; margin:0 auto; ' +
    'background:#171D25; border:1px solid #E8B93D; border-radius:10px; padding:12px 36px 12px 14px; ' +
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; box-shadow:0 8px 24px rgba(0,0,0,.4); }' +
    '#btWarning .close{ position:absolute; top:6px; right:8px; background:none; border:none; color:#8C97A6; font-size:16px; cursor:pointer; padding:4px; line-height:1; }' +
    '#btWarning .close:hover{ color:#E7ECF2; }' +
    '#btWarning p{ margin:0; color:#E7ECF2; font-size:12.5px; line-height:1.4; }' +
    '</style>' +
    '<button class="close" id="btWarningClose" aria-label="Dismiss">✕</button>' +
    '<p>⚠️ Your browser doesn\'t support the Bluetooth this app needs for live trainer control. Use Chrome or Edge instead (not supported in Safari or on iOS).</p>';
  document.body.appendChild(el);
  document.getElementById('btWarningClose').addEventListener('click', ()=> el.remove());
}

// Blocks the page with the subscribe screen unless the rider can use it. Pages needed for a free first
// session pass { free:true }. Resolves with 'active' or 'free'.
export async function requireSubscription(supabase, user, { free = false } = {}){
  const justSubscribed = new URLSearchParams(window.location.search).get('subscribed') === '1';
  let access = await subscriptionAccess(supabase, user);

  // Just returned from Stripe checkout, but the webhook that actually activates the subscription
  // may not have processed yet - briefly retry rather than immediately showing the paywall again.
  for (let i=0; justSubscribed && access !== 'active' && i<5; i++){
    await new Promise(r=>setTimeout(r, 1500));
    access = await subscriptionAccess(supabase, user);
  }
  if (access === 'active' && justSubscribed){
    window.history.replaceState({}, '', window.location.pathname);
    showWelcomeMessage();
  }
  if (access === 'active' || (free && access === 'free')) return access;
  // Doesn't resolve: a real subscription goes away to checkout and back, which reloads the page.
  return new Promise(()=> showPaywall(supabase, access, false));
}

function showPaywall(supabase, access, canClose){
  if (document.getElementById('subGate')) return;
  const again = access === 'ended';
  const gate = document.createElement('div');
  gate.id = 'subGate';
  gate.innerHTML =
    '<style>' +
    '#subGate{ position:fixed; inset:0; background:#10141A; z-index:999; display:flex; font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; overflow-y:auto; padding:24px 0; }' +
    '#subGate .box{ box-sizing:border-box; margin:auto; background:#171D25; border:1px solid #2A323D; border-radius:14px; padding:24px 26px; max-width:420px; width:calc(100% - 32px); text-align:center; }' +
    '#subGate .back{ display:block; width:auto; margin:0 0 14px; padding:0; background:none; border:none; text-align:left; color:#8C97A6; font:inherit; font-size:13px; text-decoration:none; cursor:pointer; }' +
    '#subGate .back:hover{ color:#45D6C4; }' +
    '#subGate img{ width:52px; height:52px; border-radius:12px; margin-bottom:12px; }' +
    '#subGate h2{ color:#E7ECF2; font-size:21px; margin:0 0 6px; }' +
    '#subGate p{ color:#B4BDC9; font-size:13.5px; margin:0 0 18px; line-height:1.5; }' +
    '#subGate .benefits{ text-align:left; list-style:none; padding:0; margin:0 0 18px; }' +
    '#subGate .benefits li{ display:flex; gap:9px; color:#E7ECF2; font-size:13.5px; margin-bottom:10px; line-height:1.4; }' +
    '#subGate .benefits li:before{ content:"✓"; color:#45D6C4; font-weight:700; flex-shrink:0; }' +
    '#subGate .go{ box-sizing:border-box; display:block; width:100%; padding:13px; border-radius:9px; border:1px solid #45D6C4; background:#45D6C4; color:#08211E; font:inherit; font-weight:700; font-size:15px; cursor:pointer; margin:0; text-decoration:none; }' +
    '#subGate .go.alt{ background:transparent; color:#45D6C4; font-weight:600; font-size:14px; margin-top:8px; }' +
    '#subGate .go:disabled{ opacity:.5; cursor:not-allowed; }' +
    '#subGate .msg{ color:#B4BDC9; font-size:12.5px; margin-top:10px; }' +
    '#subGate .msg:empty{ display:none; }' +
    '#subGate .small{ font-size:11.5px; color:#8C97A6; line-height:1.5; margin:14px 0 0; }' +
    '#subGate .small a{ color:#45D6C4; }' +
    '</style>' +
    '<div class="box" role="dialog" aria-modal="true" aria-labelledby="subTitle">' +
    (canClose ? '<button type="button" class="back" id="subClose">← Back</button>' : '<a class="back" href="index.html">← Back to Today</a>') +
    '<img src="logo.svg" alt="">' +
    '<h2 id="subTitle">' + (again ? 'Welcome back' : 'Try it free for 7 days') + '</h2>' +
    '<p>' + (again ? 'Subscribe again for £4.99/month. Your history and plans are still here.' : 'Then £4.99/month. Cancel in the first 7 days and you pay nothing.') + '</p>' +
    '<ul class="benefits">' +
    '<li>Rides that set your smart trainer\'s resistance for you</li>' +
    '<li>Strength sessions with 3D demos, from bodyweight to barbell</li>' +
    '<li>Run, swim and triathlon training with your own paces</li>' +
    '<li>Plans that fit it all around your week and adapt as you go</li>' +
    '<li>Your fitness, records and Strava in one place</li>' +
    '</ul>' +
    '<button type="button" class="go" id="subBtn">' + (again ? 'Subscribe' : 'Start free trial') + '</button>' +
    (access === 'free' ? '<a class="go alt" href="builder.html">Do one ride free first</a><a class="go alt" href="trainerstrength.html">Do one strength session free first</a>' : '') +
    '<div class="msg" id="subMsg" role="status"></div>' +
    '<div class="small">Live Ride needs a Bluetooth smart trainer and Chrome or Edge on Android or a computer. Everything else works on any phone, tablet or computer, no trainer needed.</div>' +
    '<div class="small">By subscribing you agree to our <a href="terms.html" target="_blank">Terms of Service</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>. ' +
    (again ? 'You\'ve had a TrainerCycle subscription before, so £4.99/month starts straight away.' : 'Nothing is charged for 7 days, then £4.99/month automatically unless you cancel first. If you\'ve had a TrainerCycle trial before, £4.99/month starts straight away.') + '</div>' +
    '</div>';
  document.body.appendChild(gate);
  const close = document.getElementById('subClose');
  if (close) close.addEventListener('click', ()=> gate.remove());

  document.getElementById('subBtn').addEventListener('click', async ()=>{
    const btn = document.getElementById('subBtn'), msg = document.getElementById('subMsg');
    btn.disabled = true;
    msg.textContent = 'Setting up checkout…';
    await startCheckout(supabase, (errMsg)=>{ msg.textContent = errMsg; btn.disabled = false; });
  });
}

// Renders the user's avatar/name inline inside a sidebar container, with a sign-out action.
export function renderSidebarUserBadge(supabase, user, container){
  const avatarUrl = user.user_metadata && user.user_metadata.avatar_url;
  const label = (user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name)) || user.email || 'Account';
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex; align-items:center; gap:10px; padding:14px 8px 4px; margin:24px -8px 0; border-top:1px solid #2A323D;';

  const avatarEl = document.createElement('span');
  avatarEl.style.cssText = 'width:32px; height:32px; border-radius:50%; background:#45D6C4; color:#08211E; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:13px; overflow:hidden; flex-shrink:0;';
  if (avatarUrl){
    const img = document.createElement('img');
    img.src = avatarUrl; img.alt = ''; img.style.cssText = 'width:100%; height:100%; object-fit:cover;';
    avatarEl.appendChild(img);
  } else {
    avatarEl.textContent = (label || '?').trim().charAt(0).toUpperCase();
  }

  const labelEl = document.createElement('span');
  labelEl.textContent = label;
  labelEl.style.cssText = 'color:#E7ECF2; font-size:12.5px; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';

  const signOutBtn = document.createElement('button');
  signOutBtn.textContent = 'Sign out';
  signOutBtn.style.cssText = 'width:auto; font-size:11px; padding:5px 10px; flex-shrink:0;';
  signOutBtn.addEventListener('click', async ()=>{
    if (confirm('Sign out of TrainerCycle?')){ await supabase.auth.signOut(); location.reload(); }
  });

  wrap.appendChild(avatarEl);
  wrap.appendChild(labelEl);
  wrap.appendChild(signOutBtn);
  container.appendChild(wrap);
  mountAppNav({ supabase, user }); // every signed-in page renders this badge, so the navigation rides along
}

// Adds a compact sign-out button into the given container element (legacy top-right usage).
export function addSignOutButton(supabase, container){
  const btn = document.createElement('button');
  btn.className = 'icon-btn';
  btn.style.width = 'auto';
  btn.style.fontSize = '11px';
  btn.style.padding = '0 10px';
  btn.textContent = 'Sign out';
  btn.title = 'Sign out of TrainerCycle';
  btn.addEventListener('click', async ()=>{
    await supabase.auth.signOut();
    location.reload();
  });
  container.appendChild(btn);
}
