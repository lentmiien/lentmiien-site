const { World } = require('../../../services/bellward/world');
const { zones } = require('../../../services/bellward/catalog');
const { distance, free } = require('../../../multiplayer/bellward/js/field');

const idle = { action: '', x: 0, z: 0 };
const start = 10000;
const sites = Object.entries(zones).flatMap(([zone, field]) =>
  field.sites.filter((s) => s.kind === 'vane').map((s) => ({ ...s, zone }))
);

test('each survey instrument has its own identifier, an accessible spot and a solid support', () => {
  expect(new Set(sites.map((s) => s.id))).toEqual(new Set(['salt', 'weir', 'fen']));
  for (const site of sites) {
    const zone = zones[site.zone],
      pole = zone.solids.find((o) => o.id === site.id);
    expect(free(zone, site.x, site.z)).toBe(true);
    expect(pole.kind).toBe('vane');
    expect(free(zone, pole.x, pole.z)).toBe(false);
    expect(distance(site, pole)).toBeLessThan(1.6);
  }
});

test.each([
  ['fen', 'salt', 'weir'],
  ['weir', 'fen', 'salt'],
  ['salt', 'weir', 'fen']
])('discover %s then %s and %s without depending on the main story or a party leader', (...order) => {
  const world = new World();
  for (const id of ['a', 'b']) world.play(id, idle, start);
  const [a, b] = world.party;
  let now = start;
  const visit = (p, site) => {
    Object.assign(p, { zone: site.zone, x: site.x, z: site.z });
    const result = world.play(p === a ? 'a' : 'b', { ...idle, action: 'use' }, (now += 250));
    expect(result.status).toBe(200);
    return result.state;
  };
  const keeper = { zone: 'city', x: -8, z: -12 };
  // Sounding an instrument before meeting Toll gives a lead but earns no credit.
  const first = sites.find((s) => s.id === order[0]);
  Object.assign(b, { zone: first.zone, x: first.x, z: first.z });
  const hint = visit(a, first).me;
  expect(hint.survey).toBeUndefined();
  expect(hint.message).toMatch(/Toll/);
  expect(visit(a, keeper).me.survey).toEqual({ heard: [], returned: false });
  expect(visit(a, first).me.survey).toEqual({ heard: [first.id], returned: false });
  expect(visit(a, first).me.survey.heard).toHaveLength(1);
  expect(world.events.filter((e) => e.action === 'listen')).toHaveLength(1);
  const other = world.snapshot(b, now);
  expect(other.me.survey).toBeUndefined();
  for (const c of [...other.party, ...other.looks]) expect(c.survey).toBeUndefined();
  expect(visit(a, keeper).me.bag.hide).toBeUndefined();
  expect(visit(b, keeper).me.survey.heard).toEqual([]);
  for (const id of order.slice(1))
    visit(
      a,
      sites.find((s) => s.id === id)
    );
  expect(a.survey.heard).toEqual(order);
  expect(a.bag.hide).toBeUndefined();
  const result = visit(a, keeper);
  expect(result.me).toMatchObject({ stage: 0, survey: { returned: true }, bag: { hide: 1 } });
  expect(result.loot.open).toEqual([]);
  expect(visit(a, keeper).me.bag.hide).toBe(1);
  expect(visit(b, keeper).me.bag.hide).toBeUndefined();
  const resume = world.play('a', idle, now + 12000).state;
  expect(resume.me.survey).toEqual({ heard: order, returned: true });
  expect(resume.me.bag.hide).toBe(1);
});

test('the server derives survey proximity and rejects submitted progress', () => {
  const world = new World();
  world.play('a', idle, start);
  for (const input of [
    { survey: { heard: ['salt', 'weir', 'fen'] } },
    { vane: 'fen' },
    { id: 'salt' },
    { action: 'listen' }
  ]) {
    expect(world.play('a', { ...idle, ...input }, start + 250)).toEqual({ status: 400 });
  }
  const a = world.party[0];
  const first = sites[0];
  Object.assign(a, { zone: first.zone, x: first.x + 3.01, z: first.z });
  expect(world.play('a', { ...idle, action: 'use' }, start + 500).state.me.survey).toBeUndefined();
  expect(a.bag.hide).toBeUndefined();
});
