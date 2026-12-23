// Adjust only the drawing buffer. HUD and pointer coordinates are always CSS pixels.
// React to sustained pressure, ignore long pauses and wait for substantially
// more headroom before raising detail. Manual reduced detail always takes priority.
export class RenderBudget {
  scale = 1;
  index = 0;
  smooth = 0;

  configure(width, height, ratio, low, adaptive) {
    this.pixels = Math.max(1, width * height);
    this.limit = Math.min(ratio, low ? 0.86 : 1.5, Math.sqrt((low ? 740000 : 2250000) / this.pixels));
    this.adaptive = adaptive && !low;
    this.index = 0;
    this.smooth = 0;
    this.scale = this.limit;
    this.reset();
  }

  reset() {
    this.elapsed = 0;
    this.frames = 0;
  }

  sample(seconds) {
    if (!this.adaptive || seconds <= 0 || seconds >= 0.1) return false;
    this.elapsed += seconds;
    this.frames++;
    if (this.elapsed < 2.5) return false;
    const average = this.elapsed / this.frames;
    this.reset();
    const steps = [1, 0.86, 0.76, 0.69];
    this.smooth = average < 0.0177 ? this.smooth + 1 : 0;
    const prior = this.index;
    if (average > 0.023 && this.index < steps.length - 1) this.index++;
    else if (this.smooth >= 6 && this.index > 0) this.index--;
    if (prior === this.index) return false;
    this.smooth = 0;
    const requested = this.limit * steps[this.index];
    const next = Math.min(this.limit, Math.max(requested, Math.sqrt(960000 / this.pixels)));
    if (Math.abs(next - this.scale) < 0.01) return false;
    this.scale = next;
    return true;
  }
}
