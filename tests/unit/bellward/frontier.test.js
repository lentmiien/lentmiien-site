const { World } = require('../../../services/bellward/world');
const { zones, levels, jobs, recipes, techniques, creatures } = require('../../../services/bellward/catalog');
const { build, stats, maxHp, rules } = require('../../../services/bellward/inventory');
const { senses } = require('../../../services/bellward/actors');
const {
  free,
  distance,
  restored,
  trackPoint,
  trackDistance,
  freightZ,
  ground
} = require('../../../multiplayer/bellward/js/field');

const idle = { action: '', x: 0, z: 0 };
let world, p, friend, now;
beforeEach(() => {
  now = 10000;
  world = new World({ roll: () => 25 });
  for (const id of ['a', 'b']) world.play(id, idle, now);
  [p, friend] = world.party;
});

function act(action = '', fields = {}, id = 'a') {
  const result = world.play(id, { ...idle, action, ...fields }, (now += 125));
  expect(result.status).toBe(200);
  return result.state;
}

function visit(zone, id, who = p) {
  const site = zones[zone].sites.find((s) => s.id === id || s.name === id);
  Object.assign(who, { zone, x: site.x, z: site.z });
  return act('use', {}, who === p ? 'a' : 'b').me;
}

const roads = Object.entries(zones).flatMap(([from, field]) =>
  field.sites.filter((site) => site.to).map((s) => [from, s.to, s])
);
test.each(roads)('%s to %s preserves a diagonal crossing and clears the return trigger', (from, to, road) => {
  const { nx, nz, x, z, halfWidth } = road;
  const reverse = zones[to].sites.find((s) => s.to === from);
  expect(reverse.deckLength).toBe(road.deckLength);
  expect(reverse).toMatchObject({ nx: nx ? -nx : 0, nz: nz ? -nz : 0, halfWidth });
  // The endpoint of the intent would be outside. The intersection is inside.
  const side = halfWidth - 0.35;
  Object.assign(p, {
    zone: from,
    x: x - nx * 0.25 - nz * side,
    z: z - nz * 0.25 + nx * side,
    loudUntil: now + 500
  });
  const { me } = act('use', { x: nx - nz, z: nz + nx });
  expect(me.zone).toBe(to);
  expect(me.x).toBeCloseTo(road.arrivalX - nz * (side + 0.25));
  expect(me.z).toBeCloseTo(road.arrivalZ + nx * (side + 0.25));
  expect(free(zones[to], me.x, me.z)).toBe(true);
  expect(distance(me, reverse)).toBeGreaterThan(3);
  expect(p.loudUntil).toBe(0);
  expect(p.safeUntil).toBe(now + 2000);
  expect(act().me.zone).toBe(to);
  for (let i = 0; i < 12 && p.zone === to; i++) act('', { x: -nx, z: -nz });
  expect(p.zone).toBe(from);
  expect(free(zones[from], p.x, p.z)).toBe(true);
});

test('walking across the cut is deliberate, including after a reconnect beside the road', () => {
  Object.assign(p, { zone: 'downs', x: -70.94, z: 3.5 });
  for (let i = 0; i < 4; i++) expect(act('', { x: -1 }).me.zone).toBe('downs');
  p.z = -1.8;
  now += 9000;
  expect(act('', { x: -1 }).me.zone).toBe('downs');
  expect(act('', { x: -1, walk: true }).me).toMatchObject({ zone: 'stair', x: 54, z: -1.8 });
  expect(act('', { x: -1 }).me.x).toBeLessThan(54);
});

test('each witness gives a second explanation without starting or completing the request', () => {
  expect(visit('stair', 'Fen').message).toContain('stone');
  expect(p.stair).toBeUndefined();
  expect(visit('stair', 'rigger').message).toMatch(/gust.*counterweight.*northwest/);
  expect(visit('mere', 'Rill').message).toContain('piles');
  expect(p.mere).toBeUndefined();
  expect(visit('mere', 'keeper').message).toMatch(/Father’s lamps.*Wax eel.*east and north/);
  expect(p.marks).toBe(0);
});

test('the cradle requires personal repairs, pays once and returns an unengaged rider only', () => {
  expect(visit('downs', 'landing').message).toContain('Iven');
  expect(p.zone).toBe('downs');
  expect(p.stair).toBeUndefined();
  expect(visit('stair', 'lift').message).toContain('Iven');
  expect(visit('stair', 'weight').stair).toBeUndefined();
  expect(visit('stair', 'rigger').stair).toBe('started');
  expect(visit('stair', 'lift').message).toContain('counterweight');
  expect(visit('stair', 'weight').stair).toBe('secured');
  expect(visit('stair', 'rigger').stair).toBe('secured');
  expect(visit('stair', 'lift')).toMatchObject({ stair: 'done', marks: 40, zone: 'stair' });
  expect(visit('stair', 'lift', friend).stair).toBeUndefined();
  expect(friend.marks).toBe(0);
  const kite = world.foes.stair.find((e) => e.name === 'Mill kite');
  Object.assign(kite, { focus: p.id, phase: 'pursue' });
  expect(world.use(p, { action: 'use' }, now)).toContain('combat');
  expect(p.zone).toBe('stair');
  kite.focus = null;
  expect(act('use').me).toMatchObject({ zone: 'downs', marks: 40, stair: 'done' });
  expect(free(zones.downs, p.x, p.z)).toBe(true);
  expect(restored(p, 'landing')).toBe(true);
  expect(restored(friend, 'landing')).toBe(false);
  expect(act('use').me.message).toContain('empty cradle');
  expect(p.zone).toBe('downs');
  expect(visit('stair', 'weight').stair).toBe('done');
  expect(visit('stair', 'lift').marks).toBe(40);
  expect(p.stage).toBe(0);
  expect(p.survey).toBeUndefined();
});

test.each([
  ['east', 'north'],
  ['north', 'east']
])('lamp oil is personal, then %s and %s work in either order', (first, second) => {
  expect(visit('mere', first).mere).toBeUndefined();
  for (const who of [p, friend]) visit('mere', 'keeper', who);
  expect(visit('mere', second).mere[second]).toBe(false);
  const eel = world.foes.mere[0];
  for (const who of [p, friend]) Object.assign(who, { x: eel.x, z: eel.z + 2 });
  world.hit(p, eel, eel.hp, now, 'attack');
  expect(p.mere.oil).toBe(true);
  expect(friend.mere.oil).toBe(true);
  const { loot, party } = act();
  expect(loot.open).toHaveLength(1);
  expect(loot.open[0].item).toBe('wax');
  expect(party.every((a) => !('mere' in a) && !('stair' in a))).toBe(true);
  expect(visit('mere', first).mere[first]).toBe(true);
  expect(visit('mere', first).mere[second]).toBe(false);
  expect(visit('mere', 'keeper').marks).toBe(0);
  visit('mere', second);
  expect(visit('mere', 'keeper').mere.done).toBe(true);
  expect(visit('mere', 'keeper').marks).toBe(56);
  expect(p.bag.wax).toBeUndefined();
  expect(friend.mere).toEqual({ north: false, east: false, done: false, oil: true });
  expect(friend.marks).toBe(0);
});

test('only accepted requests within the existing reward circle get oil, even at cap', () => {
  const eel = world.foes.mere[0];
  visit('mere', 'keeper');
  p.xp.Bulwark = levels.at(-1);
  Object.assign(p, { x: eel.x + 12.01, z: eel.z });
  Object.assign(friend, { zone: 'mere', x: eel.x, z: eel.z });
  world.hit(friend, eel, eel.hp, now, 'attack');
  expect(friend.bag.wax).toBe(1);
  expect(friend.mere).toBeUndefined();
  expect(p.mere.oil).toBe(false);
  const next = world.foes.mere[1];
  Object.assign(p, { x: next.x - 12, z: next.z });
  Object.assign(friend, { x: next.x, z: next.z });
  world.hit(friend, next, next.hp, now, 'attack');
  expect(p.mere.oil).toBe(true);
  expect(p.xp.Bulwark).toBe(levels.at(-1));
});

test.each([{ id: 'lift' }, { to: 'mere' }, { mere: { done: true } }, { stair: 'done' }, { oil: true }])(
  'use refuses client-selected progress %j',
  (fields) => {
    expect(world.play('a', { ...idle, action: 'use', ...fields }, now + 125).status).toBe(400);
    expect(p).toMatchObject({ zone: 'city', marks: 0 });
    expect(p.stair).toBeUndefined();
    expect(p.mere).toBeUndefined();
  }
);

test.each(Object.keys(jobs))('%s learns both techniques only on its own EXP track', (job) => {
  p.job = job;
  for (const { at, id } of techniques) {
    p.xp[job] = levels[at - 1] - 1;
    expect(act(id).me.message).toContain('locked');
    const binding = { slot: 8, set: 0, key: id };
    expect(act('bind', binding).me.message).toContain('locked');
    p.xp[job]++;
    expect(act('bind', binding).me.kit.sets[0][8]).toBe(id);
    expect(rules.bindingAllowed(job, build(p), at, id)).toBe(true);
  }
  p.job = job === 'Cantor' ? 'Bulwark' : 'Cantor';
  expect(act('lampguard').me.message).toContain('locked');
});

test('Updraft leaves a six-second opening for a different courier and respects recast', () => {
  const kite = world.foes.stair.find((e) => e.name === 'Mill kite');
  for (const who of [p, friend]) Object.assign(who, { zone: 'stair', x: kite.x, z: kite.z + 2 });
  p.xp.Bulwark = 3700;
  const target = kite.key;
  expect(act('updraft', { target: 'mere-0-1' }).me.cooldowns.updraft).toBe(0);
  const before = kite.hp;
  expect(act('updraft', { target }).me.cooldowns.updraft).toBe(18);
  expect(kite.hp).toBe(before - 24);
  const opening = (who, time) => world.snapshot(who, time).enemies.find((e) => e.key === target).opening;
  expect(opening(p, now)).toBeUndefined();
  expect(opening(friend, now)).toBe(6);
  expect(opening(friend, now + 6000)).toBeUndefined();
  expect(act('updraft', { target }).me.message).toContain('recharging');
  world.engage(friend, { action: 'skill', target }, now + 5100);
  expect(friend.message).toContain('Resonance');
  expect(kite.hp).toBe(before - 24 - 18 - 12);
});

test('Lampguard only aids local allies inside six metres and expires after four seconds', () => {
  p.xp.Bulwark = 5300;
  Object.assign(p, { zone: 'mere', x: 0, z: 0, hp: 50, regen: Infinity });
  Object.assign(friend, { zone: 'mere', x: 6, z: 0, hp: 50, regen: Infinity });
  for (const [id, zone, x] of [
    ['c', 'wood', 0],
    ['d', 'mere', 6.01]
  ]) {
    world.play(id, idle, now);
    Object.assign(world.characters.get(id), { zone, x, z: 0, hp: 50, regen: Infinity });
  }
  const { me } = act('lampguard');
  expect(me).toMatchObject({ hp: 64, target: null, effects: { guard: 5 }, cooldowns: { lampguard: 32 } });
  expect(friend.hp).toBe(64);
  expect(world.snapshot(friend, now + 4000).me.effects.guard).toBe(0);
  for (const id of ['c', 'd']) expect(world.characters.get(id).hp).toBe(50);
});

test.each(['Gaiters', 'Wick'])('%s consumes the right materials at Vey and works in a loadout', (piece) => {
  const cost = recipes[piece];
  Object.assign(p.bag, cost);
  expect(act(piece).me.message).toContain('Vey');
  visit('city', 'Vey');
  expect(act(piece).me.bag[piece]).toBe(1);
  for (const material of Object.keys(cost)) expect(p.bag[material]).toBe(0);
  expect(act(piece).me.message).toContain('Already crafted');
  const slot = piece === 'Gaiters' ? 'feet' : 'charm';
  expect(act('equip', { slot, item: piece }).me.kit.outfit[slot]).toBe(piece);
  expect(stats(p)).toMatchObject(piece === 'Gaiters' ? { defense: 1, regen: 3 } : { potency: 3, healing: 3 });
  expect(maxHp(p)).toBe(78);
});

test.each([
  ['stair', -48, 60],
  ['mere', -56, 55],
  ['rise', -66, 66],
  ['downs', -71, 0]
])('%s cart track or causeway stays clear through bends, including generated cover', (zone, start, end) => {
  const blocked = [];
  for (let i = start + 0.1; i < end; i += 0.2) {
    const [x, z] = zone === 'downs' ? [i, freightZ(i)] : trackPoint(zone, i);
    if (!free(zones[zone], x, z, 0.66) || trackDistance(zone, x, z) > 0.001) blocked.push({ x, z });
  }
  expect(blocked).toEqual([]);
});

test('the bridge and causeway are level across both lips and start outside every patrol', () => {
  for (const [from, to, s] of roads.filter(([, , site]) => site.deckLength)) {
    const y = ground(from, s.x, s.z);
    for (const side of [-s.halfWidth, 0, s.halfWidth]) {
      const dx = -s.nz * side,
        dz = s.nx * side;
      expect(ground(from, s.x + dx, s.z + dz)).toBeCloseTo(y);
      const arrival = { x: s.arrivalX + dx, z: s.arrivalZ + dz };
      for (const foe of zones[to].spawns) {
        const { notice, roam } = creatures[foe.name];
        expect(distance(foe, arrival)).toBeGreaterThan(notice + roam);
      }
    }
  }
});

test('the Glassmere causeway lands on dry ground across its full width', () => {
  const road = zones.wood.sites.find((s) => s.to === 'mere');
  let lowest = Infinity;
  for (let i = -10; i <= 10; i++) {
    const x = road.arrivalX + (i * road.halfWidth) / 10;
    for (let z = road.arrivalZ - 5; z <= road.arrivalZ + 6; z += 0.25) {
      lowest = Math.min(lowest, ground('mere', x, z));
    }
  }
  expect(lowest).toBeGreaterThan(0.1);
});

test('Mill kites lose sight through mill walls, but can see across low brine pans', () => {
  const kite = world.foes.stair.find((e) => e.name === 'Mill kite');
  Object.assign(kite, { x: 17.2, z: -8, angle: Math.PI / 2 });
  Object.assign(p, { x: 26.6, z: -8 });
  expect(senses(zones.stair, kite, p, now + 3000)).toBe(false);
  Object.assign(kite, { x: 26.4, z: -7 });
  Object.assign(p, { x: 34, z: -7 });
  expect(senses(zones.stair, kite, p, now + 3000)).toBe(true);
  kite.angle = -Math.PI / 2;
  expect(senses(zones.stair, kite, p, now + 3000)).toBe(false);
  expect(senses(zones.stair, world.foes.stair[0], p, now + 3000)).toBe(false);
});

test('Wax eels follow loud footfalls only, with an inclusive nine metre boundary', () => {
  const eel = world.foes.mere[0];
  Object.assign(p, { x: eel.x, z: eel.z + 9, loudUntil: now + 3100 });
  expect(senses(zones.mere, eel, p, now + 3000)).toBe(true);
  expect(senses(zones.mere, eel, p, now + 3100)).toBe(false);
  p.z += 0.01;
  expect(senses(zones.mere, eel, p, now + 3000)).toBe(false);
});

test('an eel hunt before taking the request yields wax alone, even if a hunter carries it back', () => {
  const eel = world.foes.mere[0];
  Object.assign(p, { zone: 'mere', x: eel.x, z: eel.z });
  world.hit(p, eel, eel.hp, now, 'attack');
  expect(p.bag.wax).toBe(1);
  expect(visit('mere', 'keeper').mere.oil).toBe(false);
  expect(visit('mere', 'east').mere.east).toBe(false);
  expect(p.bag.wax).toBe(1);
  expect(world.events.some((e) => e.target === 'east')).toBe(false);
});

test('use cannot move either request forward from outside three metres', () => {
  visit('stair', 'rigger');
  Object.assign(p, { x: 10, z: 20.99 });
  expect(act('use').me.stair).toBe('started');
  p.z = 21;
  expect(act('use').me.stair).toBe('secured');
  expect(act('use').me.stair).toBe('secured');
  expect(world.events.filter((e) => e.target === 'weight' && e.action === 'operate')).toHaveLength(1);
  visit('mere', 'keeper');
  p.mere.oil = true;
  Object.assign(p, { x: 24.99, z: 17 });
  expect(act('use').me.mere.east).toBe(false);
  p.x = 25;
  expect(act('use').me.mere.east).toBe(true);
  expect(restored(friend, 'east')).toBe(false);
});

test('clues survive a defeat, changing job and rejoining, but only during the same world', () => {
  visit('stair', 'rigger');
  visit('stair', 'weight');
  visit('mere', 'keeper');
  const eel = world.foes.mere[0];
  Object.assign(p, { x: eel.x, z: eel.z });
  world.hit(p, eel, eel.hp, now, 'attack');
  visit('mere', 'north');
  p.hp = 1;
  world.strike('mere', world.foes.mere[1], p, now);
  expect(p.zone).toBe('room');
  visit('city', 'Orrin');
  expect(act('Kestrel').me.job).toBe('Kestrel');
  now += 9000;
  expect(act().me).toMatchObject({ stair: 'secured', mere: { oil: true, north: true, east: false } });
  visit('mere', 'east');
  expect(visit('mere', 'keeper').marks).toBe(56);
  expect(visit('stair', 'lift').marks).toBe(96);
  expect(p.stage).toBe(0);
  p.survey = { returned: true, heard: ['fen', 'salt', 'weir'] };
  expect(visit('city', 'Toll').message).toContain('seven arches');
  expect(p.marks).toBe(96);
  const fresh = new World().play('a', idle, now).state.me;
  expect(fresh.marks).toBe(0);
  expect(fresh.stair).toBeUndefined();
  expect(fresh.mere).toBeUndefined();
});

test('both new techniques use the active outfit and Lampguard cannot stack with a stronger guard', () => {
  p.xp.Bulwark = levels.at(-1);
  Object.assign(p.bag, { Wick: 1, Gaiters: 1 });
  build(p).outfit = { weapon: 'TrainingSabre', charm: 'Wick', feet: 'Gaiters' };
  const eel = world.foes.mere[0];
  Object.assign(p, { zone: 'mere', x: eel.x, z: eel.z + 2, hp: 50, regen: Infinity });
  const target = eel.key;
  expect(act('lampguard', { target }).me.hp).toBe(67);
  expect(eel.focus).toBeNull();
  expect(act('updraft', { target }).me.message).toContain('recharging');
  expect(stats(p).defense).toBe(3); // Iron skin, Tempered hide and felt gaiters.
  p.statuses.push({ id: 'guard', magnitude: 6, until: now + 500 });
  world.strike('mere', eel, p, now);
  expect(p.hp).toBe(67 - (21 - 3 - 6));
  world.strike('mere', eel, p, now + 800);
  expect(p.hp).toBe(67 - 12 - 13);
  const before = eel.hp;
  world.engage(p, { action: 'updraft', target }, now + 1500);
  expect(eel.hp).toBe(before - 27);
});

test('the field population places a finite upper bound on simultaneous one-minute lots', () => {
  const slots = Object.values(zones).flatMap((zone) => zone.spawns);
  const lots = slots.reduce((sum, { name, rare }) => {
    const options = rare ? [creatures[name], creatures[rare.name]] : [creatures[name]];
    const fastest = Math.min(...options.map((c) => c.respawnSeconds));
    return sum + Math.max(...options.map((c) => c.loot.length)) * Math.ceil(60 / fastest);
  }, 0);
  expect(lots).toBe(176);
  expect(lots).toBeLessThanOrEqual(256);
});
