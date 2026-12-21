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
