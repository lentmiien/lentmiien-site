// Local scenery only. These slots never enter the encounter or save models.
const species = {
  gull: { count: 2, near: 12, far: 24, range: 34, speed: 3.6, turn: 0.48, bob: 0.7 },
  butterfly: { count: 2, near: 3, far: 9, range: 13, speed: 0.65, turn: 2.2, bob: 0.28 },
  fish: { count: 2, near: 3, far: 11, range: 16, speed: 1.25, turn: 0.95, bob: 0.19 }
};

function smoothFade(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export class WildlifeMotion {
  constructor(world, sea, random = Math.random) {
    this.world = world;
    this.sea = sea;
    this.random = random;
    this.slots = [];
    for (const [kind, spec] of Object.entries(species)) {
      for (let i = 0; i < spec.count; i++) {
        this.slots.push({ kind, spec, active: false, wait: random() * 1.2 });
      }
    }
  }

  // Stay inside resident terrain. Never generate a chunk for scenery.
  habitat(a, x, z, checkWater = true) {
    const w = this.world;
    if (!w.inBounds(x, this.sea, z) || !w.chunks.has(w.chunkKey(x, z))) return false;
    if (!checkWater || a.kind === 'gull') return true;
    return w.waterAt(x, this.sea - 0.1, z) === (a.kind === 'fish');
  }

  spawn(a, player) {
    const { spec, kind } = a;
    const angle = player.yaw + (this.random() - 0.5) * 2;
    const distance = spec.near + this.random() * (spec.far - spec.near);
    const x = player.x - Math.sin(angle) * distance;
    const z = player.z - Math.cos(angle) * distance;
    if (!this.habitat(a, x, z)) return;
    let base;
    if (kind === 'fish') {
      base = Math.min(this.sea - 0.6, player.y + 2.5) - this.random() * 1.8;
    } else {
      const floor = Math.max(this.sea, this.world.mapColumn(x, z).h + 1);
      base = kind === 'gull' ? Math.max(player.y, floor) + 4 + this.random() * 5
        : floor + 0.8 + this.random() * 1.5;
    }
    if (Math.abs(player.y - base) > spec.range / 2 || !this.world.inBounds(x, base, z)) return;
    Object.assign(a, {
      active: true, x, z, base, age: 0, unseen: 0, revision: this.world.revision,
      heading: this.random() * Math.PI * 2, phase: this.random() * Math.PI * 2,
      size: 0.8 + this.random() * 0.4, turn: 0, steerIn: 0, tint: this.random()
    });
  }

  advance(a, dt, eye, visible) {
    const { spec, kind } = a;
    a.age += dt;
    a.steerIn -= dt;
    if (a.steerIn <= 0) {
      a.steerIn = (1 + this.random() * 2) / spec.turn;
      a.targetTurn = (this.random() * 2 - 1) * spec.turn;
    }
    a.turn += (a.targetTurn - a.turn) * (1 - Math.exp(-4 * dt));
    a.heading += a.turn * dt;
    const phase = a.phase + a.age * (kind === 'butterfly' ? 4 : 1.4);
    const stride = dt * spec.speed * (1 + 0.23 * Math.sin(phase));
    const x = a.x + Math.sin(a.heading) * stride;
    const z = a.z + Math.cos(a.heading) * stride;
    const y = a.base + spec.bob * Math.sin(phase);
    const distance = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
    if (distance >= spec.range) return false;
    // Gulls have a wider wingspan and need more room near the lens.
    const clearance = kind === 'gull' ? 3 : 1.25;
    const nearby = smoothFade((distance - clearance) / clearance);
    a.opacity = nearby * smoothFade(a.age / 1.2) * smoothFade((spec.range - distance) / 3);

    // Recheck the shoreline on cell crossings and when terrain is edited.
    const changed = a.revision !== this.world.revision || Math.floor(x) !== Math.floor(a.x) ||
      Math.floor(z) !== Math.floor(a.z);
    if (!this.habitat(a, x, z, changed)) return false;
    a.revision = this.world.revision;
    if (this.world.solid(x, y, z) || (kind === 'fish' && this.world.solid(x, y - 0.18, z))) return false;
    a.x = x;
    a.y = y;
    a.z = z;
    // Passing through the camera should not recycle an animal behind us.
    a.unseen = nearby < 1 || visible(a) ? 0 : a.unseen + dt;
    return a.unseen < 1.5;
  }

  update(dt, player, visible, eye = player) {
    for (const a of this.slots) {
      if (!a.active) {
        a.wait -= dt;
        if (a.wait > 0) continue;
        this.spawn(a, player);
      }
      if (a.active) a.active = this.advance(a, dt, eye, visible);
      if (!a.active) a.wait = 0.25 + this.random() * 0.65;
    }
  }
}
