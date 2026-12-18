// audio.js — procedural Web Audio SFX (no external files)
export const Audio = (() => {
  let ctx = null, master = null, noiseBuf = null, muted = false, lastPlay = {};
  function ensure() {
    if (ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.42; master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 1.0);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  function beep({ freq = 440, type = "sine", dur = 0.12, gain = 0.2, attack = 0.004,
                 decay = null, slide = null, when = 0 }) {
    if (muted) return; ensure(); if (!ctx) return;
    const t0 = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(1, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (decay ?? dur));
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + (decay ?? dur) + 0.03);
  }
  function noise({ dur = 0.2, gain = 0.15, filter = 1200, type = "lowpass", when = 0, sweep = null }) {
    if (muted) return; ensure(); if (!ctx) return;
    const t0 = ctx.currentTime + when, src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(filter, t0);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(master); src.start(t0); src.stop(t0 + dur + 0.02);
  }
  function gate(name, ms) {
    const n = performance.now(); if (lastPlay[name] && n - lastPlay[name] < ms) return false;
    lastPlay[name] = n; return true;
  }
  // Pitch drops and rewards in the same pentatonic scale. Consecutive
  // pickups climb it, then return to the tonic when collection slows.
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const pitch = semitones => 293.665 * 2 ** (semitones / 12);
  let pickupStep = 0, lastPickup = -Infinity;
  function pickup(ore) {
    if (!ctx || !gate(ore ? "ore" : "pickup", 70)) return;
    const now = ctx.currentTime;
    if (now - lastPickup > .72) pickupStep = 0;
    const degree = pickupStep % 6;
    if (!ore) pickupStep++;
    lastPickup = now;
    beep({
      freq: pitch(scale[degree + (ore ? 4 : 2)]), type: ore ? "triangle" : "sine",
      dur: ore ? .12 : .22, gain: ore ? .044 : .066, when: ore ? .035 : 0,
    });
  }
  function chime(notes, gap, gain = .1, dur = .42) {
    notes.forEach((note, i) => {
      const freq = pitch(note), when = gap * i;
      beep({ freq, when, type: "triangle", dur, gain });
      beep({ freq: freq * 2, when, dur: dur * .55, gain: gain * .25 });
      beep({ freq, when: when + .13, dur: dur * 1.2, gain: gain * .2 });
    });
  }
  function hammer() {
    beep({ freq: 170, slide: 48, dur: .33, gain: .16 });
    noise({ dur: .15, gain: .16, filter: 4500, sweep: 300 });
  }
  const defs = {
    shoot: () => gate("shoot", 65) && beep({ freq: 680, type: "triangle", dur: .08, gain: .055, slide: 290 }),
    hit: () => {
      if (!gate("hit", 42)) return;
      beep({ freq: 210, type: "square", dur: .045, gain: .035, slide: 95 });
      noise({ dur: .04, gain: .04, filter: 1350 });
    },
    kill: () => {
      if (!gate("kill", 48)) return;
      beep({ freq: 195, type: "triangle", dur: .16, gain: .12, slide: 55 });
      noise({ dur: .17, gain: .1, filter: 2100, sweep: 260 });
    },
    pickup: () => pickup(false),
    ore: () => pickup(true),
    hurt: () => {
      if (!gate("hurt", 110)) return;
      beep({ freq: 125, type: "sawtooth", dur: .22, gain: .11, slide: 55 });
      noise({ dur: .23, gain: .1, filter: 500 });
    },
    dash: () => {
      if (!gate("dash", 100)) return;
      beep({ freq: 340, type: "triangle", dur: .2, gain: .095, slide: 910 });
      noise({ dur: .23, gain: .15, filter: 1300, sweep: 3700, type: "bandpass" });
    },
    level: () => chime([4, 7, 12], .078, .104),
    upgrade: () => { hammer(); chime([0, 7, 12], .061); },
    ability: () => { hammer(); chime([0, 4, 7, 12, 19], .062); },
    combo: () => {
      hammer();
      chime([0, 4, 7, 12, 16, 19, 24], .082, .11, .62);
      chime([-12, -5, 0], .22, .118, .86);
    },
    overdrive: () => {
      beep({ freq: 65, slide: 290, dur: .45, gain: .19, type: "triangle" });
      chime([-12, 0, 7, 9, 12], .066, .1);
      noise({ dur: .36, gain: .12, filter: 680, sweep: 3600 });
    },
    emberIntro: () => {
      chime([-12, -15, -19, -24], .22, .16, 1.05);
      noise({ dur: 1.4, gain: .11, filter: 350, sweep: 1400 });
    },
    frostIntro: () => {
      chime([0, 7, 12, 15, 19, 24], .13, .09, .88);
      noise({ dur: 1.45, gain: .07, filter: 4000, sweep: 850 });
    },
    voidIntro: () => {
      chime([12, 6, 0, -6, -12], .17, .11, 1.15);
      beep({ freq: 410, slide: 62, type: "sine", dur: 1.4, gain: .1 });
    },
    thornIntro: () => {
      chime([-12, -5, -9, -2, -5, 2], .15, .12, .62);
      noise({ dur: 1.32, gain: .12, filter: 2800, sweep: 250 });
    },
    sunIntro: () => {
      hammer();
      chime([-12, -5, 0, -5, 7, 12], .16, .14, .7);
      noise({ dur: .96, gain: .1, filter: 480, sweep: 3900 });
    },
    tideIntro: () => {
      chime([0, 12, 7, 19, 14, 26], .16, .095, 1);
      noise({ dur: .94, gain: .12, filter: 1600, sweep: 180 });
    },
    stormIntro: () => {
      noise({ dur: .85, gain: .16, filter: 3600, sweep: 120 });
      chime([7, 6, 7, 12, 19], .11, .12, .72);
    },
    gearIntro: () => {
      for (let i = 0; i < 5; i++) {
        beep({ freq: i % 2 ? 750 : 1000, type: "square", gain: .06, dur: .035, when: i * .24 });
      }
      chime([-12, -5, 0, 7], .24, .13, .83);
    },
    ashIntro: () => {
      beep({ freq: 49, type: "sawtooth", slide: 95, dur: 1, gain: .11 });
      chime([-7, -5, -3, -5, -12], .16, .12, .9);
      noise({ dur: .95, gain: .16, filter: 210, sweep: 2400 });
    },
    evade: () => chime([12, 19], .072, .1, .4),
    breakGuard: () => { hammer(); chime([0, 7, 12, 19, 24], .062, .13, .54); },
    impact: () => noise({ dur: .22, gain: .14, filter: 1500, sweep: 145 }),
    boss: () => {
      beep({ freq: 74, type: "sawtooth", dur: .9, gain: .12, slide: 40 });
      noise({ dur: .9, gain: .14, filter: 370, sweep: 90 });
    },
    start: () => {
      pickupStep = 0;
      chime([-12, 0, 7, 12], .088, .105, .54);
      noise({ dur: .46, gain: .06, filter: 800, sweep: 2400 });
    },
    over: () => chime([7, 4, 2, 0, -12], .15, .11, .74),
    buy: () => chime([7, 12], .064),
    mastered: () => { hammer(); chime([0, 7, 12, 16, 19], .085, .1, .52); },
    deny: () => beep({ freq: 200, type: "square", dur: .1, gain: .045, slide: 140 }),
    surge: () => {
      beep({ freq: 112, dur: .55, gain: .2, slide: 34 });
      noise({ dur: .59, gain: .14, filter: 2600, sweep: 120 });
      chime([0, 7, 12], .06, .087, .31);
    },
    event: () => chime([7, 9, 12, 19], .112, .081),
    pulse: () => gate("pulse", 80) && beep({ freq: 150, dur: .22, gain: .07, slide: 55 }),
    ui: () => beep({ freq: pitch(12), dur: .06, gain: .045, slide: pitch(16) }),
  };
  return {
    unlock() { ensure(); if (ctx && ctx.state === "suspended") ctx.resume(); },
    sfx(name) { if (!muted && defs[name]) defs[name](); },
    setMuted(b) {
      muted = !!b;
      if (master) master.gain.setTargetAtTime(muted ? 0 : .42, ctx.currentTime, .008);
    },
    isMuted() { return muted; },
  };
})();
