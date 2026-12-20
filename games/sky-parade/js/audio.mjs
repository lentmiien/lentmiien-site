// Short original cues synthesized locally after the first interaction.
const melodies = {
  start: [523, 659, 784], select: [784], gem: [1047, 1318, 1568, 2093],
  ring: [659, 988], trick: [784, 988, 1175, 1568], power: [494, 622, 740, 988],
  finish: [523, 659, 784, 1047, 784, 1047, 1318, 1568],
};

export class Sounds {
  constructor(enabled) {
    this.enabled = enabled;
  }

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.output = this.ctx.createGain();
        this.output.gain.value = 0.32;
        this.output.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    this.unlock();
    if (this.output) this.output.gain.value = this.enabled ? 0.32 : 0;
    this.play('select');
  }

  tone(hz, end, duration, delay = 0, type = 'sine') {
    const start = this.ctx.currentTime + delay;
    const voice = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(hz, start);
    voice.frequency.exponentialRampToValueAtTime(end, start + duration);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(0.32, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    voice.connect(amp).connect(this.output);
    voice.start(start);
    voice.stop(start + duration);
  }

  play(type, combo = 1) {
    if (!this.enabled || !this.ctx) return;
    if (type === 'balloon') this.tone(330, 62, 0.17, 0, 'triangle');
    else if (type === 'spin') this.tone(177, 855, 0.44, 0, 'triangle');
    else if (type === 'star') {
      const note = [0, 523, 587, 659, 784, 880][Math.min(combo, 5)];
      this.tone(note, note * 1.04, 0.25);
    } else {
      melodies[type]?.forEach((hz, i) => this.tone(hz, hz, 0.33, i * 0.086));
    }
  }
}
