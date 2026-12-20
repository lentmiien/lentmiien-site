export const POWERS = {
  rocket: { name: 'Rocket boost', duration: 8, color: '#ff7142', gift: 0xff3156 },
  magnet: { name: 'Super magnet', duration: 12, color: '#bb85ff', gift: 0x9852ff },
  spring: { name: 'Mega jump', duration: 14, color: '#28e5d4', gift: 0x00d3c0 },
  gold: { name: 'Gold rush', duration: 8, color: '#ffdd39', gift: 0xffc319 },
  pulse: { name: 'Boom wave', duration: 7, color: '#52baff', gift: 0x168aff },
};

export const COSTS = [2, 5];
export const MAX_LEVEL = COSTS.length;

// Use the same values in the upgrade preview, the simulation and its effects.
export function powerStats(key, level = 0) {
  if (!Object.hasOwn(POWERS, key)) throw new RangeError('Unknown power');
  if (!Number.isInteger(level) || level < 0 || level > MAX_LEVEL) level = 0;
  const duration = POWERS[key].duration + level * 2;
  switch (key) {
    case 'rocket': {
      const speed = 39 + 3 * level;
      return { duration, speed, description: `Race at ${Math.round(speed * 3.6)} km/h` };
    }
    case 'magnet': {
      const radius = 14 + 2 * level;
      return { duration, radius, description: `Pull toys from ${radius} m` };
    }
    case 'spring': {
      const radius = 16 + 2 * level;
      return { duration, radius, lift: 9 + 1.5 * level, description: `Smash within ${radius} m on landing` };
    }
    case 'gold': {
      const multiplier = 2 + level;
      return { duration, multiplier, description: `${multiplier}× smash points` };
    }
    case 'pulse': {
      const radius = 17 + 3 * level;
      return { duration, radius, description: `Send out a ${radius} m wave` };
    }
  }
}
