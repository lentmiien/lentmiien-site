// Play the server's 10 Hz positions on the display clock, leaving one update
// plus a small jitter allowance between the camera and the incoming stream.
const bufferSeconds = 0.125;

export class PlayerMotion {
  samples = [];
  rate = 1;

  playbackTime(now) {
    return this.playhead + Math.max(0, now - this.receivedAt) * 0.001 * this.rate;
  }

  receive(player, time, now, reset = false) {
    const previous = this.samples.at(-1);
    const elapsed = previous ? time - previous.time : 0;
    const { x, y, z } = player;
    // Allow a one-block step plus combined falling and horizontal travel.
    // Larger corrections and stale streams should take effect in one frame.
    if (!previous || reset || elapsed < 0 || elapsed > 0.5 || now - this.receivedAt > 500 ||
        Math.hypot(x - previous.x, y - previous.y, z - previous.z) > 1.5 + 38 * elapsed) {
      this.samples.length = 0;
      this.playhead = time - bufferSeconds;
      this.rate = 1;
    } else {
      if (elapsed === 0) return;
      // A late packet can leave the camera waiting at the last known position.
      // Resume from there and gently correct clock drift without jumping backwards.
      this.playhead = Math.min(this.playbackTime(now), previous.time);
      const error = time - bufferSeconds - this.playhead;
      this.rate = 1 + Math.max(-0.1, Math.min(0.1, error));
    }
    this.receivedAt = now;
    this.samples.push({ x, y, z, time });
    if (this.samples.length > 8) this.samples.shift();
  }

  sample(player, now) {
    if (!this.samples.length) return;
    const time = this.playbackTime(now);
    while (this.samples.length > 1 && this.samples[1].time <= time) this.samples.shift();
    const [a, b] = this.samples;
    const fraction = b ? Math.max(0, (time - a.time) / (b.time - a.time)) : 0;
    for (const axis of ['x', 'y', 'z']) player[axis] = b ? a[axis] + (b[axis] - a[axis]) * fraction : a[axis];
  }
}
