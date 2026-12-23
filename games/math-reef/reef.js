'use strict';

const Reef = (() => {
  const names = ['Addition', 'Subtraction', 'Multiplication', 'Division'];
  const signs = ['+', '−', '×', '÷'];
  const friends = ['Pip', 'Clover', 'Rosie', 'Splash', 'Luna', 'Sunny', 'Finn',
    'Snap', 'Nova', 'Jelly', 'Dash', 'Ziggy', 'Sprout',
    'Star', 'Snow', 'Petal', 'Shelly', 'Pebble', 'Jade'];
  // Maximum addend/minuend, then two factor limits (also quotient and divisor).
  const limits = [
    [5, 5, 2], [10, 5, 5], [15, 10, 5], [20, 10, 10],
    [40, 12, 12], [75, 20, 10], [100, 25, 12], [250, 50, 12],
    [500, 99, 12], [999, 60, 50], [2500, 99, 99], [9999, 999, 99]
  ];
  const max = limits.length;
  const rate = { quick: 0.4, medium: 0.24, slow: 0.1, miss: 0.18 };
  const random = (low, high) => low + Math.floor(Math.random() * (high - low + 1));

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = random(0, i);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function question(op, skill) {
    const [n, x, y] = limits[Math.floor(skill) - 1];
    let a = random(Math.ceil(n / 2), n);
    let b = random(1, op === 1 ? a : n);
    if (op >= 2) {
      a = random(Math.ceil(x / 2), x);
      b = random(Math.max(2, Math.floor(y / 3)), y);
      if (op === 3) a *= b;
    }
    const answer = [a + b, a - b, a * b, a / b][op];
    // Nearby values, carry errors and adjacent times-table entries.
    const step = op === 2 ? b : 10 ** Math.max(0, String(answer).length - 2);
    const offsets = shuffle([1, 2, 3, 4, step, step * 2, step * 3, 10, 100]
      .filter(d => d <= Math.max(4, answer / 2)).flatMap(d => [d, -d]));
    const others = [...new Set(offsets.map(d => answer + d).filter(v => v >= 0))];
    return { op, a, b, answer, choices: shuffle([answer, ...others.slice(0, 3)]) };
  }

  function today(now = new Date()) {
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  }

  function load(raw, day = today()) {
    let data;
    try {
      if (typeof raw === 'string' && raw.length <= 4096) data = JSON.parse(raw);
    } catch { /* A damaged save starts a fresh dive. */ }
    const count = (v, cap = 1e9) => Number.isInteger(v) && v >= 0 && v <= cap ? v : 0;
    const solved = count(data?.solved);
    return {
      solved, xp: count(data?.xp, 1e11), streak: count(data?.streak, solved),
      best: count(data?.best, solved), muted: data?.muted === true,
      mode: count(data?.mode, 4), friend: count(data?.friend, unlocked(solved)),
      day, daily: data?.day === day ? count(data.daily, 5) : 0,
      skills: names.map((_, i) => {
        const s = data?.skills?.[i];
        return {
          level: Number.isFinite(s?.level) && s.level >= 1 && s.level <= max ? s.level : 1,
          missed: s?.missed === true, wins: count(s?.wins, solved)
        };
      })
    };
  }

  const unlocked = solved => Math.min(friends.length - 1, Math.floor(solved / 10));
  const level = xp => Math.floor(xp / 100) + 1;

  // Keep exact hundredths at tier boundaries after many small adjustments.
  const adjust = (value, change) => Math.min(max, Math.max(1, Math.round((value + change) * 100) / 100));

  // Only score the first attempt. Retrying the same problem is free practice.
  function score(state, op, correct, seconds, assisted, day = today()) {
    const s = state.skills[op];
    if (!correct) {
      if (s.missed) s.level = adjust(s.level, -rate.miss);
      s.missed = true;
      state.streak = 0;
      return;
    }
    const before = level(state.xp);
    const quick = 3 + Math.floor(s.level) * 0.5;
    const gain = assisted || seconds > quick * 2 ? rate.slow :
      seconds <= quick ? rate.quick : rate.medium;
    s.level = adjust(s.level, gain);
    s.missed = false;
    s.wins++;
    state.solved++;
    state.streak++;
    state.best = Math.max(state.best, state.streak);
    if (state.day !== day) {
      state.day = day;
      state.daily = 0;
    }
    let quest = false;
    if (op === day % 4 && state.daily < 5) {
      state.daily++;
      quest = state.daily === 5;
    }
    const treasure = state.solved % 10 === 0;
    const bonus = state.streak % 5 === 0;
    const xp = 10 + (bonus ? 10 : 0) + (quest ? 50 : 0) + (treasure ? 25 : 0);
    state.xp += xp;
    return { xp, bonus, quest, treasure, levelUp: level(state.xp) > before };
  }

  return { names, signs, friends, max, question, shuffle, today, load, unlocked, level, score };
})();

if (typeof module !== 'undefined') module.exports = Reef;
