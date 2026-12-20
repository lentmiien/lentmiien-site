export const POWERS = {
  rocket: { name: 'Rocket boost', duration: 8, color: '#ff7142', gift: 0xff3156 },
  magnet: { name: 'Super magnet', duration: 12, color: '#bb85ff', gift: 0x9852ff },
  spring: { name: 'Mega jump', duration: 14, color: '#28e5d4', gift: 0x00d3c0 },
  gold: { name: 'Gold rush', duration: 8, color: '#ffdd39', gift: 0xffc319 },
  pulse: { name: 'Boom wave', duration: 7, color: '#52baff', gift: 0x168aff },
};

// The first two purchases still cost 2 and 5 stars. Compute their cumulative
// cost in constant time, even for a large or untrusted saved level.
export function upgradeCost(level) {
  return 2 + 3 * level * (level + 1) / 2;
}

export function spentStars(level) {
  return level * (level * level + 3) / 2;
}

export function validLevel(level) {
  return Number.isSafeInteger(level) && level >= 0 && Number.isSafeInteger(spentStars(level));
}

export function statText(value) {
  return String(+value.toFixed(2));
}

// Keep the original first two upgrades, then approach safe handling and
// collection ranges gradually. No power can clear the entire park at once.
export function powerStats(key, level = 0) {
  if (!Object.hasOwn(POWERS, key)) throw new RangeError('Unknown power');
  if (!validLevel(level)) level = 0;
  const early = Math.min(level, 2);
  const extra = level - early;
  const gain = extra / (extra + 10);
  const duration = POWERS[key].duration + early * 2 + 20 * gain;
  switch (key) {
    case 'rocket': {
      const speed = 39 + 3 * early + 12 * gain;
      return { duration, speed, description: `Race at ${statText(speed * 3.6)} km/h` };
    }
    case 'magnet': {
      const radius = 14 + 2 * early + 14 * gain;
      return { duration, radius, description: `Pull toys from ${statText(radius)} m` };
    }
    case 'spring': {
      const radius = 16 + 2 * early + 16 * gain;
      const lift = 9 + 1.5 * early + 4 * gain;
      return { duration, radius, lift, description: `Smash within ${statText(radius)} m on landing` };
    }
    case 'gold': {
      const multiplier = 2 + early + 4 * gain;
      return { duration, multiplier, description: `${statText(multiplier)}× smash points` };
    }
    case 'pulse': {
      const radius = 17 + 3 * early + 18 * gain;
      return { duration, radius, description: `Send out a ${statText(radius)} m wave` };
    }
  }
}
