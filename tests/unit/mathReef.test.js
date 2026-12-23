const Reef = require('../../games/math-reef/reef');

describe('Math Reef', () => {
  test.each([0, 1, 2, 3])('operation %i offers four distinct whole numbers with one solution', op => {
    for (let skill = 1; skill <= Reef.max; skill++) {
      for (let i = 0; i < 40; i++) {
        const { a, b, answer, choices } = Reef.question(op, skill);
        expect(b).toBeGreaterThan(0);
        expect(answer).toBe([a + b, a - b, a * b, a / b][op]);
        expect(choices).toHaveLength(4);
        expect(new Set(choices).size).toBe(4);
        expect(choices).toContain(answer);
        expect(choices.every(n => Number.isInteger(n) && n >= 0)).toBe(true);
      }
    }
  });

  test('speed only affects skill growth, separately per operation', () => {
    const state = Reef.load(null, 0);
    for (const [op, seconds] of [1, 6, 60].entries()) {
      expect(Reef.score(state, op, true, seconds, false, 0).xp).toBe(10);
    }
    const [quick, medium, slow, untouched] = state.skills.map(s => s.level);
    expect(quick).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(slow);
    expect(slow).toBeGreaterThan(1);
    expect(untouched).toBe(1);
    Reef.score(state, 3, true, 1, true, 0);
    expect(state.skills[3].level).toBe(slow);
  });

  test('a single miss is free, repeated misses gently ease only that skill', () => {
    const state = Reef.load();
    const skill = state.skills[2];
    for (let i = 0; i < 50; i++) Reef.score(state, 2, true, 1);
    expect(skill.level).toBe(Reef.max);
    Reef.score(state, 2, false);
    Reef.score(state, 1, true, 2);
    expect(skill.level).toBe(Reef.max);
    Reef.score(state, 2, false);
    expect(skill.level).toBeLessThan(Reef.max);
    expect(skill.level).toBeGreaterThan(Reef.max - 1);
    Reef.score(state, 2, true, 100);
    const before = skill.level;
    Reef.score(state, 2, false);
    expect(skill.level).toBe(before);
    for (let i = 0; i < 100; i++) Reef.score(state, 2, false);
    expect(skill.level).toBe(1);
  });

  test('daily quest pays once, chests unlock friends, and saves resume', () => {
    const state = Reef.load(null, 4);
    for (let i = 1; i <= 10; i++) {
      const reward = Reef.score(state, 0, true, 1, false, 4);
      expect(reward.quest).toBe(i === 5);
      expect(reward.bonus).toBe(i % 5 === 0);
      expect(reward.treasure).toBe(i === 10);
      expect(Reef.unlocked(state.solved)).toBe(Number(i === 10));
    }
    expect(state.xp).toBe(195);
    expect(Reef.level(state.xp)).toBe(2);
    state.friend = 1;
    const save = JSON.stringify(state);
    expect(Reef.load(save, 4)).toEqual(state);
    expect(Reef.load(save, 5).daily).toBe(0);
  });

  test('malformed, oversized, and untrusted values cannot select assets or skills', () => {
    const empty = Reef.load(null);
    expect(Reef.load('{')).toEqual(empty);
    expect(Reef.load(JSON.stringify({ solved: 99, extra: 'x'.repeat(5000) }))).toEqual(empty);
    expect(Reef.load(JSON.stringify({
      mode: -1, solved: '12', xp: -10, friend: '../../path', muted: 'yes',
      skills: [{ level: 100 }, { level: -2 }, { level: '1' }, { level: null }]
    }))).toEqual(empty);
  });
});

const buildLesson = require('../../games/math-reef/lesson');

describe('Math Reef notebook', () => {
  test.each([0, 1, 2, 3])('writes the right digits for operation %i at all skills', op => {
    for (let skill = 1; skill <= Reef.max; skill++) {
      for (let i = 0; i < 12; i++) {
        const q = Reef.question(op, skill);
        const { frames, width, height } = buildLesson(q);
        const final = frames.at(-1).rows.find(row => row.result);
        expect([...final.cells].reverse().join('')).toBe(String(q.answer));
        expect(frames.every(f => f.rows.length <= height &&
          f.rows.every(row => row.cells.length === width))).toBe(true);
        expect(frames[0].rows.some(row => row.result)).toBe(false);
      }
    }
  });

  test('carries, trades across zeros and retains each earlier step', () => {
    const addition = buildLesson({ op: 0, a: 95, b: 7, answer: 102 });
    expect(addition.frames[1].rows[0].cells[1]).toBe(1);
    expect(addition.frames[1].rows.at(-1).cells[1]).toBe('');
    const subtraction = buildLesson({ op: 1, a: 1000, b: 896, answer: 104 });
    const trades = subtraction.frames.filter(f => f.text.startsWith('Trade'));
    expect(trades).toHaveLength(3);
    expect(trades.at(-1).rows[0].cells.slice(0, 4)).toEqual([10, 9, 9, 0]);
  });

  test('aligns partial products and writes zero quotient digits', () => {
    const product = buildLesson({ op: 2, a: 237, b: 40, answer: 9480 });
    const rows = product.frames.at(-1).rows;
    expect(rows[3].cells[0]).toBe(0);
    expect(rows[4].cells.slice(0, 4)).toEqual([0, 8, 4, 9]);
    const division = buildLesson({ op: 3, a: 3636, b: 36, answer: 101 });
    const last = division.frames.at(-1).rows;
    expect(last[0].cells.slice(0, 3)).toEqual([1, 0, 1]);
    expect(last.at(-1).cells[0]).toBe(0);
  });

  test('resumes old companions and unlocks each new buddy every ten pearls', () => {
    expect(Reef.load(JSON.stringify({ solved: 60, friend: 6 })).friend).toBe(6);
    expect(Reef.friends).toHaveLength(19);
    for (let i = 7; i < Reef.friends.length; i++) {
      expect(Reef.unlocked(i * 10 - 1)).toBe(i - 1);
      expect(Reef.load(JSON.stringify({ solved: i * 10, friend: i })).friend).toBe(i);
    }
    expect(Reef.unlocked(500)).toBe(18);
  });
});
