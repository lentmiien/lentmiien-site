// Only scoring ticks need an entry. The left edge is open, so an award
// exactly three minutes old never counts alongside a new one.
export class RunRecords {
  constructor(ticksPerSecond) {
    this.windowTicks = 180 * ticksPerSecond;
    this.awards = [];
    this.points = this.stars = this.bestPoints = this.bestStars = 0;
  }

  update(tick, points, stars) {
    while (this.awards.length && this.awards[0].tick <= tick - this.windowTicks) {
      const old = this.awards.shift();
      this.points -= old.points;
      this.stars -= old.stars;
    }
    if (!points && !stars) return;
    this.awards.push({ tick, points, stars });
    this.points += points;
    this.stars += stars;
    this.bestPoints = Math.max(this.bestPoints, this.points);
    this.bestStars = Math.max(this.bestStars, this.stars);
  }
}
