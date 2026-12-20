// Short original Web Audio cues, started by the first user gesture.
export class Audio {
  enabled = true;

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const ctx = new AudioContext();
        this.ctx = ctx;
        this.output = ctx.createGain();
        this.output.gain.value = 0.42;
        this.output.connect(ctx.destination);
        this.motor = ctx.createOscillator();
        this.motor.type = 'triangle';
        this.volume = ctx.createGain();
        this.volume.gain.value = 0;
        this.motor.connect(this.volume).connect(this.output);
        this.motor.start();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    this.unlock();
    if (this.output) this.output.gain.value = this.enabled ? 0.42 : 0;
    this.play('start');
  }

  drive(speed, boost) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.motor.frequency.setTargetAtTime(46 + speed * 2.1 + (boost ? 20 : 0), now, 0.08);
    this.volume.gain.setTargetAtTime(Math.min(0.1, speed / 160), now, 0.045);
  }

  tone(hz, end, duration, delay = 0, type = 'sine', volume = 0.25) {
    const start = this.ctx.currentTime + delay;
    const voice = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(hz, start);
    voice.frequency.exponentialRampToValueAtTime(end, start + duration);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(volume, start + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    voice.connect(amp).connect(this.output);
    voice.start(start);
    voice.stop(start + duration);
  }

  play(type, combo = 1) {
    if (!this.enabled || !this.ctx) return;
    if (type === 'smash') {
      const pitch = [0, 440, 523, 659, 784, 1047][combo];
      this.tone(230, 58, 0.13, 0, 'triangle', 0.48);
      this.tone(pitch, pitch * 1.1, 0.25, 0.025);
    } else if (type === 'jump' || type === 'bounce') {
      this.tone(170, type === 'jump' ? 830 : 460, 0.32, 0, 'triangle');
    } else if (type === 'land') {
      this.tone(165, 44, 0.24, 0, 'triangle', 0.54);
    } else {
      const notes = {
        gate: [740, 988],
        lap: [523, 659, 784, 1047, 1318, 1568],
        gem: [1175, 1568, 1976, 2349],
        start: [523, 659, 784],
        paint: [784],
        power: [659, 988, 1318],
        star: [523, 659, 784, 1047, 1318, 1568],
      };
      notes[type]?.forEach((hz, i) => this.tone(hz, hz, 0.32, 0.075 * i));
    }
  }
}
