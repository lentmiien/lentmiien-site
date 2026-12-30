const saveKey = 'fossil-quest-v1';

// Specimen counts 0–3, restored scene 4, question answered 5.
function newGame() {
  return { region: 0, stages: Array(40).fill(0), stars: Array(40).fill(0), shells: Array(8).fill(0), badges: Array(8).fill(false), muted: false };
}

function available(save, region) {
  return region === 0 || save.stages.slice(region * 5 - 5, region * 5).some(n => n >= 4);
}

function readSave(raw) {
  if (!raw || typeof raw !== 'string' || raw.length > 1024) return newGame();
  try {
    const { region, stages, stars, shells, badges, muted } = JSON.parse(raw);
    const bounded = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
    const list = (data, length, test) => Array.isArray(data) && data.length === length && data.every(test);
    if (!bounded(region, 7) || !list(stages, 40, n => bounded(n, 5)) ||
        !list(stars, 40, n => bounded(n, 7)) || stars.some((n, i) => n && stages[i] < 4) ||
        !list(shells, 8, n => bounded(n, 7)) || !list(badges, 8, b => typeof b === 'boolean') ||
        typeof muted !== 'boolean') return newGame();
    const save = { region, stages, stars, shells, badges, muted };
    for (let r = 0; r < 8; r++) {
      const here = stages.slice(r * 5, r * 5 + 5);
      if (!available(save, r) && (region === r || shells[r] || here.some(Boolean))) return newGame();
      if (badges[r] && !here.every(n => n === 5)) return newGame();
    }
    return save;
  } catch {
    return newGame();
  }
}

function advance(save, index, expectedStage) {
  if (!Number.isInteger(index) || index < 0 || index >= save.stages.length ||
      save.stages[index] !== expectedStage || expectedStage >= 5 ||
      !available(save, Math.floor(index / 5))) return false;
  save.stages[index]++;
  return true;
}

function randomSource(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

if (typeof module !== 'undefined') module.exports = { newGame, readSave, advance, available, randomSource };
