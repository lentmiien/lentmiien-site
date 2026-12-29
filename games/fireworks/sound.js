'use strict';

class LakeSound {
  constructor(camera) {
    this.camera = camera;
    this.active = false;
    this.suspended = false;
    this.volume = .65;
    this.voices = new Set();
    this.pending = [];
  }

  // A short recorded report anchors the effect. Generate the low body, the
  // scattered returns from the shore, and the secondary sounds independently.
  prepare() {
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 7;
    limiter.ratio.value = 10;
    limiter.attack.value = .002;
    limiter.release.value = .34;
    this.master.connect(limiter).connect(ctx.destination);
    this.reverb = ctx.createConvolver();
    const rate = 24000;
    const random = Hanabi.random;
    const noise = () => random(-1, 1);
    const make = (duration, sample, channels = 1, hz = rate) => {
      const buf = ctx.createBuffer(channels, Math.floor(duration * hz), hz);
      for (let c = 0; c < channels; c++) {
        const data = buf.getChannelData(c);
        for (let i = 0; i < data.length; i++) data[i] = sample(i / hz, i, c);
      }
      return buf;
    };
    let slow = 0, mid = 0;
    // Convolver buffers must use the output device rate, even for 24 kHz samples.
    this.reverb.buffer = make(3.6, (t, i, channel) => {
      slow += .032 * (noise() - slow);
      mid += .24 * (noise() - mid);
      if (t < .063) return 0;
      const echoes = Math.exp(-Math.abs(t - .18 - channel * .019) * 66)
        + .74 * Math.exp(-Math.abs(t - .405 + channel * .031) * 33)
        + .55 * Math.exp(-Math.abs(t - .85 - channel * .09) * 18);
      return (2 * slow + .47 * mid) * (1 + 2 * echoes) * Math.exp(-t * 1.74);
    }, 2, ctx.sampleRate);
    const returns = ctx.createGain();
    returns.gain.value = .125;
    this.reverb.connect(returns).connect(this.master);
    // Discrete returns from the two banks precede the long diffuse tail.
    this.echo = ctx.createGain();
    for (const [lag, pan, level, cutoff] of [[.17, -.76, .17, 2800], [.39, .81, .12, 1850], [.86, -.24, .076, 910]]) {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = lag;
      const filter = ctx.createBiquadFilter();
      filter.frequency.value = cutoff;
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      const gain = ctx.createGain();
      gain.gain.value = level;
      this.echo.connect(delay).connect(filter).connect(panner).connect(gain).connect(this.master);
    }
    const reports = fireworkReports.map(base64 => {
      const bytes = atob(base64);
      return make(bytes.length / (2 * rate), (_, i) =>
        ((bytes.charCodeAt(i*2) | bytes.charCodeAt(i*2+1) << 8) << 16) / 2147483648);
    });
    const boom = (report, launch) => {
      const dry = report.getChannelData(0);
      const pitch = random(53, 79) * (launch ? 1.51 : 1);
      const scale = launch ? 1.7 : 1;
      let lo = 0, high = 0, pressure = 0;
      return make(1.75 / scale, (t, i) => {
        const s = Math.max(0, t - .011);
        const phase = Math.PI * 2 * (pitch * s + 1.72 * (1 - Math.exp(-s * 41)));
        lo += .031 * (noise() - lo);
        high += .27 * (noise() - high);
        pressure += .006 * (lo - pressure);
        const strike = (dry[Math.floor(i * (launch ? .94 : .82))] || 0) * (launch ? .39 : 1.12);
        const punch = (.44 * Math.sin(phase) + .16 * Math.sin(phase * 1.58)) * Math.exp(-s * 22 * scale);
        const body = ((lo - pressure) * 1.65 + high * .46) * Math.exp(-s * 7.5 * scale);
        return strike + (punch + body) * Math.min(s * 780, 1);
      });
    };
    const fizz = () => {
      let prev = 0;
      return make(2.35, t => {
        const h = noise();
        const v = h - prev;
        prev = h;
        return v * Math.min(1, t * 7) * Math.exp(-t * 2.1) * (.04 + random(0, .06));
      });
    };
    // A faint, turbulent descending whistle accompanies occasional rising comets.
    const whistle = () => {
      const start = random(740, 1350);
      let phase = 0, turbulent = 0, air = 0;
      return make(1.86, t => {
        turbulent += .012 * (noise() - turbulent);
        air += .34 * (noise() - air);
        const frequency = start * (.58 + .42 * Math.exp(-t * .91) + .046 * turbulent);
        phase += Math.PI * 2 * frequency / rate;
        const envelope = Math.min(1, t * 9) * (1 - t / 1.86) ** .82;
        return envelope * (.042 * Math.sin(phase) + .009 * Math.sin(phase * 2.02) + .095 * air);
      });
    };
    const crackle = () => {
      const b = make(1.32, () => 0);
      const data = b.getChannelData(0);
      for (let i = 0; i < 105; i++) {
        const start = Math.floor(rate * random(.04, .91));
        const amp = random(.05, .62);
        let low = 0;
        for (let j = 0; j < 1344; ++j) {
          low += .46 * (noise() - low);
          data[start + j] += low * amp * Math.exp(-j * .006);
        }
      }
      return b;
    };
    this.bank = {
      pop: reports,
      burst: reports.map(r => boom(r, false)),
      launch: reports.map(r => boom(r, true)),
      fizz: [fizz(), fizz()],
      whistle: [whistle(), whistle(), whistle()],
      crackle: [crackle(), crackle(), crackle()]
    };
  }

  async enable(value) {
    if (value && !this.bank) {
      try {
        this.prepare();
      } catch (error) {
        this.ctx?.close();
        this.ctx = null;
        throw error;
      }
    }
    this.active = value;
    if (!this.ctx) return;
    if (value && !this.suspended) await this.ctx.resume();
    this.setVolume(this.volume);
  }

  setVolume(v) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(this.active ? v * .92 : 0, this.ctx.currentTime, .02);
  }

  pause(value) {
    this.suspended = value;
    if (!this.ctx) return;
    if (value) this.ctx.suspend();
    else if (this.active) this.ctx.resume();
  }

  emit(time, type, p, size, extra = 0) {
    const c = this.camera;
    const across = p.x * c.cos + p.z * c.sin;
    const depth = 460 + p.z * c.cos - p.x * c.sin;
    const distance = Math.hypot(depth, across, p.y);
    if (this.pending.length < 96) {
      this.pending.push({ when: time + distance / 343 + extra, type, size, distance, pan: Hanabi.clamp(across / distance * 1.45, -.96, .96) });
    }
  }

  update(time) {
    let keep = 0;
    for (const event of this.pending) {
      if (event.when > time + .075) this.pending[keep++] = event;
      else if (this.active && this.voices.size < 56) this.play(event, Math.max(0, event.when - time));
    }
    this.pending.length = keep;
  }

  play({ type, pan, size, distance }, delay) {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    const sounds = this.bank[type];
    source.buffer = sounds[Math.floor(Math.random() * sounds.length)];
    source.playbackRate.value = Hanabi.random(.89, 1.08) * (1.12 - size * .18);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = -.5;
    filter.frequency.value = Hanabi.clamp((type === 'launch' ? 1450 : 5300) * 460 / distance, 800, 9100);
    const gain = ctx.createGain();
    const level = { launch: .61, pop: .66, burst: 1.24, fizz: .28, crackle: .79, whistle: .39 }[type];
    gain.gain.value = level * (.4 + .6 * size) * Math.min(1.45, 460 / distance);
    const position = ctx.createStereoPanner();
    position.pan.value = pan;
    source.connect(filter).connect(gain).connect(position).connect(this.master);
    gain.connect(this.reverb);
    gain.connect(this.echo);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      position.disconnect();
    };
    source.start(ctx.currentTime + delay);
  }
}
