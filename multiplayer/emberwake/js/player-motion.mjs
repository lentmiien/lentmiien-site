// Play the server's 10 Hz positions on the display clock, leaving one update
// plus a small jitter allowance between the camera and the incoming stream.
const bufferSeconds = 0.125;
const dampingSeconds = 0.065;
// Include settling onto a half tread and falling back off a one-block ridge.
const settleSeconds = 0.55;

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
    let lastStep = -Infinity;
    // Allow a one-block step plus combined falling and horizontal travel.
    // Larger corrections and stale streams should take effect in one frame.
    if (!previous || reset || elapsed < 0 || elapsed > 0.5 || now - this.receivedAt > 500 ||
        Math.hypot(x - previous.x, y - previous.y, z - previous.z) > 1.5 + 38 * elapsed) {
      this.samples.length = 0;
      this.lastY = y;
      this.eyeOffset = this.followOffset = 0;
      this.lastRender = now;
      this.playhead = time - bufferSeconds;
      this.rate = 1;
    } else {
      if (elapsed === 0) return;
      // A late packet can leave the camera waiting at the last known position.
      // Resume from there and gently correct clock drift without jumping backwards.
      this.playhead = Math.min(this.playbackTime(now), previous.time);
      const error = time - bufferSeconds - this.playhead;
      this.rate = 1 + Math.max(-0.1, Math.min(0.1, error));

      // A walking auto-step lifts the collider a full block in one simulation
      // tick. A normal jump rises at most 0.6 blocks in a 100 ms update.
      const step = player.boat == null && y - previous.y > 0.7 &&
        (x !== previous.x || z !== previous.z);
      lastStep = step ? time : previous.lastStep;
    }
    this.receivedAt = now;
    this.samples.push({ x, y, z, time, lastStep });
    if (this.samples.length > 8) this.samples.shift();
  }

  sample(player, now) {
    if (!this.samples.length) return 0;
    const time = this.playbackTime(now);
    while (this.samples.length > 1 && this.samples[1].time <= time) this.samples.shift();
    const [a, b] = this.samples;
    const fraction = b ? Math.max(0, (time - a.time) / (b.time - a.time)) : 0;
    for (const axis of ['x', 'y', 'z']) player[axis] = b ? a[axis] + (b[axis] - a[axis]) * fraction : a[axis];

    // Keep the replayed pose intact for targeting and portal contact.
    return this.smoothEye(player.y, now, time - (b ?? a).lastStep < settleSeconds);
  }

  smoothEye(y, now, stepping) {
    const dt = Math.max(0, now - this.lastRender) / 1000;
    this.lastRender = now;
    const dy = y - this.lastY;
    this.lastY = y;
    if (dt > 0.25) this.eyeOffset = this.followOffset = 0;
    else if (stepping) {
      this.followOffset -= dy;
      this.eyeOffset -= dy;
    }

    if (Math.abs(this.eyeOffset) < 0.0001 && Math.abs(this.followOffset) < 0.0001) {
      this.eyeOffset = this.followOffset = 0;
      return 0;
    }

    // Ease the offset back to zero in two stages so neither end snaps.
    const decay = Math.exp(-dt / dampingSeconds);
    this.followOffset *= decay;
    this.eyeOffset += (this.followOffset - this.eyeOffset) * (1 - decay);
    // Keep the eye clear of the floor on steep runs and close on drop-offs.
    this.eyeOffset = Math.max(-0.9, Math.min(0.5, this.eyeOffset));
    return this.eyeOffset;
  }
}
