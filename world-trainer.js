// Bluetooth for TrainerCycle World: a smart trainer (FTMS) that follows the slope of the road or, in a
// workout, holds a target power (ERG), and a heart rate strap.
// The way of connecting is the one Live Ride has settled on: tear down every failed attempt, one attempt at a time,
// and look for a dropped device by itself. Live Ride keeps its own copy, because its trainer is never told the gradient.
const CONNECT_TIMEOUT_MS = 20000, RECONNECT_WINDOW_MS = 3 * 60 * 1000;
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function parseBikeData(view){
  const flags = view.getUint16(0, true), out = {};
  let i = 2;
  if (!(flags & 0x1)){ out.speedKmh = view.getUint16(i, true) * .01; i += 2; }
  if (flags & 0x2) i += 2;                    // average speed
  if (flags & 0x4){ out.cadence = view.getUint16(i, true) * .5; i += 2; }
  if (flags & 0x8) i += 2;                    // average cadence
  if (flags & 0x10) i += 3;                   // total distance
  if (flags & 0x20) i += 2;                   // resistance level
  if (flags & 0x40){ out.power = view.getInt16(i, true); i += 2; }
  if (flags & 0x80) i += 2;                   // average power
  if (flags & 0x100) i += 5;                  // energy
  if (flags & 0x200){ out.heartRate = view.getUint8(i); }
  return out;
}

// Set Indoor Bike Simulation Parameters: no wind, the slope in hundredths of a percent, rolling and air resistance.
export function gradeBytes(percent){
  const g = Math.round(Math.max(-40, Math.min(40, percent)) * 100) & 0xFFFF;
  return new Uint8Array([0x11, 0, 0, g & 0xFF, g >> 8, 40, 51]);
}

// Set Target Power, in whole watts
export function powerBytes(watts){ const w = Math.max(0, Math.min(4000, Math.round(watts))); return new Uint8Array([0x05, w & 0xFF, w >> 8]); }

class Link {
  constructor(o){ Object.assign(this, o); this.device = null; this.gen = 0; this.up = false; this.text = 'Not connected'; this.state = ''; this.watched = new WeakSet(); }
  get connected(){ return !!(this.up && this.device && this.device.gatt && this.device.gatt.connected); }
  get name(){ try { return localStorage.getItem('tc_last_'+this.kind+'_name') || (this.kind === 'trainer' ? localStorage.getItem('tc_paired_trainer_name') : '') || ''; } catch(_){ return ''; } }
  status(text, state = ''){ this.text = text; this.state = state; this.changed(this); }
  drop(device = this.device){ try { if (device && device.gatt) device.gatt.disconnect(); } catch(_){} } // also stops a connect still pending
  remember(device){ try { localStorage.setItem('tc_last_'+this.kind+'_id', device.id); localStorage.setItem('tc_last_'+this.kind+'_name', device.name || ''); } catch(_){} }
  why(e){
    if (e && e.name === 'NotFoundError') return 'Didn\'t see it in the list. Close any other app using the '+this.label+', wake it up and try again.';
    return 'Couldn\'t connect to the '+this.label+'. Check it\'s awake and try again.';
  }
  watch(device){
    if (this.watched.has(device)) return; this.watched.add(device);
    device.addEventListener('gattserverdisconnected', () => {
      if (!this.up || device !== this.device) return; // our own tear-down, or a device since swapped away from
      this.up = false; this.lost(); this.status('Lost it. Reconnecting…', 'err'); this.recover(device, RECONNECT_WINDOW_MS);
    });
  }
  async once(device, gen){ // one clean attempt, torn down again if anything fails
    let t;
    try {
      await Promise.race([this.setup(device, this), new Promise((_, no) => { t = setTimeout(() => no(new Error('timed out')), CONNECT_TIMEOUT_MS); })]);
      if (gen !== this.gen){ if (device !== this.device) this.drop(device); return false; }
      this.up = true; this.changed(this); return true;
    } catch(e){
      if (gen !== this.gen){ if (device !== this.device) this.drop(device); return false; }
      this.error = e; this.up = false; this.lost(); this.drop(device); return false;
    } finally { clearTimeout(t); }
  }
  async recover(device, windowMs, text){
    const gen = ++this.gen, began = Date.now();
    for (let n = 1; ; n++){
      if (gen !== this.gen) return false;
      this.status(text || 'Reconnecting… (try '+n+')', text ? '' : 'err');
      if (await this.once(device, gen)) return true;
      if (gen !== this.gen) return false;
      if (Date.now() - began > windowMs) break;
      await sleep(Math.min(1500 * n, 8000));
    }
    if (gen === this.gen) this.status(this.why(this.error), 'err');
    return false;
  }
  async connect(other = false){
    if (!navigator.bluetooth){ this.status('This browser can\'t use Bluetooth. Use Chrome or Edge on Android or a computer.', 'err'); return false; }
    let device = this.device;
    if (other || !this.connected){
      const name = other ? '' : this.name;
      try { device = await navigator.bluetooth.requestDevice(name ? { filters:[{ name }], optionalServices:[this.service, ...this.more] } : { filters:[{ services:[this.service] }], optionalServices:this.more }); }
      catch(e){ if (!this.connected) this.status(this.why(e), 'err'); return false; }
    }
    const gen = ++this.gen, old = this.device;
    this.device = device; this.watch(device); this.up = false; this.drop(old); if (device !== old) this.drop(device); this.lost(); await sleep(device === old ? 600 : 0);
    for (let n = 1; n <= 3; n++){
      if (gen !== this.gen) return false;
      this.status('Connecting to '+(device.name || this.label)+'…'+(n > 1 ? ' (try '+n+')' : ''));
      if (await this.once(device, gen)){ this.remember(device); return true; }
      if (gen !== this.gen) return false;
      await sleep(1000 * n);
    }
    this.status(this.why(this.error), 'err'); return false;
  }
}

// onBike({power, cadence, heartRate, speedKmh}), onHr(bpm), onChange(link) whenever a link's text or state changes
export function createDevices({ onBike, onHr, onChange }){
  // ready: the trainer follows slopes; held: it lets us control it, which is all a target power needs
  let control = null, ready = false, held = false, power = null, sentPower = null, queue = Promise.resolve(), waiting = false, want = null, sent = null, sentAt = 0, strength = 1;
  const enqueue = fn => { const run = queue.then(fn, fn); queue = run.catch(() => {}); return run; }; // one Bluetooth write at a time
  const command = bytes => enqueue(async () => {
    const c = control; if (!c) return {};
    const answer = new Promise(done => {
      const h = e => { const v = e.target.value; if (v.byteLength > 2 && v.getUint8(0) === 0x80 && v.getUint8(1) === bytes[0]){ c.removeEventListener('characteristicvaluechanged', h); done({ code:v.getUint8(2) }); } };
      c.addEventListener('characteristicvaluechanged', h); setTimeout(() => { c.removeEventListener('characteristicvaluechanged', h); done({ late:true }); }, 4000);
    });
    await c.writeValueWithResponse(new Uint8Array(bytes)); return answer;
  });
  const bike = e => onBike(parseBikeData(e.target.value));
  const pulse = e => { const v = e.target.value; onHr((v.getUint8(0) & 1) ? v.getUint16(1, true) : v.getUint8(1)); };
  const machine = e => { const v = e.target.value; if (v.byteLength && v.getUint8(0) === 0xFF){ ready = held = false; trainer.status((trainer.device?.name || 'Trainer')+': another app has taken control', 'err'); } };

  // Sends the newest target power or slope, at most about once a second, and only when it has really changed
  function push(force){
    if (!control || waiting) return;
    const now = performance.now();
    if (power != null){ // no repeats here: some trainers start their ramp again each time they are told
      if (!held || !force && (now - sentAt < 900 || power === sentPower)) return;
      waiting = true; sentAt = now;
      return enqueue(async () => { waiting = false; if (!held || !control || power == null) return; const w = power; try { await control.writeValueWithResponse(powerBytes(w)); sentPower = w; sent = null; } catch(_){ sentPower = null; } });
    }
    if (!ready || want == null) return;
    const g = Math.round(want * (want > 0 ? strength : Math.min(1, strength)) * 10) / 10;
    if (!force && (now - sentAt < 900 || sent != null && Math.abs(g - sent) < .1 && now - sentAt < 15000)) return;
    waiting = true; sentAt = now;
    return enqueue(async () => { waiting = false; if (!ready || !control || power != null) return; try { await control.writeValueWithResponse(gradeBytes(g)); sent = g; sentPower = null; } catch(_){ sent = null; } });
  }

  const trainer = new Link({ kind:'trainer', label:'trainer', service:'fitness_machine', more:['cycling_power'], changed:onChange, lost(){ ready = held = false; control = null; sent = sentPower = null; },
    async setup(device, link){
      const server = await device.gatt.connect(), service = await server.getPrimaryService('fitness_machine');
      let slope = false; ready = held = false; control = null; sentPower = null;
      try { // take control before asking for data: some trainers refuse it once they are streaming
        control = await service.getCharacteristic('fitness_machine_control_point'); await control.startNotifications();
        for (let n = 1; n <= 3 && !slope; n++){ slope = (await command([0x00])).code === 1; if (!slope && n < 3) await sleep(600 * n); }
        held = slope; if (slope){ await command([0x07]); const r = await command([...gradeBytes(want != null ? want * strength : 0)]); slope = r.code === 1 || !!r.late; }
      } catch(_){ slope = false; }
      ready = slope;
      const data = await service.getCharacteristic('indoor_bike_data'); await data.startNotifications(); data.addEventListener('characteristicvaluechanged', bike);
      try { const st = await service.getCharacteristic('fitness_machine_status'); await st.startNotifications(); st.addEventListener('characteristicvaluechanged', machine); } catch(_){}
      link.slope = slope; link.status((device.name || 'Trainer')+(slope ? '' : ' (this trainer won\'t follow the hills)'), 'on'); push(true);
    } });
  const hr = new Link({ kind:'hr', label:'heart rate strap', service:'heart_rate', more:[], changed:onChange, lost(){ onHr(null); },
    async setup(device, link){
      const server = await device.gatt.connect(), service = await server.getPrimaryService('heart_rate'), c = await service.getCharacteristic('heart_rate_measurement');
      await c.startNotifications(); c.addEventListener('characteristicvaluechanged', pulse); link.status(device.name || 'Connected', 'on');
    } });
  const links = [trainer, hr];

  // Devices this site has been given before, where the browser allows it
  async function auto(){
    if (!navigator.bluetooth || !navigator.bluetooth.getDevices) return;
    let known; try { known = await navigator.bluetooth.getDevices(); } catch(_){ return; }
    for (const link of links){
      let id = null; try { id = localStorage.getItem('tc_last_'+link.kind+'_id'); } catch(_){}
      const d = id && known.find(x => x.id === id); if (!d || link.device) continue;
      link.device = d; link.watch(d); const text = 'Looking for '+(d.name || link.label)+'…';
      if (!d.watchAdvertisements){ link.recover(d, 60000, text); continue; }
      const gen = ++link.gen, stop = new AbortController(); link.status(text);
      d.addEventListener('advertisementreceived', () => { stop.abort(); if (gen === link.gen) link.recover(d, 30000, 'Connecting to '+(d.name || link.label)+'…'); }, { once:true });
      d.watchAdvertisements({ signal:stop.signal }).catch(() => { if (gen === link.gen) link.recover(d, 60000, text); });
    }
  }
  async function flat(){ power = null; want = 0; await push(true); }
  function close(){ for (const l of links){ l.gen++; l.up = false; l.drop(); } }
  return { trainer, hr, auto, flat, close,
    setGrade(percent){ want = percent; push(false); },
    // watts to hold, or null to follow the road again
    setPower(watts){ if (power === watts) return; power = watts == null ? null : Math.round(watts); push(false); },
    setStrength(x){ strength = x; sent = null; push(false); },
    get following(){ return ready; } };
}
