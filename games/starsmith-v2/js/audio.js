// audio.js — procedural Web Audio SFX (no external files)
export const Audio = (() => {
  let ctx = null, master = null, noiseBuf = null, muted = false, lastPlay = {};
  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.42; master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.5);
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
  const defs = {
    shoot:  () => gate("shoot", 65) && beep({ freq: 650, type: "triangle", dur: 0.07, gain: 0.045, slide: 340 }),
    hit:    () => gate("hit", 42) && (beep({ freq: 180, type: "square", dur: 0.045, gain: 0.035, slide: 95 }), noise({ dur: 0.04, gain: 0.02, filter: 1000 })),
    kill:   () => gate("kill", 48) && (beep({ freq: 320, type: "sawtooth", dur: 0.11, gain: 0.045, slide: 75 }), noise({ dur: 0.13, gain: 0.045, filter: 1800, sweep: 350 })),
    pickup: () => gate("pickup", 38) && beep({ freq: 920, type: "sine", dur: 0.055, gain: 0.03, slide: 1450 }),
    ore:    () => gate("ore", 55) && beep({ freq: 1220, type: "triangle", dur: 0.065, gain: 0.038, slide: 1900 }),
    hurt:   () => gate("hurt", 110) && (beep({ freq: 125, type: "sawtooth", dur: 0.22, gain: 0.11, slide: 55 }), noise({ dur: 0.23, gain: 0.08, filter: 500 })),
    dash:   () => gate("dash", 100) && (beep({ freq: 260, type: "sawtooth", dur: 0.18, gain: 0.07, slide: 780 }), noise({ dur: 0.15, gain: 0.045, filter: 700, sweep: 2600 })),
    level:  () => [0, 0.08, 0.16].forEach((w, i) => beep({ freq: 520 * Math.pow(1.25, i), type: "triangle", dur: 0.18, gain: 0.085, when: w, slide: 520 * Math.pow(1.5, i) })),
    upgrade:() => [0, 0.06, 0.12, 0.2].forEach((w, i) => beep({ freq: 440 * Math.pow(1.33, i), type: "sine", dur: 0.16, gain: 0.09, when: w, slide: 440 * Math.pow(1.5, i) })),
    combo:  () => { [0,0.07,0.14,0.22,0.32,0.44].forEach((w,i)=>beep({freq:392*Math.pow(1.25,i),type:"triangle",dur:0.24,gain:0.105,when:w,slide:392*Math.pow(1.5,i)})); noise({dur:0.55,gain:0.06,filter:2400,sweep:180,when:0.05}); },
    boss:   () => { beep({ freq: 60, type: "sawtooth", dur: 1.0, gain: 0.13, slide: 40 }); noise({ dur: 0.9, gain: 0.075, filter: 300, sweep: 90 }); },
    start:  () => { beep({ freq: 200, type: "sine", dur: 0.55, gain: 0.095, slide: 820 }); noise({ dur: 0.36, gain: 0.04, filter: 800, sweep: 2400 }); },
    over:   () => { [0,0.12,0.24,0.4].forEach((w,i)=>beep({freq:440/Math.pow(1.3,i),type:"triangle",dur:0.4,gain:0.10,when:w,slide:220/Math.pow(1.3,i)})); },
    buy:    () => [0,0.05].forEach((w,i)=>beep({freq:660*Math.pow(1.4,i),type:"sine",dur:0.12,gain:0.085,when:w,slide:660*Math.pow(1.5,i)})),
    deny:   () => beep({ freq: 200, type: "square", dur: 0.1, gain: 0.045, slide: 140 }),
    surge:  () => { beep({ freq: 90, type: "sine", dur: 0.55, gain: 0.15, slide: 34 }); noise({ dur: 0.55, gain: 0.11, filter: 2600, sweep: 120 }); [0,0.08,0.16].forEach((w,i)=>beep({freq:520+i*180,type:"triangle",dur:0.22,gain:0.075,when:w})); },
    event:  () => [0,0.12,0.24].forEach((w,i)=>beep({freq:350*Math.pow(1.3,i),type:"sine",dur:0.3,gain:0.075,when:w,slide:470*Math.pow(1.3,i)})),
    pulse:  () => gate("pulse", 80) && beep({freq:150,type:"sine",dur:0.2,gain:0.055,slide:55}),
    ui:     () => beep({ freq: 520, type: "sine", dur: 0.05, gain: 0.035, slide: 640 }),
  };
  return {
    unlock() { ensure(); if (ctx && ctx.state === "suspended") ctx.resume(); },
    sfx(name, opts) { const d = defs[name]; if (d) d(opts); },
    setMuted(b) { muted = !!b; }, isMuted() { return muted; },
  };
})();
