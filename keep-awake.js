// Keeps the screen on, and a TV's screensaver away, while a session is open.
//
// The Screen Wake Lock API is enough on phones, tablets and laptops. Fire TV's Silk browser let its
// screensaver start even with it (seen on a real TV, Dec 2026), so on a TV a video plays behind the page too.
// Chromium only holds the screen on for a video that is either audible or covers more than a fifth of
// the page (video_wake_lock.cc), so it is big, nearly transparent, and has a silent sound track that is
// played unmuted once a press allows it.

let on = false, opts = {}, lock = null, asking = false, video = null;

async function askLock(){
  if (!on || lock || asking || document.hidden || !navigator.wakeLock) return;
  asking = true;
  try {
    const l = await navigator.wakeLock.request('screen');
    if (!on) l.release().catch(() => {});
    else { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }
  } catch(_){}
  asking = false;
}
function playVideo(){
  if (!on || !opts.video) return;
  if (!video){
    video = document.createElement('video');
    video.src = 'keep-awake-sound.mp4';
    video.loop = true; video.playsInline = true; video.disableRemotePlayback = true; video.disablePictureInPicture = true;
    video.tabIndex = -1; video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;left:20vw;top:20vh;width:60vw;height:60vh;object-fit:fill;opacity:.01;z-index:-1;pointer-events:none';
    document.body.appendChild(video);
  }
  if (!video.paused && (!video.muted || !opts.audible)) return;
  video.muted = !opts.audible;
  video.play().catch(() => { video.muted = true; video.play().catch(() => {}); }); // no press yet: silent will do until there is one
}

// video: play the video as well (TVs). audible: unmuted, which also stops other sound on that device.
export function keepAwake(want, o = {}){
  on = want;
  if (want){ opts = o; stayAwake(); return; }
  if (lock){ lock.release().catch(() => {}); lock = null; }
  if (video) video.pause();
}
// Asks again if the browser dropped either one. Cheap, so call it now and then.
export function stayAwake(){ askLock(); playVideo(); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) stayAwake(); });
