const D = require('../../../multiplayer/emberwake/js/data');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { validAction } = require('../../../services/emberwake/protocol');

const alice = 'a'.repeat(24), bob = 'b'.repeat(24);
const event = D.events.winter26;
const christmas = Date.parse('2026-12-25T00:00:00+09:00');
const day = 86400000;
const use = g => g.sea.action(g, { op: 'use' }).ok;

function face(g, host, distance = 2) {
  const { x, y, z } = g.world.eventIsland;
  Object.assign(g.state.player, {
    x: x + host.dx + .5, y: y + .01, z: z + host.dz + .5 + distance,
    yaw: 0, pitch: host.npc ? 0 : Math.atan2(-1.13, distance)
  });
}

function search(g, find) {
  const [x, y, z] = g.world.wayCaches.find(c => c.id === find.cache).chest;
  const [dx, dz] = find.cache === 'starSeal' ? [2, 0] : [0, 2];
  Object.assign(g.state.player, { x: x + .5 + dx, y: y + .01, z: z + .5 + dz, yaw: Math.atan2(dx, dz), pitch: Math.atan2(-1.13, 2) });
  expect(g.target()).toMatchObject({ x, y, z, id: D.ids.wayCoffer });
  return use(g);
}

test('the real calendar changes live without advancing game time or trusting the client', () => {
  let now = event.start - 1;
  const sea = new Simulation(State.initial(123), () => now), a = sea.connect(alice);
  face(a, event.quests[0]);
  expect(use(a)).toBe(false);
  expect(validAction({ op: 'use', eventId: event.id })).toBe(false);
  expect(validAction({ op: 'use', user: bob, gift: true })).toBe(false);
  for (const [time, phase] of [
    [event.start, 'winter26'], [christmas - 1, 'winter26'], [christmas, 'gift'],
    [christmas + day, 'winter26'], [christmas + 6 * day, 'fireworks'],
    [christmas + 8 * day - 1, 'fireworks'], [christmas + 8 * day, 'winter26'],
    [event.end - 1, 'winter26'], [event.end, '']
  ]) {
    now = time;
    sea.tick(0, now);
    expect(sea.frame(a, sea.takeDelta()).self?.eventPhase ?? a.state.eventPhase).toBe(phase);
    expect(sea.time).toBe(0);
  }
  expect(use(a)).toBe(false);
});

test('the Christmas present is personal, in reach, on foot, once, and retriable with pack space', () => {
  let now = christmas - 1;
  const sea = new Simulation(State.initial(123), () => now);
  const a = sea.connect(alice), b = sea.connect(bob);
  face(a, event.gift);
  expect(use(a)).toBe(false);
  now++;
  face(a, event.gift, 8);
  expect(use(a)).toBe(false);
  face(a, event.gift);
  expect(D.events.hostAt(a, { distance: 1 })).toBeNull();
  a.state.player.boat = 1;
  expect(D.events.hostAt(a, null)).toBeNull();
  a.state.player.boat = null;
  Object.assign(a.state.inventory, { stone: 12000, log: 11999 });
  expect(use(a)).toBe(false);
  expect(a.state.eventProgress).toBeNull();
  delete a.state.inventory.log;
  expect(use(a)).toBe(true);
  expect(use(a)).toBe(false);
  const frame = sea.frame(b, sea.takeDelta());
  expect(frame.self.eventProgress).toBeNull();
  expect(JSON.stringify(frame.peers)).not.toMatch(/snowGlobe|eventProgress/);
  face(b, event.gift);
  expect(use(b)).toBe(true);
  const raw = sea.checkpoint();
  const resumed = new Simulation(State.decode(raw, now), () => now).connect(alice);
  expect(use(resumed)).toBe(false);
  expect(resumed.state.inventory.snowGlobe).toBe(1);
  now += day;
  const late = sea.connect('c'.repeat(24));
  face(late, event.gift);
  expect(use(late)).toBe(false);
  expect(late.state.inventory.snowGlobe).toBeUndefined();
  expect(State.decode(raw, event.end).crew.map(c => c.data.inventory.snowGlobe)).toEqual([1, 1]);
});

test('seasonal finds coexist with ordinary loot, stay personal and expire for connected and absent sailors', () => {
  let now = event.start;
  const sea = new Simulation(State.initial(123), () => now);
  const a = sea.connect(alice), b = sea.connect(bob);
  const job = event.quests[0], find = job.finds[0];
  expect(search(a, find)).toBe(true);
  expect(a.state.inventory.starSeal).toBe(1);
  expect(a.state.inventory[find.item]).toBeUndefined();
  for (const g of [a, b]) {
    face(g, job);
    expect(use(g)).toBe(true);
    expect(use(g)).toBe(false);
    expect(search(g, find)).toBe(true);
    expect(g.state.inventory[find.item]).toBe(1);
    expect(g.transfer(null, find.item, 1, true)).toBe(false);
    expect(validAction({ op: 'transfer', item: find.item, count: 1, deposit: true })).toBe(false);
    expect(validAction({ op: 'assign', item: find.item, slot: 2 })).toBe(false);
  }
  expect(use(b)).toBe(true);
  expect(use(b)).toBe(false);
  expect(b.state.inventory.starSeal).toBe(1);
  expect(b.state.inventory[find.item]).toBe(1);
  sea.disconnect(bob);
  const raw = sea.checkpoint();
  const rejoined = new Simulation(State.decode(raw, now), () => now).connect(alice);
  face(rejoined, job);
  Object.assign(rejoined.state.inventory, { stone: 12000, log: 11997 });
  expect(use(rejoined)).toBe(false);
  expect(rejoined.state.inventory[find.item]).toBe(1);
  delete rejoined.state.inventory.log;
  expect(use(rejoined)).toBe(true);
  expect(use(rejoined)).toBe(false);
  expect(rejoined.state.inventory.starcake).toBe(5);
  expect(rejoined.state.inventory[find.item]).toBeUndefined();
  const finished = rejoined.sea.checkpoint();
  expect(use(new Simulation(State.decode(finished, now), () => now).connect(alice))).toBe(false);
  now = event.end;
  expect(State.decode(finished, now).crew[0].data.inventory.starcake).toBe(5);
  expect(use(a)).toBe(false);
  for (const g of [a, sea.connect(bob)]) {
    expect(g.state.eventProgress).toBeNull();
    expect(g.state.inventory[find.item]).toBeUndefined();
    expect(g.state.inventory.starSeal).toBe(1);
  }
  expect(sea.checkpoint()).not.toContain('eventToken');
  expect(JSON.stringify(State.decode(raw, now))).not.toContain('eventToken');
});

test.each(event.quests.slice(1))('$title needs every real coffer, with no free route unlocks', job => {
  const sea = new Simulation(State.initial(123), () => event.start), g = sea.connect(alice);
  face(g, job);
  expect(use(g)).toBe(true);
  expect(g.state.quest.restored).toBe(false);
  // Stage travel to each chart. Use the generated voxel and normal Use action there.
  for (const find of job.finds) {
    face(g, job);
    expect(use(g)).toBe(false);
    if (find.realm !== 'home') sea.enterRealm(g, find.realm);
    expect(search(g, find)).toBe(true);
    expect(g.state.inventory[find.item]).toBe(1);
    if (find.realm !== 'home') sea.enterRealm(g, 'home');
  }
  face(g, job);
  expect(use(g)).toBe(true);
  expect(use(g)).toBe(false);
  expect(g.state.inventory[job.reward]).toBe(job.count);
  expect(Object.keys(g.state.inventory).some(key => D.items[key].temporary)).toBe(false);
});

test('the checkpoint rejects orphan, duplicate, inaccessible or forged festival progress', () => {
  const sea = new Simulation(State.initial(123), () => christmas), g = sea.connect(alice);
  face(g, event.quests[0]);
  use(g);
  search(g, event.quests[0].finds[0]);
  const raw = sea.checkpoint();
  for (const change of [
    p => { p.eventProgress = null; },
    p => { p.eventProgress.id = 'unknown'; },
    p => { p.eventProgress.completed.push('sugar'); },
    p => { p.eventProgress.active.push('sugar'); },
    p => { p.eventProgress.completed.push('bells'); },
    p => { p.inventory.eventToken0 = 2; },
    p => { p.inventory.eventToken173 = 1; },
    p => { p.hotbar[0] = 'eventToken0'; }
  ]) {
    const save = JSON.parse(raw);
    change(save.crew[0].data);
    expect(() => State.encode(save)).toThrow('Invalid Emberwake checkpoint');
  }
});

test('a returning pack loses both reassigned and retired slots before the next festival', () => {
  const sea = new Simulation(State.initial(123), () => christmas);
  const g = sea.connect(alice);
  face(g, event.quests[0]);
  expect(use(g)).toBe(true);
  expect(search(g, event.quests[0].finds[0])).toBe(true);
  const raw = sea.checkpoint();
  for (const retired of [true, false]) {
    jest.isolateModules(() => {
      // Simulate shipping the next catalog with fewer tokens, or a new item in slot zero.
      const pack = require('../../../multiplayer/emberwake/js/event-catalog');
      const slot = pack.firstTemporary - pack.firstBlock;
      if (retired) delete pack.blocks[slot];
      else pack.blocks[slot][1] = 'Spring blossom';
      const codec = require('../../../services/emberwake/state');
      const next = codec.decode(raw, event.end + day).crew[0].data;
      expect(next.inventory.eventToken0).toBeUndefined();
      expect(next.eventProgress).toBeNull();
    });
  }
});
