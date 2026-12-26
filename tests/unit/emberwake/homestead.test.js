const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const G = require('../../../multiplayer/emberwake/js/game');
const H = require('../../../multiplayer/emberwake/js/homestead');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { validAction } = require('../../../services/emberwake/protocol');

const alice = 'a'.repeat(24), bob = 'b'.repeat(24), day = 24 * H.hour;
function put(sea, x, y, z, item) {
  const id = item ? D.ids[item] : 0;
  expect(sea.world.set(x, y, z, id)).toBe(true);
  if (id) sea.shared.placed[W.key(x, y, z)] = id;
  else delete sea.shared.placed[W.key(x, y, z)];
}
function face(g, { x, y, z }, distance = 1.3, height = 1.4) {
  Object.assign(g.state.player, { x: x + .5, y: y + .01, z: z + .5 + distance, boat: null,
    yaw: 0, pitch: Math.atan2(height - 1.63, distance) });
}
function found(g, cx = 100) {
  const sea = g.sea;
  for (let dx = -5; dx <= 5; dx++)
    for (let dz = -5; dz <= 5; dz++) sea.world.set(cx + dx, 60, dz, D.ids.sand);
  g.state.selected = 7;
  face(g, { x: cx, y: 60, z: 0 }, 2, .5);
  g.state.player.y++;
  g.state.player.pitch = Math.atan2(-2.13, 2);
  expect(sea.action(g, { op: 'place' }).ok).toBe(true);
}
function village() {
  const clock = { now: 10 * day };
  const sea = new Simulation(State.initial(74621), () => clock.now);
  const a = sea.connect(alice), b = sea.connect(bob);
  found(a);
  for (const [i, id] of ['cometHearth', 'snowGlobe', 'owlGlobe', 'ramGlobe', 'farmland'].entries())
    put(sea, 110 + i, 61, 0, id);
  const status = () => sea.camps.status(a);
  const meet = (role, g = a, d) => {
    const person = status().people.find(p => p.role === role);
    face(g, person, d);
    return sea.action(g, { op: 'use' });
  };
  return { sea, a, b, status, meet, clock };
}

test('Kit tracks only scoring designs and remaining building bonuses in the real camp volume', () => {
  const base = '100,61,0', placed = { [base]: D.ids.baseMarker, '140,61,1': D.ids.farmland, '100,77,0': D.ids.chair };
  const advice = () => H.advice(G.campComfort(placed, base), { snowGlobe: 1 });
  expect(advice().designs).toEqual(expect.arrayContaining(['chair', 'farmland', 'snowGlobe']));
  expect(advice().designs).not.toContain('hollyLantern');
  const first = advice().designs;
  for (const [i, id] of first.entries()) {
    const before = G.campComfort(placed, base).points;
    placed[W.key(101 + i % 12, 61, Math.floor(i / 12))] = D.ids[id];
    expect(G.campComfort(placed, base).points).toBeGreaterThan(before);
    expect(advice().designs).toHaveLength(first.length - i - 1);
  }
  for (let i = 0; i < 96; i++) placed[W.key(100 + i % 12, 66, Math.floor(i / 12))] = D.ids.plank;
  const complete = { ...G.campComfort(placed, base), house: G.houseBonus };
  expect(H.advice(complete, { snowGlobe: 1 })).toEqual({ designs: [], building: [] });
  delete placed['101,61,0'];
  expect(advice().designs).toEqual(['snowGlobe']);
});

test('residents appear on clear floors, respect obstructions, stay visible offline and are owner-only', () => {
  const { sea, a, b, status, meet, clock } = village();
  const people = status().people;
  expect(people.map(p => p.role)).toEqual(Object.keys(H.residents).filter(id => id !== 'prospector'));
  expect(new Set(people.map(p => W.key(p.x, p.y, p.z))).size).toBe(6);
  for (const p of people) {
    expect(sea.world.solid(p.x, p.y - 1, p.z)).toBe(true);
    expect(sea.world.get(p.x, p.y, p.z) || sea.world.get(p.x, p.y + 1, p.z)).toBe(0);
  }
  expect(meet('builder').resident).toBe('builder');
  expect(meet('builder', b).ok).toBe(false);
  expect(meet('builder', a, 14).ok).toBe(false);
  const kit = people[0];
  face(a, kit, 3);
  put(sea, kit.x, kit.y + 1, kit.z + 1, 'stone');
  expect(sea.action(a, { op: 'use' }).resident).toBeUndefined();
  put(sea, kit.x, kit.y + 1, kit.z + 1, null);
  clock.now += 3 * H.hour;
  expect(meet('gardener', b).ok).toBe(false);
  expect(status().stock.gardener.count).toBe(3);
  sea.disconnect(alice);
  const frame = sea.frame(b, sea.takeDelta());
  expect(frame.residents).toEqual(people);
  expect(frame.self.campLife.people).toEqual([]);
  expect(Object.keys(frame.residents[0]).sort()).toEqual(['number', 'role', 'x', 'y', 'z']);
  expect(sea.action(b, { op: 'use' }).ok).toBe(false);
  const next = new Simulation(State.decode(sea.checkpoint()), sea.now);
  const visitor = next.connect(bob);
  expect(next.joined(visitor).residents).toEqual(people);
  next.enterRealm(visitor, 'reach');
  expect(next.joined(visitor).residents).toEqual([]);
});

test('a second base has its own roster, bed range and water requirements', () => {
  const { sea, a, b, status } = village();
  expect(status().people).toHaveLength(6);
  found(b, 300);
  const roles = () => sea.camps.status(b).people.map(p => p.role);
  expect(roles()).toEqual(['builder']);
  const pond = new Set(['299,0', '300,1', '301,1']);
  const water = jest.spyOn(sea.world, 'waterAt').mockImplementation((x, y, z) => pond.has(x + ',' + z));
  try {
    put(sea, 310, 61, 0, 'cometHearth');
    put(sea, 365, 61, 0, 'farmland');
    expect(roles()).toEqual(['builder', 'gatherer']);
    put(sea, 364, 61, 0, 'farmland');
    expect(roles()).toContain('gardener');
    expect(roles()).not.toContain('fisher');
    pond.add('299,1');
    sea.world.set(299, D.C.sea, 1, 0);
    expect(roles()).toContain('fisher');
    sea.world.set(299, D.C.sea, 1, D.ids.plank);
    expect(roles()).not.toContain('fisher');
    expect(status().people).toHaveLength(6);
    expect(a.crew.number).not.toBe(b.crew.number);
    put(sea, 310, 61, 0, null);
    expect(roles()).toEqual(['builder']);
  } finally {
    water.mockRestore();
  }
});

test('production counts elapsed time at each rate, pauses, caps, and survives offline play and a full pack', () => {
  const { sea, a, clock, status } = village();
  expect(status().stock.gardener).toMatchObject({ count: 0, rate: 1, minutes: 60 });
  clock.now += 1.5 * H.hour;
  for (let i = 0; i < 5; i++) put(sea, 114 + i, 61, 1, 'farmland');
  expect(status().stock.gardener).toMatchObject({ count: 1, rate: 4, minutes: 8 });
  clock.now += H.hour / 4;
  put(sea, 114, 61, 0, null);
  for (let i = 0; i < 5; i++) put(sea, 114 + i, 61, 1, null);
  expect(status().stock.gardener).toMatchObject({ count: 2, rate: 0 });
  clock.now += 5 * H.hour;
  put(sea, 114, 61, 0, 'farmland');
  expect(status().stock.gardener).toMatchObject({ count: 2, minutes: 30 });
  sea.disconnect(alice);
  const raw = sea.checkpoint();
  clock.now += 9 * H.hour;
  const next = new Simulation(State.decode(raw), sea.now), g = next.connect(alice);
  expect(next.time).toBe(0);
  const { people, stock } = next.camps.status(g);
  expect(stock.gardener.count).toBe(11);
  expect(stock.gatherer.count).toBe(H.capacity);
  expect(stock.fisher.count).toBe(15);
  expect(stock.prospector.count).toBe(0);
  for (const role of H.workers.filter(id => id !== 'prospector')) {
    face(g, people.find(p => p.role === role));
    g.state.inventory = { stone: 12000, log: 12000 };
    expect(next.action(g, { op: 'use' }).ok).toBe(false);
    expect(next.camps.status(g).stock[role].count).toBe(stock[role].count);
    g.state.inventory = {};
    expect(next.action(g, { op: 'use' }).ok).toBe(true);
    expect(Object.keys(g.state.inventory).every(k => H.residents[role].pool.includes(k))).toBe(true);
    expect(G.total(g.state.inventory)).toBe(stock[role].count);
    expect(next.action(g, { op: 'use' }).ok).toBe(false);
  }
  expect(next.camps.status(g).stock.gardener.minutes).toBe(30);
  expect(g.state.homestead.catches).toEqual({});
  expect(next.shared.crops).toEqual({});
  expect(State.decode(next.checkpoint()).derby).toBeNull();
  expect(a.state.stats.harvest).toBe(0);
});

test('pennant removal suspends the roster and its clocks until the next claim', () => {
  const { sea, a, clock, status } = village();
  expect(status().people).toHaveLength(6);
  clock.now += H.hour;
  face(a, { x: 100, y: 61, z: 0 }, 2, .5);
  expect(a.mine(5)).toBe(true);
  expect(status().people).toEqual([]);
  expect(State.decode(sea.checkpoint()).crew[0].data.homestead.since).toBeNull();
  clock.now += day;
  found(a);
  expect(status().stock.gardener.count).toBe(1);
});

test.each(H.traders)('%s requires a real daily delivery, current sight and room for the reward', role => {
  const { sea, a, b, clock, meet } = village();
  const action = { op: 'deliverOrder', role, day: 10 }, job = H.order(role, 10);
  expect(validAction(action)).toBe(true);
  expect(validAction({ ...action, owner: alice })).toBe(false);
  expect(validAction({ ...action, role: 'builder' })).toBe(false);
  expect(meet(role).resident).toBe(role);
  expect(meet(role, b).ok).toBe(false);
  b.give(job.cost);
  expect(sea.action(b, action).ok).toBe(false);
  expect(sea.action(a, action).ok).toBe(false);
  const reward = Object.keys(job.reward)[0];
  a.state.inventory = { ...job.cost, [reward]: D.C.stack };
  expect(sea.action(a, action).ok).toBe(false);
  expect(a.state.homestead.orders).toEqual({});
  a.state.inventory = { ...job.cost };
  a.state.player.z += 10;
  expect(sea.action(a, action).ok).toBe(false);
  meet(role);
  expect(sea.action(a, action).ok).toBe(true);
  expect(a.state.inventory).toEqual(job.reward);
  a.give(job.cost);
  expect(sea.action(a, action).ok).toBe(false);
  const next = new Simulation(State.decode(sea.checkpoint()), sea.now), g = next.connect(alice);
  expect(next.action(g, action).ok).toBe(false);
  clock.now += day;
  expect(next.action(g, action).ok).toBe(false);
  g.give(H.order(role, 11).cost);
  expect(next.action(g, { ...action, day: 11 }).ok).toBe(true);
});

test('a concert needs a live challenge at an owned instrument and pays only once per UTC day', () => {
  const { sea, a, b, clock } = village();
  put(sea, 111, 61, 3, 'windchime');
  for (const g of [a, b]) face(g, { x: 111, y: 61, z: 3 }, 2, .5);
  const play = g => sea.action(g, { op: 'use' }).melody;
  const answer = notes => sea.action(a, { op: 'playMelody', notes });
  expect(play(b)).toBeUndefined();
  const notes = play(a);
  expect(validAction({ op: 'playMelody', notes })).toBe(true);
  for (const bad of [[], new Array(5), [...notes, 0], [9, 2, 3, 1, 0]])
    expect(validAction({ op: 'playMelody', notes: bad })).toBe(false);
  expect(answer(notes.map(i => (i + 1) % 4)).ok).toBe(false);
  a.state.player.z += 10;
  expect(answer(notes).ok).toBe(false);
  a.state.player.z -= 10;
  expect(answer(notes).ok).toBe(true);
  expect(answer(notes).ok).toBe(false);
  expect(answer(play(a)).ok).toBe(true);
  expect(a.state.inventory).toEqual(H.concertReward);
  const stale = play(a);
  clock.now += day;
  expect(answer(stale).ok).toBe(false);
  expect(answer(play(a)).ok).toBe(true);
  expect(a.state.inventory.pearl).toBe(4);
  expect(State.decode(sea.checkpoint()).crew[0].data.homestead.concert).toBe(11);
});

test('Mica waits for both crossings and level 34, banks rare material slowly and pays only the owner', () => {
  const { sea, a, b, status, meet, clock } = village();
  const q = a.state.quest;
  q.highwaterOpen = ['bloom', 'deep'];
  q.frontierOpen = ['glass', 'loom', 'ash', 'frost', 'spire', 'ink', 'cap'];
  const art = D.blocks.filter(b => b.category && b.quality > 0 && !b.generatedOnly).sort((a, b) => b.quality - a.quality);
  let n = 0;
  while (a.luxury().points < 660) {
    put(sea, 86 + n % 8, 61, 6 + Math.floor(n / 8), art[n].key);
    n++;
  }
  expect(a.campStats().level).toBe(28);
  expect(status().stock.prospector.rate).toBe(0);
  clock.now += 5 * day;
  q.frontierOpen.push('bone');
  expect(status().stock.prospector).toEqual({ count: 0, minutes: 240, rate: .25 });
  expect(status().people.map(p => p.role)).toContain('prospector');
  clock.now += 2 * H.hour;
  put(sea, 86, 61, 6, null);
  expect(a.campStats().level).toBeLessThan(34);
  expect(status().stock.prospector.rate).toBe(0);
  clock.now += day;
  put(sea, 86, 61, 6, art[0].key);
  expect(status().stock.prospector.minutes).toBe(120);
  clock.now += 2 * H.hour;
  expect(meet('prospector', b).ok).toBe(false);
  a.state.inventory = { stone: 12000, log: 12000 };
  expect(meet('prospector').ok).toBe(false);
  expect(status().stock.prospector.count).toBe(1);
  a.state.inventory = {};
  expect(meet('prospector').ok).toBe(true);
  expect(G.total(a.state.inventory)).toBe(1);
  expect(H.residents.prospector.pool).toContain(Object.keys(a.state.inventory)[0]);
  expect(meet('prospector').ok).toBe(false);
  clock.now += 8 * day;
  expect(status().stock.prospector.count).toBe(H.capacity);
});
