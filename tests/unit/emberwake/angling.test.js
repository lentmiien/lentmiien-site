const { beforeAfterglow } = require('./legacy');
const D = require('../../../multiplayer/emberwake/js/data');
const H = require('../../../multiplayer/emberwake/js/homestead');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { validAction } = require('../../../services/emberwake/protocol');

const alice = 'a'.repeat(24), bob = 'b'.repeat(24), day = 86400000;
function contest() {
  const clock = { now: day * 20 - 1 };
  const sea = new Simulation(State.initial(74621), () => clock.now);
  return { clock, sea, a: sea.connect(alice), b: sea.connect(bob) };
}
function cast(g, roll, length, depth = 8) {
  const s = g.state;
  Object.assign(s.player, { x: 650, y: 12.01, z: 100, boat: null, yaw: 0, pitch: 0 });
  s.inventory.rod = 1;
  s.hotbar[0] = 'rod';
  expect(g.interact()).toBe(true);
  const seconds = g.fishing;
  g.fishing = .05;
  g.fishAt.depth = depth;
  const random = jest.spyOn(Math, 'random').mockReturnValueOnce(roll).mockReturnValueOnce(length);
  try {
    g.step({}, .05);
  } finally {
    random.mockRestore();
  }
  return seconds;
}
function claim(g, distance = 2) {
  const { x, y, z } = g.sea.camps.judge();
  Object.assign(g.state.player, { x: x + .5, y: y + .01, z: z + .5 + distance, boat: null, yaw: 0, pitch: 0 });
  return g.sea.action(g, { op: 'use' });
}

test('all twenty-five sizes are bounded, real catches stack normally and collection perks affect casting', () => {
  const { sea, a } = contest();
  const { species, measure, lengths, size } = D.provisions;
  expect(species).toHaveLength(25);
  for (const id of species) {
    expect(measure(id, 0)).toBe(lengths[id][0]);
    expect(measure(id, .999999)).toBe(lengths[id][1]);
  }
  expect(cast(a, .1, .5)).toBe(6);
  expect(a.message).toContain(size(measure('fish', .5)));
  cast(a, .1, .3);
  cast(a, .8, .25);
  cast(a, .8, .5, 2);
  expect(a.state.inventory).toMatchObject({ fish: 2, lagoonDarter: 1, bluewaterBonito: 1, pearl: 1 });
  expect(cast(a, .1, 0)).toBe(5);
  const g = new Simulation(State.decode(sea.checkpoint()), sea.now).connect(alice);
  expect(g.state.homestead.catches.fish).toBe(measure('fish', .5));
  for (const [realm, id] of Object.entries(D.provisions.specialties)) {
    expect(D.provisions.catchFish(realm, 8, .99)).toBe(id);
    if (Object.keys(g.state.homestead.catches).length >= D.provisions.pearlThreshold) continue;
    g.state.homestead.catches[id] = measure(id, .5);
  }
  expect(Object.keys(g.state.homestead.catches)).toHaveLength(12);
  expect(cast(g, .1, .2)).toBe(3);
  expect(g.state.inventory.pearl).toBe(2);
});

test('v9 fishing lengths, previous prizes and collected receipts survive the upgrade', () => {
  const { sea, a, clock } = contest();
  cast(a, .1, .4);
  clock.now++;
  cast(a, .9, .9);
  expect(claim(a).ok).toBe(true);
  const current = JSON.parse(sea.checkpoint());
  const old = beforeAfterglow(structuredClone(current));
  const after = State.decode(JSON.stringify(old));
  expect(after).toEqual(current);
  const next = new Simulation(after, sea.now);
  expect(claim(next.connect(alice)).ok).toBe(false);
});

test('only a successful, strictly longer catch leads, with a single private flash and public callsign', () => {
  const { sea, a, b } = contest();
  const frame = g => sea.frame(g, sea.takeDelta());
  a.state.inventory = { baseMarker: 1, log: 12000, stone: 11998 };
  cast(a, .1, .99);
  expect(a.state.stats.fish).toBe(0);
  expect(sea.derby.current()).toBeNull();
  expect(frame(a).recordFlash).toBeUndefined();
  delete a.state.inventory.log;
  cast(a, .1, 0);
  expect(frame(a).recordFlash).toEqual({ id: 'fish', mm: 120, previous: 0 });
  expect(frame(a).recordFlash).toBeUndefined();
  const other = frame(b);
  expect(other.recordFlash).toBeUndefined();
  expect(other.self.angling.today.fish).toEqual({ name: 'Kingfisher', number: 1, mm: 120 });
  expect(other.self.homestead.catches).toEqual({});
  expect(JSON.stringify(other)).not.toContain(alice);
  cast(b, .1, 0);
  expect(frame(b).recordFlash).toBeUndefined();
  expect(sea.derby.board.today.fish.number).toBe(1);
  cast(b, .1, .9999);
  expect(frame(b).recordFlash).toEqual({ id: 'fish', mm: 480, previous: 120 });
  cast(a, .1, .4);
  expect(frame(a).recordFlash).toBeUndefined();
  expect(sea.derby.board.today.fish.number).toBe(2);
});

test('yesterday’s winners have exactly one day to claim in person, with atomic prizes and reload-safe receipts', () => {
  const { sea, a, b, clock } = contest();
  cast(b, .1, .1);
  cast(a, .1, .9);
  cast(a, .8, .5);
  cast(b, .8, .5, 3);
  expect(claim(a).ok).toBe(false);
  const raw = sea.checkpoint();
  clock.now++;
  const next = new Simulation(State.decode(raw), sea.now);
  const winner = next.connect(alice), runner = next.connect(bob);
  expect(next.joined(winner).state.angling.today).toEqual({});
  expect(claim(winner, 9).ok).toBe(false);
  expect(claim(runner).ok).toBe(true);
  expect(runner.state.inventory).toMatchObject(H.recordReward);
  expect(next.joined(winner).state.angling.paid).toBe(false);
  winner.state.inventory.pearl = D.C.stack;
  expect(claim(winner).ok).toBe(false);
  expect(winner.state.inventory.crystal).toBeUndefined();
  delete winner.state.inventory.pearl;
  expect(claim(winner).ok).toBe(true);
  expect(winner.state.inventory).toMatchObject({ pearl: 6, crystal: 2 });
  expect(claim(winner).ok).toBe(false);
  const again = new Simulation(State.decode(next.checkpoint()), sea.now);
  expect(claim(again.connect(alice)).ok).toBe(false);
  clock.now += day;
  const late = new Simulation(State.decode(raw), sea.now);
  expect(claim(late.connect(alice)).ok).toBe(false);
  expect(late.derby.current()).toBeNull();
});

test('v8 migration preserves inventory, rejects forged actions, invalid clocks, lengths, owners and receipts', () => {
  const { sea, a, clock } = contest();
  const old = JSON.parse(sea.checkpoint());
  delete old.derby;
  for (const r of old.crew) delete r.data.homestead;
  beforeAfterglow(old);
  old.version = 8;
  expect(State.decode(JSON.stringify(old))).toEqual(JSON.parse(sea.checkpoint()));
  expect(validAction({ op: 'use', mm: 480 })).toBe(false);
  expect(validAction({ op: 'use', number: 1 })).toBe(false);
  cast(a, .1, 0);
  clock.now++;
  const raw = sea.checkpoint();
  for (const change of [
    (h, board) => { board.paid = [2]; },
    (h, board) => { board.paid = [1, 1]; },
    (h, board) => { board.yesterday.fish.number = 2; },
    (h, board) => { board.yesterday.fish.mm++; },
    h => { h.since = -1; },
    h => { h.credit.fisher = 25 * H.hour; },
    h => { h.orders.builder = 1; },
    h => { h.orders.cook = .5; },
    h => { h.concert = -2; },
    h => { h.catches.fish = 481; },
    h => { h.catches.fish = 120.1; },
    h => { h.catches = { dawnKoi: 300 }; },
    h => { h.catches = { stone: 300 }; }
  ]) {
    const copy = JSON.parse(raw);
    change(copy.crew[0].data.homestead, copy.derby);
    expect(() => State.encode(copy)).toThrow('Invalid Emberwake checkpoint');
  }
});
