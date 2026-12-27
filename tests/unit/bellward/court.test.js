const { World } = require('../../../services/bellward/world');
const { encode, decode } = require('../../../services/bellward/checkpoint');
const { levels, zones, recipes, jobs, equipment, creatures } = require('../../../services/bellward/catalog');
const { gainExperience, rules } = require('../../../services/bellward/inventory');
const { free } = require('../../../multiplayer/bellward/js/field');
const { expedition } = require('../../../multiplayer/bellward/scripts/measure-nest.cjs');

const idle = { action: '', x: 0, z: 0 };
let world, now, p, peer;
function play(action = '', data = {}, owner = 'a') {
  const reply = world.play(owner, { ...idle, action, ...data }, (now += 125));
  expect(reply.status).toBe(200);
  return reply.state.me;
}
function stand(field, name, courier = p) {
  const { x, z } = world.sites[field].find((s) => s.name === name);
  Object.assign(courier, { zone: field, x, z });
}
function speak(field, name) {
  stand(field, name);
  return play('use');
}
function restore() {
  world = decode(encode(world), now);
  play();
  play('', {}, 'b');
  [p, peer] = world.party;
}
beforeEach(() => {
  world = new World({ roll: () => 25 });
  now = 10000;
  play();
  play('', {}, 'b');
  [p, peer] = world.party;
});

test('an earlier company retains life references for absent enemies and wakes the new patrols', () => {
  p.xp.Bulwark = 5300;
  Object.assign(p, { zone: 'mead', x: 0, z: -42, signal: 'rung' });
  const data = JSON.parse(encode(world));
  data.spawns = data.spawns.filter(([zone, i]) => zone !== 'nest' && !(zone === 'wood' && i >= 12));
  const hart = data.spawns.find(([zone, i]) => zone === 'wood' && i === 3);
  hart[4] = now + 60000;
  const saved = decode(JSON.stringify(data), now);
  expect(saved.characters.get('a')).toMatchObject({
    home: 'city',
    zone: 'mead',
    signal: 'rung',
    xp: { Bulwark: 5300 }
  });
  expect(saved.foes.wood[3]).toMatchObject({ life: hart[3], hp: 0, respawn: now + 60000 });
  expect(saved.foes.wood.slice(12).map((e) => e.name)).toEqual(['Rime moth', 'Ironback']);
  expect(saved.foes.nest).toHaveLength(11);
});

test('the Swift & Crown changes only its guest’s home, chest and return after restart', () => {
  p.zone = 'rookfast';
  expect(p.home).toBe('city');
  p.storage.ore = 4;
  expect(speak('rookfast', 'Your room')).toMatchObject({
    home: 'rookfast',
    zone: 'room',
    storage: { ore: 4 }
  });
  stand('city', 'Your room', peer);
  play('use', {}, 'b');
  expect(world.snapshot(peer, now).party.find((a) => a.id === p.id)).not.toHaveProperty('x');
  expect(peer.home).toBe('city');
  expect(peer.storage).toEqual({});
  restore();
  expect(play('leave')).toMatchObject({ zone: 'rookfast', x: -15, z: 24 });
  p.hp = 1;
  p.zone = 'nest';
  world.strike('nest', world.foes.nest[0], p, now);
  expect(p.zone).toBe('room');
  expect(play('leave')).toMatchObject({ zone: 'rookfast', x: -15, z: 24 });
  expect(speak('city', 'Your room').home).toBe('city');
});

test.each([
  ['Regent Elin', 'Tavia', 'swifts', 36],
  ['Archivist Vale', 'Bellfounder', 'founder', 38]
])('%s hears a personal report only once', (giver, witness, key, pay) => {
  expect(speak('rookfast', witness)[key]).toBeUndefined();
  expect(speak('rookfast', 'Audience chamber')).toMatchObject({ zone: 'court', home: 'city' });
  expect(speak('court', giver)[key]).toBe('asked');
  expect(speak('court', 'Swift Court').zone).toBe('rookfast');
  expect(speak('rookfast', witness)[key]).toBe('return');
  restore();
  for (let i = 0; i < 2; i++) expect(speak('court', giver)).toMatchObject({ [key]: 'done', marks: pay });
  expect(peer[key]).toBeUndefined();
  expect(world.snapshot(peer, now).party[0]).not.toHaveProperty(key);
});

test('the west watch starts at eight, counts each sentry once and needs a new conversation before the boss', () => {
  gainExperience(p, levels[6]);
  p.xp.Cantor = levels[9];
  expect(speak('court', 'Marshal Io').hunt).toBeUndefined();
  gainExperience(p, levels[7] - levels[6]);
  expect(speak('court', 'Marshal Io').hunt).toBe('sentries');
  const help = (e, zone, gap) => {
    Object.assign(peer, { zone, x: e.x, z: e.z });
    Object.assign(p, { zone, x: e.x + gap, z: e.z });
    e.hp = 1;
    world.hit(peer, e, 1, now, 'attack');
  };
  help(world.foes.wood[12], 'wood', 12.1);
  expect(p.hunt).toBe('sentries');
  help(world.foes.wood[13], 'wood', 12);
  expect(p.hunt).toBe('iron');
  restore();
  help(world.foes.wood[13], 'wood', 0);
  expect(p.hunt).toBe('iron');
  help(world.foes.wood[12], 'wood', 0);
  expect(p.hunt).toBe('report');
  expect(speak('court', 'Marshal Io')).toMatchObject({ hunt: 'invited', marks: 80 });
  help(world.foes.nest.at(-1), 'nest', 0);
  expect(p.hunt).toBe('invited');
  expect(speak('court', 'Marshal Io').hunt).toBe('bough');
  restore();
  help(world.foes.nest.at(-1), 'nest', 0);
  expect(p.hunt).toBe('return');
  expect(peer.hunt).toBeUndefined();
  for (let i = 0; i < 2; i++)
    expect(speak('court', 'Marshal Io')).toMatchObject({ hunt: 'done', marks: 260 });
});

test('all three protected rings resolve before the company can win ivory and make the diadem', () => {
  const boss = world.foes.nest.at(-1);
  const cooldown = 300000;
  const participants = [p, peer];
  for (const [i, courier] of participants.entries()) {
    gainExperience(courier, levels[9]);
    Object.assign(courier, {
      zone: 'nest',
      x: boss.x + 5.5 + i * 0.01,
      z: boss.z,
      hunt: 'bough',
      regen: now + 20000,
      safeUntil: now + 20000
    });
  }
  boss.focus = p.id;
  for (const hp of [480, 280, 100]) {
    const before = p.hp;
    world.hit(p, boss, 1000, now, 'attack');
    world.hit(peer, boss, 1000, now, 'attack');
    expect(boss).toMatchObject({ hp, phase: 'toll' });
    const visible = world.snapshot(peer, now).enemies.find((e) => e.key === boss.key);
    expect(visible.pulse).toEqual({ ms: 3000, duration: 3000, radius: 5.5 });
    expect(world.loot.open.size).toBe(0);
    world.tick(now + 2999);
    expect(p.hp).toBe(before);
    const outside = peer.hp;
    now += 3000;
    world.tick(now);
    expect(p.hp).toBe(before - 44); // Iron skin and Tempered hide absorb two points at the exact rim.
    expect(peer.hp).toBe(outside);
    expect(boss.phase).toBe('pursue');
  }
  world.hit(peer, boss, 1000, now, 'attack');
  expect(boss.respawn).toBe(now + cooldown);
  expect(participants.map((a) => a.hunt)).toEqual(['return', 'return']);
  const lots = world.snapshot(p, now).loot.open;
  expect(lots.map((lot) => lot.item)).toEqual(['ivory', 'antler']);
  restore();
  for (const { id } of lots) {
    play('roll', { drop: id });
    play('pass', { drop: id }, 'b');
  }
  now += 60000;
  stand('rookfast', 'Senn');
  p.bag.silk = 1;
  expect(play('Diadem').bag).toMatchObject({ Diadem: 1, ivory: 0, antler: 0, silk: 0 });
  expect(peer.bag.ivory).toBeUndefined();
  expect(play('equip', { item: 'Diadem', slot: 'charm' }).kit.outfit.charm).toBe('Diadem');
  restore();
  expect(p.training.Bulwark.outfit.charm).toBe('Diadem');
  expect(world.foes.nest.at(-1).hp).toBe(0);
});

test.each(['home', 'hunt', 'swifts', 'founder', 'destination', 'forge', 'healAt'])(
  'a command cannot supply %s',
  (key) => {
    expect(world.play('a', { ...idle, action: 'use', [key]: 'rookfast' }, now + 125)).toEqual({
      status: 400
    });
    expect(p).toMatchObject({ zone: 'city', home: 'city', marks: 0 });
  }
);

test('Ren switches jobs and paths locally without losing accepted work', () => {
  gainExperience(p, levels[7]);
  speak('court', 'Marshal Io');
  expect(play('Cantor').job).toBe('Bulwark');
  stand('rookfast', 'Captain Ren');
  expect(play('Cantor')).toMatchObject({ job: 'Cantor', level: 1, hunt: 'sentries' });
  expect(play('branch', { first: 1 }).kit.first).toBe(1);
  expect(play('Bulwark')).toMatchObject({ job: 'Bulwark', level: 8, hunt: 'sentries' });
});

test.each(['Lio', 'Fara', 'Meret'])('%s checks the counter, personal ticket and price', (name) => {
  p.marks = 200;
  stand('rookfast', name);
  const { ticket } = play().trade;
  const { stock } = require('../../../services/bellward/catalog').merchants[name];
  const [item, cost] = Object.entries(stock)[0];
  const order = { merchant: name, item, amount: 1, ticket };
  stand('rookfast', name, peer);
  peer.marks = 200;
  expect(play('buy', order, 'b').marks).toBe(200);
  expect(play('buy', order).marks).toBe(200 - cost);
  expect(play('buy', order).marks).toBe(200 - cost);
  const next = play().trade.ticket;
  stand('city', 'Nim');
  expect(play('buy', { ...order, ticket: next }).marks).toBe(200 - cost);
});

test.each(Object.keys(equipment).filter((key) => equipment[key].forge))(
  'only Senn can make %s and the result persists',
  (key) => {
    p.bag = { ...recipes[key] };
    stand('city', 'Vey');
    expect(play(key).bag).toEqual(recipes[key]);
    expect(rules.recipeHere('city', key)).toBe(false);
    stand('rookfast', 'Meret');
    expect(play(key).bag).toEqual(recipes[key]);
    stand('rookfast', 'Senn');
    expect(play(key).bag[key]).toBe(1);
    expect(Object.keys(recipes[key]).every((k) => !p.bag[k])).toBe(true);
    restore();
    expect(p.bag[key]).toBe(1);
  }
);

test.each(Object.entries(jobs))('%s keeps weapon reach and offhand rules', (job, { weapon, range }) => {
  const item = 'Rook' + weapon;
  expect(rules.restriction(job, {}, item)).toBe('');
  expect(equipment[item].stats.power).toBeGreaterThan(equipment[weapon].stats.power);
  expect(equipment[item].reach).toBe(range);
  expect(equipment[item].twoHands).toBe(equipment[weapon].twoHands);
});

test('all public stops are reachable from the entrance on foot', () => {
  for (const [zone, x, z] of [
    ['rookfast', 0, 35],
    ['court', 0, 11],
    ['nest', 26, 0]
  ]) {
    const open = [[x, z]],
      seen = new Set();
    for (const [u, v] of open) {
      if (seen.has(u + ',' + v) || !free(zones[zone], u, v)) continue;
      seen.add(u + ',' + v);
      open.push([u - 1, v], [u + 1, v], [u, v - 1], [u, v + 1]);
    }
    for (const site of zones[zone].sites) {
      expect(
        [...seen].some((pos) => {
          const [a, b] = pos.split(',').map(Number);
          return Math.hypot(site.x - a, site.z - b) < 2;
        })
      ).toBe(true);
    }
  }
});

test('the paved circuit passes under the bridge and around both sides of the keep', () => {
  for (let z = -26; z <= 21; z += 0.2) {
    expect(free(zones.rookfast, 43, z)).toBe(true);
    expect(free(zones.rookfast, -27, z)).toBe(true);
  }
  for (let x = -27; x <= 43; x += 0.2) {
    expect(free(zones.rookfast, x, 21)).toBe(true);
    expect(free(zones.rookfast, x, -26)).toBe(true);
  }
});

test('Thornhush has denser patrols and stronger residents than the surrounding Stillwood', () => {
  function density({ outline, spawns }) {
    const twiceArea = outline.reduce((sum, [x, z], i) => {
      const [prevX, prevZ] = outline.at(i - 1);
      return sum + prevX * z - prevZ * x;
    }, 0);
    return spawns.length / (Math.abs(twiceArea) / 2);
  }
  const ranks = (zone) => zone.spawns.map(({ name }) => creatures[name].level);
  expect(density(zones.nest)).toBeGreaterThan(density(zones.wood));
  expect(Math.min(...ranks(zones.nest))).toBeGreaterThan(Math.max(...ranks(zones.wood)));
});

test('two prepared couriers can clear all eleven encounters through ordinary commands', () => {
  expect(expedition('Bulwark').cleared).toBe(zones.nest.spawns.length);
});

test.each([125, 1000])(
  'a Kestrel and Cantor can sweep the returning patrols at a minimum action interval of %i ms',
  (interval) => {
    expect(expedition('Kestrel', { interval })).toMatchObject({ cleared: zones.nest.spawns.length, living: 0 });
  }
);
