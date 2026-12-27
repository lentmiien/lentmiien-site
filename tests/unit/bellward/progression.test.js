const { World } = require('../../../services/bellward/world');
const catalog = require('../../../services/bellward/catalog');
const { respawnEnemy } = require('../../../services/bellward/actors');
const { build, level, stats, rules } = require('../../../services/bellward/inventory');
const { creatures, levels, jobs } = catalog;
const idle = { x: 0, z: 0, action: '' };
let world, p, friend;
const start = 10000;

beforeEach(() => {
  world = new World({ roll: () => 25 });
  for (const id of ['a', 'b']) world.play(id, idle, start);
  [p, friend] = world.characters.values();
});

function strikeHare(now = start) {
  const hare = world.foes.downs[0];
  Object.assign(p, { zone: 'downs', x: hare.x, z: hare.z + 1.5 });
  world.hit(p, hare, 30, now, 'attack');
  return hare;
}

test.each([
  [1, 100],
  [2, 50],
  [3, 25],
  [4, 13],
  [5, 0]
])('job level %i earns %i EXP solo from a hare, with evidence and loot at any level', (lv, xp) => {
  p.stage = 1;
  p.xp.Bulwark = levels[lv - 1];
  strikeHare();
  expect(p.xp.Bulwark).toBe(levels[lv - 1] + xp);
  expect(p.hares).toBe(1);
  expect(p.bag.hide).toBe(1);
  expect(p.message).toContain('+' + xp + ' EXP');
});

test.each([
  ['downs', 12, 1, 60, 60],
  ['downs', 12, 2, 30, 30],
  ['downs', 12, 3, 15, 15],
  ['downs', 12, 4, 8, 8],
  ['downs', 12.001, 5, 100, 0],
  ['wood', 1, 5, 100, 0]
])('highest active job in %s within %i m at level %i sets the shares', (zone, radius, lv, mine, theirs) => {
  const hare = world.foes.downs[0];
  friend.job = 'Cantor';
  Object.assign(friend, { x: hare.x + radius, z: hare.z, zone });
  friend.xp.Cantor = levels[lv - 1];
  friend.xp.Kestrel = levels.at(-1);
  strikeHare();
  expect(p.xp.Bulwark).toBe(mine);
  expect(friend.xp.Cantor).toBe(levels[lv - 1] + theirs);
  expect(friend.xp.Bulwark).toBe(0);
  const included = zone === 'downs' && radius <= 12;
  expect(world.snapshot(friend, start).loot.open.length).toBe(included ? 1 : 0);
});

test('two level five jobs earn 60 EXP each from the level five Hart, including nearby support', () => {
  const hart = world.foes.wood[3];
  hart.hp = 1;
  friend.job = 'Cantor';
  for (const a of [p, friend]) {
    a.xp[a.job] = levels[4];
    Object.assign(a, { zone: 'wood', x: hart.x, z: hart.z });
  }
  world.hit(p, hart, 8, start, 'attack');
  expect(p.xp.Bulwark).toBe(2460);
  expect(friend.xp.Cantor).toBe(2460);
});

test('eight friends split an equal-level award with a modest party bonus and a hard cap', () => {
  for (const id of 'cdefgh') world.play(id, idle, start);
  const moth = world.foes.wood[0];
  for (const a of world.party) {
    Object.assign(a, { zone: 'wood', x: moth.x, z: moth.z });
    a.xp.Bulwark = 640;
  }
  world.hit(p, moth, 70, start, 'attack');
  for (const a of world.party) expect(a.xp.Bulwark).toBe(670);
  expect(world.snapshot(p, start).loot.open[0].choices).toHaveLength(8);
  p.xp.Bulwark = levels.at(-1) - 1;
  const guard = world.foes.nest[0];
  Object.assign(p, { zone: 'nest', x: guard.x, z: guard.z });
  guard.hp = 1;
  world.hit(p, guard, 10, start + 250, 'attack');
  expect(p.xp.Bulwark).toBe(levels.at(-1));
  expect(rules.progress(p.xp.Bulwark)).toEqual({ level: levels.length, earned: 0, needed: 0 });
  expect(p.message).toContain('+1 EXP');
});

test('crossing a level activates a passive, increases HP by the difference and keeps injuries', () => {
  p.hp = 50;
  p.mp = 9;
  p.xp.Bulwark = 239;
  expect(stats(p).defense).toBe(0);
  strikeHare();
  expect(level(p)).toBe(2);
  expect(p.hp).toBe(58);
  expect(p.mp).toBe(13);
  expect(stats(p).defense).toBe(1);
  expect(rules.progress(p.xp.Bulwark)).toEqual({ level: 2, earned: 99, needed: 400 });
  expect(p.message).toContain('Lv. 2');
});

test('out-of-combat recovery on the killing tick uses the newly earned HP and trait', () => {
  p.xp.Bulwark = 239;
  build(p).first = 1;
  const hare = world.foes.downs[0];
  hare.hp = 1;
  Object.assign(p, { zone: 'downs', target: hare.id, x: hare.x, z: hare.z + 2 });
  const { me } = world.play('a', idle, start + 250).state;
  expect(me).toMatchObject({ level: 2, hp: 98, maxHp: 98, fighting: false });
});

test.each(Object.keys(jobs))('%s has two ordered paths with real stat and ability changes', (job) => {
  p.job = job;
  const { branches, signature } = jobs[job];
  const [a, b] = branches;
  for (const first of [0, 1]) {
    build(p).first = first;
    for (let i = 0; i < levels.length; i++) {
      p.xp[job] = levels[i];
      const me = world.snapshot(p, start).me;
      const active = Object.keys(me.cooldowns);
      expect(active).toContain(signature.id);
      expect(active.includes(a.ability.id)).toBe(i >= (first === 0 ? 2 : 4));
      expect(active.includes(b.ability.id)).toBe(i >= (first === 1 ? 2 : 4));
      const passive = rules.breakdown(job, i + 1, build(p)).traits;
      const expected = {
        ...(i >= 1 ? branches[first].stats : {}),
        ...(i >= 3 ? branches[1 - first].stats : {})
      };
      for (const skill of jobs[job].mastery) {
        if (skill.stats && i + 1 >= skill.at)
          for (const [key, n] of Object.entries(skill.stats)) expected[key] = (expected[key] || 0) + n;
      }
      expect(passive).toEqual(expected);
      expect(me.maxHp).toBe(stats(p).hp);
      expect(me.reach).toBe(stats(p).range);
    }
  }
});

test.each(Object.keys(jobs))('%s unlocks one skill at every level on either path', (job) => {
  for (const first of [0, 1]) {
    const arts = rules.abilities(job, first);
    const passives = rules.passives(job, first);
    const unlocks = [...arts, ...passives].map((skill) => skill.at).sort((a, b) => a - b);
    expect(unlocks).toEqual(levels.map((_, i) => i + 1));
    expect(new Set(arts.map((a) => a.id)).size).toBe(arts.length);
    expect(passives.map((s) => s.at)).toEqual(expect.arrayContaining([8, 9]));
    const capstone = arts.find((a) => a.at === 10);
    expect(capstone.damage).toBeGreaterThan(
      Math.max(...arts.filter((a) => a.at < 10).map((a) => a.damage || 0))
    );
  }
});

test.each(Object.keys(jobs))('%s mastery is job-bound, level-gated and saved on the action bar', (job) => {
  const { encode, decode } = require('../../../services/bellward/checkpoint');
  const { id } = jobs[job].mastery.find((a) => a.at === 10);
  p.job = job;
  p.xp[job] = levels[8];
  p.hp = p.mp = friend.hp = 10;
  expect(rules.bindingAllowed(job, build(p), 9, id)).toBe(false);
  world.engage(p, { action: id }, start);
  expect(p.message).toMatch(/locked/);
  expect(world.snapshot(p, start).me.cooldowns).not.toHaveProperty(id);
  p.xp[job] = levels[9];
  for (const name of Object.keys(jobs)) {
    expect(rules.bindingAllowed(name, build(p), 10, id)).toBe(name === job);
    if (name !== job) {
      friend.job = name;
      friend.xp[name] = levels[9];
      friend.message = '';
      world.engage(friend, { action: id }, start);
      expect(friend.message).toMatch(/locked/);
    }
  }
  const result = world.play('a', { ...idle, action: 'bind', set: 1, slot: 9, key: id }, start + 250);
  expect(result.state.me.kit.sets[1][9]).toBe(id);
  const saved = decode(encode(world), start + 500).characters.get('a');
  expect(build(saved).sets[1][9]).toBe(id);
  expect(stats(saved)).toEqual(stats(p));
});

const choices = Object.entries(jobs).flatMap(([job, details]) =>
  [details.signature, ...details.branches.map((b) => b.ability), ...details.mastery.filter((a) => a.id)].map(
    (art) => [job, art.id, art]
  )
);
test.each(choices)('%s action %s applies its own effects and cooldown once', (job, id, art) => {
  p.job = job;
  p.xp[job] = levels[(art.at || 5) - 1];
  const target = world.foes.wood[0];
  const second = world.foes.wood[1];
  Object.assign(second, { x: target.x + 1, z: target.z });
  Object.assign(p, { zone: 'wood', x: target.x, z: target.z + 1.8, hp: 10 });
  Object.assign(friend, { zone: 'wood', x: p.x + 1, z: p.z, hp: 10 });
  if (art.refrain) target.focus = friend.id;
  // This Ice target is weak to Fire. It resists Wind.
  const adjusted = (amount) =>
    Math.round(
      (amount + stats(p).potency) * (art.element === 'Fire' ? 1.08 : art.element === 'Wind' ? 0.92 : 1)
    );
  const command = { action: id, target: target.key };
  const initial = p.mp;
  world.engage(p, command, start);
  expect(art.mp).toBeGreaterThan(0);
  expect(p.mp).toBe(initial - art.mp);
  const me = world.snapshot(p, start).me;
  expect(me.cooldowns[id]).toBe(art.seconds);
  expect(me.message).toBe(art.name);
  expect(target.hp).toBe(art.support ? 70 : 70 - adjusted(art.damage));
  expect(target.focus).toBe(art.support ? null : art.refrain ? friend.id : p.id);
  expect(second.hp).toBe(art.splash ? 70 - adjusted(art.splash) : 70);
  expect(target.root).toBe(art.root ? start + art.root * 1000 : 0);
  expect(me.effects).toEqual({ guard: art.guard || 0, haste: !!art.haste });
  const recovery = art.heal
    ? art.heal + stats(p).healing
    : art.drain
      ? Math.min(art.drain + stats(p).healing, 70 - target.hp)
      : 0;
  expect(p.hp).toBe(10 + recovery);
  expect(friend.hp).toBe(10 + (art.heal ? art.heal + stats(p).healing : 0));
  if (art.at === 10) {
    expect(world.snapshot(friend, start).me.effects).toEqual({ guard: art.guard || 0, haste: !!art.haste });
    expect(target.chain.until).toBe(start + (job === 'Kestrel' ? 6000 : 3000));
  }
  world.engage(p, command, start + 2000);
  expect(p.message).toMatch(/recharging/);
  expect(p.mp).toBe(initial - art.mp);
  expect(target.hp).toBe(art.support ? 70 : 70 - adjusted(art.damage));
  expect(world.snapshot(p, start + art.seconds * 1000).me.cooldowns[id]).toBe(0);
  expect(world.snapshot(p, start + art.seconds * 1000).me.effects).toEqual({ guard: 0, haste: false });
});

test('Red Harvest can only drain the damage that reaches the Hart', () => {
  const hart = world.foes.wood[3];
  hart.hp = 81;
  Object.assign(p, { job: 'Gleaner', hp: 10, zone: 'wood', x: hart.x, z: hart.z + 1.8 });
  world.engage(p, { action: 'skill', target: hart.key }, start);
  expect(hart.hp).toBe(80);
  expect(p.hp).toBe(11);
});

test('a new skill cannot bypass either note with splash, potency or Resonance', () => {
  const hart = world.foes.wood[3];
  hart.hp = 81;
  for (const [t, expected] of [
    [start, 80],
    [start + 4000, 36]
  ]) {
    world.hit(p, hart, 999, t, 'cast');
    expect(hart.hp).toBe(expected);
    expect(hart.phase).toBe('toll');
    hart.phase = 'pursue';
  }
});

test.each(Object.entries(creatures).map(([key, spec]) => [key, spec.respawnSeconds]))(
  '%s waits its full %i seconds after defeat and returns as a new life',
  (name, seconds) => {
    const matches = (e) => e.name === name || e.rare?.name === name;
    const zone = Object.keys(world.foes).find((id) => world.foes[id].some(matches));
    const slot = world.foes[zone].find(matches);
    if (creatures[name].rare) {
      slot.nextRare = true;
      world.foes[zone][slot.id] = respawnEnemy(zone, slot, start);
    }
    const e = world.foes[zone][slot.id];
    e.hp = 1;
    p.zone = zone;
    world.hit(p, e, 1, start, 'attack');
    const until = start + seconds * 1000;
    expect(e.respawn).toBe(until);
    world.tick(until - 1);
    expect(world.foes[zone][e.id]).toBe(e);
    world.tick(until);
    expect(world.foes[zone][e.id]).toMatchObject({
      name: slot.name,
      life: e.life + 1,
      hp: creatures[slot.name].hp,
      phase: 'roam'
    });
    expect(world.foes[zone][e.id].key).not.toBe(e.key);
  }
);

test('daily and longer timers survive an empty world without short tick or timer limits', () => {
  const spec = creatures['Tuft hare'];
  const original = spec.respawnSeconds;
  try {
    spec.respawnSeconds = 2 * 24 * 3600;
    const e = strikeHare();
    const afterDay = world.play('a', idle, start + 86400000).state;
    expect(afterDay.enemies.find((enemy) => enemy.id === e.id)).toBeUndefined();
    const afterTwo = world.play('a', idle, start + 172800000).state;
    expect(afterTwo.enemies.find((enemy) => enemy.id === e.id)?.key).toBe('downs-0-2');
  } finally {
    spec.respawnSeconds = original;
  }
});

test('level advantage is halved before the group bonus and a stronger foe pays at most 500 base', () => {
  expect([1, 2, 3, 4, 5, 6, 7].map((n) => rules.baseExp(1, n))).toEqual([100, 50, 25, 12.5, 0, 0, 0]);
  expect([1, 2, 3, 8, 9, 10, 80].map((n) => rules.baseExp(n, 1))).toEqual([
    100, 150, 200, 450, 500, 500, 500
  ]);
  expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => rules.share(5, 5, n))).toEqual([
    0, 100, 60, 47, 40, 36, 33, 31, 30
  ]);
  expect(rules.share(2, 6, 8)).toBe(0);
  expect(rules.share(2, 5, 8)).toBe(4);
  expect(rules.share(99, 1, 2)).toBe(300);
});

test('a later cap preserves the seven opening levels and grows the cost of each new level', () => {
  const { thresholds } = require('../../../services/bellward/progression');
  expect(levels).toEqual([0, 240, 640, 1300, 2400, 3700, 5300, 7500, 10300, 13700]);
  expect(thresholds(11)).toEqual([...levels, 17700]);
  expect(levels).toHaveLength(10);
});
