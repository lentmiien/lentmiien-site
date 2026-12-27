import './field.js';

const { distance, clamp, trackDistance, woodland } = globalThis.BellwardField;
const el = (id) => document.getElementById(id);
const buses = ['world', 'cues', 'music'];
const mixLevel = (name) => Number(el('mix-' + name).value) / 100;

// Short envelopes and inharmonic partials, all synthesized locally. Audio is
// presentation only. No sound or volume change can affect animal perception.
class FieldMix {
  sources = new Set();
  lanes = {};
  constructor(context) {
    this.context = context;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.knee.value = 7;
    limiter.ratio.value = 8;
    limiter.connect(context.destination);
    for (const name of buses) {
      const lane = context.createGain();
      lane.gain.value = mixLevel(name);
      lane.connect(limiter);
      this.lanes[name] = lane;
    }
    this.air = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const samples = this.air.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  get time() {
    return this.context.currentTime;
  }

  // Reserve some of the voice budget for a warning, even in a crowded fight.
  voice(bus, source, filter, amp, pan, delay, length, rise) {
    const ctx = this.context;
    const start = this.time + delay;
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(amp, start + rise);
    if (length) volume.gain.exponentialRampToValueAtTime(0.00001, start + length);
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = clamp(pan, -1, 1);
    if (filter) source.connect(filter).connect(volume);
    else source.connect(volume);
    volume.connect(stereo).connect(this.lanes[bus]);
    const voice = { source, volume, filter };
    this.sources.add(voice);
    source.onended = () => {
      this.sources.delete(voice);
      source.disconnect();
      filter?.disconnect();
      volume.disconnect();
      stereo.disconnect();
    };
    if (source.buffer) source.start(start, Math.random() * 1.4);
    else source.start(start);
    if (length) source.stop(start + length + 0.02);
    return voice;
  }

  tone(bus, hz, end, amp, seconds, pan = 0, delay = 0, rise = 0.006, type = 'sine') {
    if (this.sources.size >= 48) return;
    const source = this.context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(hz, this.time + delay);
    if (end !== hz) source.frequency.exponentialRampToValueAtTime(end, this.time + delay + seconds * 0.84);
    this.voice(bus, source, null, amp, pan, delay, seconds, rise);
  }

  noise(bus, hz, q, amp, seconds, pan = 0, delay = 0, rise = 0.006) {
    if (this.sources.size >= 48) return;
    const source = this.context.createBufferSource();
    source.buffer = this.air;
    source.loop = !seconds;
    const band = this.context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz;
    band.Q.value = q;
    return this.voice(bus, source, band, amp, pan, delay, seconds, rise);
  }

  leave() {
    for (const { source, volume } of this.sources) {
      volume.gain.cancelScheduledValues(this.time);
      volume.gain.setTargetAtTime(0, this.time, 0.012);
      source.stop(this.time + 0.055);
    }
    this.sources.clear();
  }

  enter(id) {
    this.leave();
    this.zone = id;
    this.beat = null;
    this.next = this.time + 1.2;
    this.airChange = 0;
    const wind = {
      stair: 830,
      mere: 310,
      rush: 405,
      scar: 704,
      mead: 568,
      nest: 290,
      rookfast: 560,
      court: 120,
      wood: 385,
      rise: 510,
      downs: 620
    };
    this.wind = this.noise('world', wind[id] ?? 252, 0.53, 0.046, 0, 0, 0, 0.6);
    this.high = this.noise('world', id === 'city' ? 1040 : 2180, 1.32, 0.016, 0, 0.16, 0, 0.58);
  }

  // Bronze has a lower hum and drifting upper partials. Leave it silent until
  // the courier earns the pin, then answer from the river a little late.
  bronze(hz, amp, pan, delay) {
    for (const [ratio, level, decay] of [
      [0.5, 0.42, 4.9],
      [1, 1, 4.4],
      [1.002, 0.26, 3.35],
      [1.203, 0.36, 3],
      [2.02, 0.31, 2],
      [2.62, 0.23, 1.45],
      [3.82, 0.17, 0.93],
      [5.18, 0.095, 0.44]
    ]) {
      this.tone('cues', hz * ratio, hz * ratio * 0.998, amp * level, decay, pan, delay);
    }
  }

  dawn() {
    this.bronze(293.66, 0.175, -0.29, 0.22);
    this.bronze(220, 0.088, 0.4, 1.53);
    for (const [hz, t] of [
      [440, 2],
      [587.33, 2.4],
      [659.26, 2.8],
      [493.88, 3.97],
      [293.66, 4.66]
    ]) {
      this.tone('music', hz, hz, 0.092, 2.24, -0.07, t, 0.13);
      this.tone('music', hz * 0.5, hz * 0.5, 0.073, 2.5, 0.07, t, 0.18);
    }
  }

  step(foot, me, quiet) {
    if (foot === this.beat) return;
    this.beat = foot;
    if (foot === null || this.sources.size > 29) return;
    const stone = ['city', 'rookfast', 'court'].includes(me.zone);
    if (me.zone === 'room') {
      this.tone('world', 156, 78, quiet ? 0.021 : 0.044, 0.13, foot ? 0.1 : -0.1);
      this.noise('world', 723, 1.3, quiet ? 0.035 : 0.089, 0.12);
      return;
    }
    const soil = !stone && trackDistance(me.zone, me.x, me.z) < 1.3;
    const strength = (quiet ? 0.43 : 1) * (0.89 + Math.random() * 0.18);
    const pan = foot ? 0.1 : -0.1;
    this.tone('world', stone ? 142 : 111, 55, 0.095 * strength, 0.135, pan);
    this.noise('world', stone ? 1250 : soil ? 830 : 494, 0.95, 0.33 * strength, 0.17, pan);
    this.noise(
      'world',
      stone ? 2850 : soil ? 1570 : 3170,
      1.1,
      (stone ? 0.047 : 0.086) * strength,
      stone ? 0.071 : 0.24,
      pan,
      0.047
    );
  }

  weather(me) {
    const t = this.time;
    if (t < this.airChange) return;
    this.airChange = t + 0.19;
    const breeze = 1 + 0.32 * Math.sin(t * 0.49) + 0.17 * Math.cos(t * 1.17);
    if (me.zone === 'room') {
      this.wind.volume.gain.setTargetAtTime(0.026, t, 0.27);
      this.high.volume.gain.setTargetAtTime(0.007 * breeze, t, 0.25);
      if (t >= this.next && this.sources.size < 20) {
        this.next = t + 0.6 + Math.random() * 2;
        const gain = 0.039 * (1 - clamp(distance(me, { x: 4.5, z: 2.8 }) / 12, 0, 1));
        this.noise('world', 740 + Math.random() * 740, 1.2, gain, 0.084, 0.32);
      }
      return;
    }
    const hearth = { city: { x: 6.9, z: -1.7 }, rookfast: { x: -28, z: -28 } }[me.zone];
    const forge = hearth ? 1 - clamp(distance(me, hearth) / 11, 0, 1) : 0;
    this.wind.volume.gain.setTargetAtTime(0.063 * breeze + forge * 0.16, t, 0.26);
    const cover = me.zone === 'rise' ? woodland(me.z) : me.zone === 'wood' || me.zone === 'nest' ? 1 : 0;
    if (me.zone === 'rise') this.wind.filter.frequency.setTargetAtTime(620 - cover * 235, t, 0.3);
    this.high.volume.gain.setTargetAtTime((0.013 + cover * 0.006) * breeze + forge * 0.041, t, 0.28);
    if (t < this.next || this.sources.size > 23) return;
    this.next = t + 5 + Math.random() * 9;
    if (me.zone === 'city' || me.zone === 'rookfast') {
      for (const [i, hz] of [1292, 1052].entries()) {
        this.tone('world', hz, hz * 0.97, 0.014 + forge * 0.033, 0.41, 0.42, i * 0.45);
        this.noise('world', 2861, 0.8, 0.053, 0.13, 0.42, i * 0.45);
      }
    } else if (me.zone === 'downs' || (me.zone === 'rise' && Math.random() > cover)) {
      const side = Math.random() * 1.4 - 0.7;
      const pitch = 1430 + Math.random() * 510;
      for (const [a, b, t] of [
        [1, 1.32, 0],
        [1.29, 1.1, 0.123],
        [1.09, 1.51, 0.27],
        [1.3, 1, 0.49]
      ]) {
        this.tone('world', pitch * a, pitch * b, 0.019, 0.21, side, t, 0.063);
      }
    } else if (me.zone === 'stair') {
      // A dry timber creak under the sweep of the sails.
      const side = Math.sin(t);
      this.noise('world', 712, 1.14, 0.097, 1.63, side, 0, 0.42);
      this.tone('world', 226, 131, 0.015, 0.72, side, 0.25, 0.17, 'triangle');
    } else if (me.zone === 'mere' || me.zone === 'rush') {
      // Two small waves against the reed beds.
      const side = Math.sin(t);
      this.noise('world', 1038, 1.39, 0.093, 1.9, side, 0, 0.39);
      this.noise('world', 1784, 1.05, 0.065, 1.44, side, 0.84, 0.32);
    } else {
      this.noise('world', 548, 0.89, 0.108, 1.24, 0.54, 0, 0.44);
      this.tone('world', 380, 236, 0.009, 0.57, 0.57, 0.2, 0.081, 'triangle');
    }
  }

  warning(name, pan) {
    if (name === 'Old Bellwether') {
      this.tone('cues', 214, 211, 0.081, 0.69, pan);
      this.tone('cues', 506, 485, 0.056, 0.54, pan, 0.03);
      this.noise('cues', 416, 0.7, 0.41, 0.26, pan, 0.14);
    } else if (name === 'Tor ram') {
      this.noise('cues', 526, 1.6, 0.51, 0.33, pan);
      this.tone('cues', 182, 111, 0.063, 0.37, pan, 0.08, 0.04, 'triangle');
    } else if (name === 'Sedge crab') {
      for (const delay of [0, 0.105, 0.23]) this.noise('cues', 1840, 1.8, 0.57, 0.077, pan, delay);
    } else if (['Hollow Hart', 'Briar hind', 'The White Bough'].includes(name)) {
      this.noise('cues', 2350, 1, 0.61, 0.18, pan);
      this.tone('cues', 93, 62, 0.113, 0.69, pan, 0.34, 0.025, 'triangle');
    } else if (name === 'Mill kite') {
      this.tone('cues', 2610, 940, 0.054, 0.56, pan, 0, 0.027);
    } else if (name === 'Wax eel') {
      this.noise('cues', 1680, 0.78, 0.37, 0.49, pan);
      this.tone('cues', 140, 370, 0.078, 0.26, pan, 0.12);
    } else if (['Copperback', 'Ironback', 'Cinderback'].includes(name)) {
      this.noise('cues', 750, 0.71, 0.62, 0.58, pan, 0, 0.12);
      this.tone('cues', 142, 72, 0.159, 0.42, pan, 0.14, 0.03, 'triangle');
    } else if (['Hush moth', 'Lantern moth', 'Rime moth', 'Shroud moth'].includes(name)) {
      for (let i = 0; i < 3; i++) this.noise('cues', 1900, 1.8, 0.49, 0.2, pan, i * 0.166, 0.045);
    }
  }

  action({ action, source, target, amount }, pose, gain, pan, delay) {
    if (gain <= 0.01 || this.sources.size > 31) return;
    if (action === 'listen') {
      const notes = {
        salt: [[1175, 0.47]],
        weir: [
          [587, 0.47],
          [880, 0.73],
          [392, 1.18]
        ],
        fen: [
          [146.8, 0.06],
          [293.6, 0.47]
        ]
      };
      this.noise('cues', 2490, 0.46, 0.28 * gain, 0.16, pan, 0.47, 0.005);
      for (const [hz, at] of notes[target]) this.tone('cues', hz, hz * 0.986, 0.128 * gain, 1.28, pan, at, 0.012);
    } else if (action === 'brace') {
      this.tone('cues', 147, 294, 0.095 * gain, 1.94, pan, 0, 0.3, 'triangle');
      this.tone('cues', 440, 587, 0.065 * gain, 2.6, pan, 0.24, 0.43);
    } else if (action === 'toll') {
      this.noise('cues', 392, 1.1, 0.51 * gain, 0.33, pan, 0, 0.016);
      this.tone('cues', 294, 293, 0.15 * gain, 1.37, pan, 0, 0.006);
      this.tone('cues', 739, 733, 0.048 * gain, 0.92, pan, 0, 0.008);
    } else if (action === 'operate' && target === 'rope') {
      // An answer across the water before the near, harder clapper impact.
      this.tone('cues', 337, 335, 0.043 * gain, 0.85, -pan, 0, 0.13);
      this.noise('cues', 1215, 0.66, 0.38 * gain, 0.093, pan, 0.58, 0.003);
      this.tone('cues', 337, 335, 0.105 * gain, 1.86, pan, 0.58, 0.009);
      this.tone('cues', 823, 818, 0.037 * gain, 1.12, pan, 0.58, 0.007);
    } else if (action === 'operate' && target === 'net') {
      this.noise('cues', 1423, 0.83, 0.19 * gain, 0.51, pan, 0, 0.06);
      this.noise('cues', 467, 1.43, 0.23 * gain, 0.72, pan, 0.34, 0.09);
    } else if (action === 'operate' && (target === 'weight' || target === 'lift')) {
      this.noise('cues', 550, 0.77, 0.37 * gain, 0.31, pan, 0.16);
      this.tone('cues', 1640, 1605, 0.052 * gain, 0.66, pan, 0.19);
      this.noise('cues', 302, 1.98, 0.11 * gain, 1.44, pan, 0.33, 0.41);
    } else if (action === 'operate' && (target === 'north' || target === 'east')) {
      this.noise('cues', 2350, 0.9, 0.21 * gain, 0.14, pan, 0.13);
      this.noise('cues', 647, 1.8, 0.32 * gain, 0.84, pan, 0.18, 0.15);
    } else if (action === 'craft' || action === 'gather') {
      this.noise('cues', 845, 0.62, 0.31 * gain, 0.65, pan, 0, 0.13);
      this.tone('cues', action === 'craft' ? 963 : 539, 508, 0.07 * gain, 0.43, pan, 0.3, 0.009);
    } else if (action === 'drink' || action === 'heal') {
      this.noise('cues', 996, 1.64, 0.092 * gain, 0.56, pan, 0, 0.12);
      this.tone('cues', 440, 880, 0.062 * gain, 0.65, pan, 0.12, 0.04);
    } else if ((action === 'cast' || pose === 'cast') && pose !== 'shoot') {
      this.tone('cues', 310, 877, 0.048 * gain, 0.48, pan, 0, 0.12, 'triangle');
      this.noise('cues', 1150, 0.52, 0.28 * gain, 0.68, pan, 0.1, 0.21);
    } else if (amount && typeof source !== 'string') {
      if (pose === 'shoot') this.tone('cues', 287, 153, 0.078 * gain, 0.28, pan, 0.32, 0.005, 'triangle');
      else this.noise('cues', 1890, 0.83, 0.33 * gain, 0.29, pan, Math.max(0, delay - 0.16), 0.086);
      if (action === 'guard') this.tone('cues', 1142, 1103, 0.077 * gain, 0.47, pan, delay);
    }
    if (amount && !['drink', 'heal'].includes(action)) {
      this.noise('cues', 512, 0.85, 0.69 * gain, 0.234, pan, delay);
      this.tone('cues', 164, 43, 0.158 * gain, 0.23, pan, delay, 0.003, 'triangle');
    }
  }
}

export function fieldSound(notify) {
  let mix,
    me,
    watching,
    yaw = 0;
  const button = el('sound');
  const switcher = el('sound-switch');
  const reflect = () => {
    button.setAttribute('aria-pressed', String(!!mix));
    button.title = mix ? 'Mute field sound' : 'Start field sound';
    button.setAttribute('aria-label', button.title);
    switcher.textContent = button.title;
  };
  reflect();
  if (!window.AudioContext) {
    button.hidden = true;
    switcher.disabled = true;
    switcher.textContent = 'Sound unavailable';
  }
  function stop() {
    if (!mix) return;
    mix.leave();
    mix.context.close().catch(() => {});
    mix = null;
    reflect();
  }
  async function toggle() {
    if (mix) return stop();
    let context;
    try {
      context = new AudioContext();
      mix = new FieldMix(context);
      reflect();
      await context.resume();
      if (mix?.context === context && me && mix.zone !== me.zone) mix.enter(me.zone);
    } catch {
      // An interrupted resume can finish after the user has already
      // started a different mix. Close only the context that failed.
      if (context && mix?.context === context) stop();
      else if (context) await context.close().catch(() => {});
      if (mix) return;
      notify('Sound could not start. Check the browser audio setting.');
    }
  }
  button.onclick = switcher.onclick = toggle;
  for (const name of buses) {
    const slider = el('mix-' + name);
    slider.oninput = () => {
      if (mix) mix.lanes[name].gain.setTargetAtTime(mixLevel(name), mix.time, 0.06);
    };
  }
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (!mix) return;
    const current = mix;
    const change = document.hidden ? current.context.suspend() : current.context.resume();
    change.catch(() => {
      if (mix === current) stop();
    });
  });

  const pan = (p) => ((p.x - me.x) * Math.cos(yaw) + (p.z - me.z) * Math.sin(yaw)) / 9;
  return {
    stop,
    receive(state) {
      const previous = me;
      me = state.me;
      const watcher = state.enemies.find((e) => e.watch === me.id);
      if (mix && mix.context.state === 'running') {
        if (mix.zone !== me.zone) mix.enter(me.zone);
        if (watcher && watcher.key !== watching) mix.warning(watcher.name, pan(watcher));
        if (me.pin && previous && !previous.pin) mix.dawn();
      }
      watching = watcher?.key;
    },
    cue(event, actor, pose, delay) {
      if (!mix || mix.context.state !== 'running') return;
      const gain = clamp(1 - (distance(actor, me) - 2) / 14, 0, 1);
      mix.action(event, pose, gain, pan(actor), delay);
    },
    frame(foot, angle, walk) {
      yaw = angle;
      if (!mix || mix.context.state !== 'running' || !mix.wind) return;
      mix.weather(me);
      mix.step(foot, me, walk);
    }
  };
}
