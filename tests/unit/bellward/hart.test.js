const { World } = require('../../../services/bellward/world');
const { build } = require('../../../services/bellward/inventory');
const { creatures, levels } = require('../../../services/bellward/catalog');

const start = 10000;
const idle = { x: 0, z: 0, action: '' };
let world, hart;
function party(count) {
  world = new World({ roll: () => 25 });
  hart = world.foes.wood.find((e) => e.name === 'Hollow Hart');
  hart.wait = Infinity;
  for (let i = 0; i < count; i++) {
    world.play(String(i), idle, start);
    const p = world.characters.get(String(i));
    Object.assign(p, { zone: 'wood', x: hart.x, z: hart.z + 2.2, stage: 3, regen: Infinity });
  }
  return [...world.characters.values()];
}

function brace(p) {
  // Set up the frame before crossing the threshold with a real ability.
  hart.hp = 98;
  world.engage(p, { action: 'skill', target: hart.key }, start);
  expect(hart).toMatchObject({ hp: 80, phase: 'toll', tollEnd: start + 3000, chain: null });
}

test('the first note pauses attacks, including simultaneous skills and splash, without spending cooldowns', () => {
  const [a, b, c, d] = party(4);
  brace(a);
  expect(world.snapshot(a, start).enemies.find((e) => e.key === hart.key).pulse).toEqual({
    ms: 3000,
    radius: 4,
    duration: 3000
  });
  world.engage(b, { action: 'skill', target: hart.key }, start);
  expect(b).toMatchObject({ target: hart.id, statuses: [], cooldowns: {}, recast: 0 });
  expect(b.message).toMatch(/braced/);
  b.job = 'Cinder';
  const moth = world.foes.wood[0];
  Object.assign(moth, { x: hart.x + 2, z: hart.z, wait: Infinity });
  world.engage(b, { action: 'skill', target: moth.key }, start);
  expect(moth.hp).toBeLessThan(creatures[moth.name].hp);
  expect(hart).toMatchObject({ hp: 80, focus: a.id, phase: 'toll' });
  c.job = 'Cantor';
  d.hp = 12;
  world.engage(c, { action: 'skill', target: hart.key }, start);
  expect(d.hp).toBe(36);
  expect(c.cooldowns['Cantor/skill']).toBeGreaterThan(start);
  world.tick(start + 250);
  expect(hart.hp).toBe(80);
  expect(a.swing).toBe(0);
  expect(a.stage).toBe(3);
  expect(world.snapshot(a, start + 250).loot.open).toEqual([]);
});

test('the note checks current positions including the four metre rim and bystanders, once, at the deadline', () => {
  const [guard, rim, evade, abroad, arriving, frail] = party(6);
  build(guard).outfit.body = 'Coat';
  guard.bag.Coat = 1;
  arriving.z = hart.z + 7;
  abroad.zone = 'downs';
  frail.hp = 3;
  brace(guard);
  for (let t = 250; t < 3000; t += 250) world.tick(start + t);
  expect(guard.hp).toBe(78);
  expect(rim.hp).toBe(78);
  expect(frail.zone).toBe('wood');
  expect(world.snapshot(guard, start + 2999).enemies.find((e) => e.key === hart.key).pulse.ms).toBe(1);
  rim.z = hart.z + 4;
  evade.z = hart.z + 4.01;
  arriving.z = hart.z + 3.5;
  world.tick(start + 3000);
  expect(guard.hp).toBe(75); // 12 - 6 Hold Fast - 3 coat
  expect(rim.hp).toBe(66);
  expect(evade.hp).toBe(78);
  expect(abroad.hp).toBe(78);
  expect(arriving.hp).toBe(66);
  expect(frail.zone).toBe('room');
  expect(world.snapshot(guard, start + 3000).enemies.find((e) => e.key === hart.key).pulse).toBeUndefined();
  world.tick(start + 3250);
  expect(hart.hp).toBe(73);
  expect(guard.hp).toBe(75);
  expect(world.events.filter((e) => e.action === 'wave')).toHaveLength(4);
  expect(world.events.filter((e) => e.action === 'toll')).toHaveLength(1);
});

test('escaping pursuit cancels the note without healing the Hart', () => {
  const [leader, visitor] = party(2);
  brace(leader);
  leader.z = hart.z + 29;
  world.tick(start + 250);
  expect(hart).toMatchObject({ phase: 'return', tollEnd: 0, hp: 80, focus: null });
  expect(leader.target).toBeNull();
  world.tick(start + 3000);
  expect(visitor.hp).toBe(78);
  expect(world.events.some((e) => e.action === 'toll')).toBe(false);
});

test('eight simultaneous attacks cannot skip either note or create an early drop', () => {
  const team = party(8);
  const command = { ...idle, action: 'skill', target: hart.key };
  // Even a max-level group with the hardest opening hit can only charge one
  // note per threshold. A friend who evaded both still shares the actual kill.
  for (const p of team) {
    p.job = 'Kestrel';
    p.xp.Kestrel = levels.at(-1);
    build(p).outfit.weapon = 'Bow';
    p.bag.Bow = 1;
  }
  for (let i = 0; i < team.length; i++) world.play(String(i), command, start + 125);
  expect(hart.phase).toBe('toll');
  expect(team[7].recast).toBe(0);
  team[7].z = hart.z + 8;
  const notes = () => world.events.filter((e) => e.action === 'toll').length;
  let t = 250;
  for (; t <= 8000 && hart.hp > 0; t += 125) {
    for (const [i, p] of team.entries()) {
      const input = !p.recast && hart.hp > 0 ? command : idle;
      const response = world.play(String(i), input, start + t);
      expect(response.status).toBe(200);
      if (notes() < 2) {
        expect(response.state.loot.open).toEqual([]);
        expect(p.stage).toBe(3);
      }
    }
  }
  expect(t).toBeGreaterThan(6000);
  expect(hart.hp).toBeLessThanOrEqual(0);
  expect(notes()).toBe(2);
  expect(world.events.filter((e) => e.action === 'brace')).toHaveLength(2);
  expect(world.events.some((e) => e.action === 'wave' && e.target === team[7].id)).toBe(false);
  const state = world.snapshot(team[7], start + t);
  expect(state.loot.open).toMatchObject([{ source: 'Hollow Hart', item: 'antler', seconds: 60 }]);
  expect(state.loot.open[0].choices).toHaveLength(8);
  for (const p of team) expect(p).toMatchObject({ stage: 4, xp: { Kestrel: levels.at(-1) } });
});
