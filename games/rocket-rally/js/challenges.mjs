// Gem order is part of the save format. Each bit marks one discovery.
// Each course ends back at the start for uninterrupted flying laps.
export const COURSES = {
  pier: {
    gold: 24,
    gates: [[0, -6], [0, 80], [-74, 80], [-110, 0], [-75, -80], [0, -110]],
    gems: [[0, 57], [-30, 13], [42, -84], [-117, 33], [94, 67], [74, -18], [-61, -109]],
  },
  dunes: {
    gold: 31,
    gates: [[0, -10], [51, 56], [111, 0], [62, -53], [0, 0], [-57, 56], [-113, 0], [-85, -85], [0, -123]],
    gems: [[-4, 68], [-56, 5], [87, 28], [-104, -52], [-73, 89], [57, -38], [36, -107]],
  },
  frost: {
    gold: 27,
    gates: [[0, 5], [-55, 30], [-100, 57], [-44, 108], [40, 110], [105, 59], [54, -31], [0, -117]],
    gems: [[2, -65], [82, 90], [128, 1], [25, 34], [-53, -75], [-91, 61], [79, -85]],
  },
  cosmos: {
    gold: 30,
    gates: [[0, -15], [61, 48], [125, 0], [62, -48], [-60, 48], [-125, 0], [-68, -48], [0, -109]],
    gems: [[0, 95], [-120, -33], [98, 13], [-65, 82], [60, -90], [-46, -60], [52, 72]],
  },
  blossom: {
    gold: 30,
    gates: [[0, -8], [-17, 61], [-77, 78], [-63, 17], [0, 0], [65, 17], [80, 77], [124, 0], [81, -85], [0, -119]],
    gems: [[-4, -96], [-76, -53], [99, -38], [-102, 29], [47, 47], [22, 114], [-43, 66]],
  },
  lava: {
    gold: 29,
    gates: [[0, -11], [63, 45], [106, 0], [99, 66], [0, 83], [-99, 64], [-99, -12], [-38, -51], [0, -121]],
    gems: [[-4, 109], [94, 85], [31, -29], [-60, 102], [-71, -28], [58, -99], [-123, 25]],
  },
  castle: {
    gold: 35,
    gates: [[0, 0], [-79, 75], [0, 112], [78, 73], [0, 0], [-81, -72], [-108, 1], [106, 0], [79, -72], [0, -106]],
    gems: [[4, 41], [-85, 89], [38, -58], [126, -7], [53, 92], [-41, -21], [-100, -63]],
  },
};

export const GEMS_PER_STAGE = 7;
export const ALL_GEMS = (1 << GEMS_PER_STAGE) - 1;
export const GEM_REACH = 6;
export const GATE_REACH = 11;
export const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];

for (const course of Object.values(COURSES)) {
  course.gates.push([0, -55]);
  course.silver = Math.ceil(course.gold * 1.6);
}

export function gemCount(mask) {
  let total = 0;
  for (let i = 0; i < GEMS_PER_STAGE; i++) total += (mask >> i) & 1;
  return total;
}

// Lap times are positive integer hundredths of a second. Zero means unplayed.
export function medal(stage, time) {
  if (!time) return 0;
  const course = COURSES[stage];
  if (time <= course.gold * 100) return 3;
  return time <= course.silver * 100 ? 2 : 1;
}

export function lapText(time) {
  return Math.floor(time / 6000) + ':' + (time % 6000 / 100).toFixed(2).padStart(5, '0');
}

export class RingRun {
  constructor(stage) {
    this.stage = stage;
    this.gates = COURSES[stage].gates;
    this.index = this.laps = this.time = this.last = this.best = 0;
    this.start = null;
  }

  get target() {
    return this.gates[this.index];
  }

  update(car, ticks, step, events) {
    if (this.start === null) {
      if (!car.speed) return;
      this.start = ticks - 1;
    }
    this.time = Math.round((ticks - this.start) * step * 100);
    const [x, z] = this.target;
    if (Math.hypot(car.x - x, car.z - z) > GATE_REACH) return;
    this.index++;
    if (this.index < this.gates.length) {
      events.push({ type: 'gate' });
      return;
    }
    this.laps++;
    this.last = this.time;
    if (!this.best || this.last < this.best) this.best = this.last;
    events.push({ type: 'lap', time: this.last, medal: MEDALS[medal(this.stage, this.last)] });
    this.index = this.time = 0;
    this.start = ticks;
  }
}

export const TRAILS = [
  { id: 'rainbow', name: 'Rainbow', goal: '5 stars in a run',
    colors: [0xff3766, 0xff8523, 0xffec38, 0x44f198, 0x25caff, 0xb773ff] },
  { id: 'berry', name: 'Berry Pop', gems: 3,
    colors: [0xb723f2, 0xff2377, 0xffb5eb, 0xfff4fa, 0xff2377, 0xb723f2] },
  { id: 'flame', name: 'Firestorm', medal: 1, stages: 1,
    colors: [0xb61925, 0xff520e, 0xffde18, 0xfff2a8, 0xff520e, 0xb61925] },
  { id: 'mint', name: 'Mint Twist', gems: 20,
    colors: [0x008c87, 0x0af6a0, 0xeaff79, 0xeaff79, 0x0af6a0, 0x008c87] },
  { id: 'ice', name: 'Ice Blast', medal: 2, stages: 4,
    colors: [0x3831fd, 0x12c2ff, 0xe9fffe, 0xe9fffe, 0x12c2ff, 0x3831fd] },
  { id: 'nova', name: 'Supernova', gems: GEMS_PER_STAGE * Object.keys(COURSES).length,
    colors: [0x3ffeff, 0x5914ff, 0xff48eb, 0xff48eb, 0x5914ff, 0x3ffeff] },
  { id: 'sun', name: 'Sun King', medal: 3, stages: Object.keys(COURSES).length,
    colors: [0xffe42f, 0xff9300, 0xffffff, 0xffffff, 0xff9300, 0xffe42f] },
];

export function totalGems(records) {
  return Object.values(records).reduce((sum, record) => sum + gemCount(record.gems), 0);
}

export function trailProgress(trail, records) {
  if (trail.gems) {
    const gems = Math.min(totalGems(records), trail.gems);
    return { unlocked: gems >= trail.gems, label: gems + '/' + trail.gems + ' gems' };
  }
  if (trail.medal) {
    const wins = Object.keys(records).filter(id => medal(id, records[id].lap) >= trail.medal).length;
    const target = trail.stages === 1 ? 'Finish a lap' :
      MEDALS[trail.medal] + ' · ' + Math.min(wins, trail.stages) + '/' + trail.stages + ' stages';
    return { unlocked: wins >= trail.stages, label: target };
  }
  return { unlocked: true, label: trail.goal };
}
